import json
import logging

from django.conf import settings
from django.http import HttpResponse
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_exempt
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from cards.models import SiteSettings

from . import paystack, region
from django.utils import timezone

from .models import Payment, TokenPackage, TokenTransaction
from .serializers import (PaymentSerializer, TokenPackageSerializer,
                          TokenTransactionSerializer)
from .services import get_wallet, settle_payment, upcoming_expiries

log = logging.getLogger("wallet")


class PackageListView(generics.ListAPIView):
    permission_classes = [permissions.AllowAny]
    serializer_class = TokenPackageSerializer
    queryset = TokenPackage.objects.filter(is_active=True)
    pagination_class = None


class RegionView(APIView):
    """Which currency this visitor is shown. Prices are always charged in KES."""
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        return Response({"country": region.country_of(request), "currency": region.shown_currency(request)})


class WalletView(APIView):
    def get(self, request):
        wallet = get_wallet(request.user)
        ledger = TokenTransaction.objects.filter(user=request.user).select_related("card")[:50]
        return Response({
            "balance": wallet.balance,
            "expiry_days": settings.TOKEN_EXPIRY_DAYS,
            "expiring": [{"tokens": n, "expires_at": at} for n, at in upcoming_expiries(request.user)],
            "transactions": TokenTransactionSerializer(ledger, many=True).data,
            "pricing": {
                "voice_note": SiteSettings.get().voice_note_cost,
                "custom_music": SiteSettings.get().custom_music_cost,
            },
        })


class InitializePaymentView(APIView):
    def post(self, request):
        try:
            package = TokenPackage.objects.get(pk=request.data.get("package_id"), is_active=True)
        except (TokenPackage.DoesNotExist, ValueError, TypeError):
            return Response({"detail": "Choose a token bundle to buy."}, status=status.HTTP_400_BAD_REQUEST)

        product = package
        payment = Payment.objects.create(
            user=request.user, package=package, label=package.name,
            tokens=package.tokens,
            amount=product.price, currency=product.currency,   # always what Paystack is charged (KES)
            country=region.country_of(request) if region.country_of(request) != "ZZ" else "",
        )
        shown, shown_cur = region.shown_price(product, request)
        if shown_cur != payment.currency:
            payment.shown_amount, payment.shown_currency = shown, shown_cur
            payment.save(update_fields=["shown_amount", "shown_currency"])
        try:
            data = paystack.initialize_transaction(
                email=request.user.email,
                amount_subunit=payment.amount_subunit,
                currency=payment.currency,
                reference=payment.reference,
                callback_url=f"{settings.FRONTEND_URL}/wallet/return",
                metadata={"user_id": request.user.id, "package": product.name, "tokens": payment.tokens},
                channels=region.payment_channels(request),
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

        return Response({"payment": PaymentSerializer(payment).data, "balance": get_wallet(request.user).balance})


class PaymentHistoryView(generics.ListAPIView):
    serializer_class = PaymentSerializer
    pagination_class = None

    def get_queryset(self):
        return Payment.objects.filter(user=self.request.user).select_related("package")[:30]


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
