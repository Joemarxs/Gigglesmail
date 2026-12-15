"""Settling a payment: check it, then put the card it paid for live."""
import logging

from django.db import transaction
from django.utils import timezone

from .models import Payment

log = logging.getLogger("wallet")


@transaction.atomic
def settle_payment(reference, paystack_data):
    """Mark a payment successful and put its card live exactly once.

    Called from both the webhook and the browser-return verify call; whichever
    arrives first does the work, the other is a no-op. Returns the Payment.
    """
    from cards.models import Card
    from cards.services import activate_card

    payment = Payment.objects.select_for_update(of=("self",)).select_related("user").get(reference=reference)
    if payment.credited:
        return payment

    status = paystack_data.get("status")
    payment.gateway_response = paystack_data
    payment.channel = paystack_data.get("channel") or payment.channel

    if status != "success":
        if status in {"failed", "abandoned"}:
            payment.status = status
        payment.save(update_fields=["gateway_response", "channel", "status"])
        return payment

    paid_amount = int(paystack_data.get("amount") or 0)
    paid_currency = (paystack_data.get("currency") or "").upper()
    if paid_amount != payment.amount_subunit or paid_currency != payment.currency.upper():
        log.error("Payment %s mismatch: got %s %s, expected %s %s", reference, paid_amount,
                  paid_currency, payment.amount_subunit, payment.currency)
        payment.status = Payment.Status.FAILED
        payment.save(update_fields=["gateway_response", "channel", "status"])
        return payment  # don't raise: raising would roll back the 'failed' status we just recorded

    payment.status = Payment.Status.SUCCESS
    payment.paid_at = timezone.now()

    card = Card.objects.select_for_update().filter(pk=payment.card_id).first() if payment.card_id else None
    if payment.user_id is None or card is None:
        # The account or the card was deleted while this payment was in flight: keep the record, put nothing live.
        log.error("Payment %s (%s) succeeded but its card or account is gone. Refund it in Paystack.", reference, payment.user_email)
        payment.save(update_fields=["gateway_response", "channel", "status", "paid_at"])
        return payment

    activate_card(card, free=payment.free_card, duration=payment.duration)
    payment.credited = True
    payment.save()
    log.info("Card %s is live after payment %s", card.slug, reference)
    return payment
