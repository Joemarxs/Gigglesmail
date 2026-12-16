import json
import logging

from django.conf import settings
from django.http import HttpResponse
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_exempt
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from cards.models import Card
from cards.services import card_fee, pick_duration, quote, shown_fee

from . import paystack, region
from .models import Payment
from .serializers import PaymentSerializer
from .services import settle_payment

log = logging.getLogger("wallet")


class RegionView(APIView):
    """Which currency this visitor is shown. Prices are always charged in KES."""
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        return Response({"country": region.country_of(request), "currency": region.shown_currency(request)})


class InitializePaymentView(APIView):
    """Start paying for a card: {"card": "<slug>"}. Answers with the Paystack checkout address."""

    def post(self, request):
        card = Card.objects.select_related("template").filter(owner=request.user, slug=request.data.get("card")).first()
        if not card:
            return Response({"detail": "Choose the card you want to send."}, status=status.HTTP_404_NOT_FOUND)
        if not card.needs_payment:
            return Response({"detail": "This card is already paid for."}, status=status.HTTP_400_BAD_REQUEST)
        wanted = request.data.get("duration")
        duration = pick_duration(card, int(wanted) if str(wanted or "").isdigit() else None)
        free, price, shown, shown_cur = quote(card, request, duration)
        if price <= 0:
            return Response({"detail": "This card is free. Send it without paying."}, status=status.HTTP_400_BAD_REQUEST)

        # Paystack offers M-Pesa and card on its own page, so the buyer picks here; only card carries the processing fee
        allowed = region.payment_channels(request)
        method = str(request.data.get("method") or "")
        # No choice sent (an older page still open in a browser): offer every way to pay, as before, with no card fee
        channels = [method] if method in allowed else list(allowed)
        fee = card_fee(price) if channels == ["card"] else 0
        if fee:
            shown = shown + shown_fee(shown) if shown_cur != "KES" else shown + fee
        payment = Payment.objects.create(
            user=request.user, card=card, label=card.template.name, duration=duration, free_card=free,
            amount=price + fee, fee=fee, currency="KES",       # always what Paystack is charged
            country=region.country_of(request) if region.country_of(request) != "ZZ" else "",
        )
        if shown_cur != payment.currency:
            payment.shown_amount, payment.shown_currency = shown, shown_cur
            payment.save(update_fields=["shown_amount", "shown_currency"])
        try:
            data = paystack.initialize_transaction(
                email=request.user.email,
                amount_subunit=payment.amount_subunit,
                currency=payment.currency,
                reference=payment.reference,
                callback_url=f"{settings.FRONTEND_URL}/pay/return",
                metadata={"user_id": request.user.id, "card": card.slug, "design": card.template.name, "days": duration.days if duration else None},
                channels=channels,
            )
        except paystack.PaystackError as exc:
            payment.status = Payment.Status.FAILED
            payment.gateway_response = {"error": str(exc)}
            payment.save(update_fields=["status", "gateway_response"])
            return Response({"detail": f"Payment could not start: {exc}"}, status=status.HTTP_502_BAD_GATEWAY)

        payment.authorization_url = data["authorization_url"]
        payment.save(update_fields=["authorization_url"])
        return Response({
            "reference": payment.reference,
            "authorization_url": data["authorization_url"],
            "access_code": data.get("access_code"),
        }, status=status.HTTP_201_CREATED)


class VerifyPaymentView(APIView):
    """Called when Paystack redirects the browser back. Safe to call repeatedly."""

    def get(self, request, reference):
        try:
            payment = Payment.objects.get(reference=reference, user=request.user)
        except Payment.DoesNotExist:
            return Response({"detail": "Payment not found."}, status=status.HTTP_404_NOT_FOUND)

        if not payment.credited:
            try:
                data = paystack.verify_transaction(reference)
                payment = settle_payment(reference, data)
            except paystack.PaystackError as exc:
                return Response({"detail": str(exc), "payment": PaymentSerializer(payment).data},
                                status=status.HTTP_502_BAD_GATEWAY)

        return Response({"payment": PaymentSerializer(payment).data, "card_slug": payment.card.slug if payment.card_id else None})


class PaymentHistoryView(generics.ListAPIView):
    serializer_class = PaymentSerializer
    pagination_class = None

    def get_queryset(self):
        return Payment.objects.filter(user=self.request.user).select_related("card")[:30]


@method_decorator(csrf_exempt, name="dispatch")
class PaystackWebhookView(APIView):
    permission_classes = [permissions.AllowAny]
    authentication_classes = []

    def post(self, request):
        raw = request.body
        if not paystack.valid_signature(raw, request.headers.get("x-paystack-signature", "")):
            return HttpResponse(status=401)
        try:
            event = json.loads(raw)
        except ValueError:
            return HttpResponse(status=400)

        if event.get("event") == "charge.success":
            data = event.get("data") or {}
            reference = data.get("reference")
            if reference and Payment.objects.filter(reference=reference).exists():
                settle_payment(reference, data)
        # Always 200 so Paystack stops retrying events we don't handle
        return HttpResponse(status=200)
