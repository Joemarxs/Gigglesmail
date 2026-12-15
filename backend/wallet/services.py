"""All token balance changes go through here so the ledger and balance never drift."""
import logging

from django.conf import settings
from django.db import transaction
from django.utils import timezone

from datetime import timedelta

from accounts.models import User

from .models import Payment, TokenLot, TokenTransaction, Wallet

log = logging.getLogger("wallet")


class InsufficientTokens(Exception):
    def __init__(self, needed, balance):
        self.needed = needed
        self.balance = balance
        super().__init__(f"Need {needed} tokens, have {balance}")


def _expire_due(user, wallet):
    """Take away tokens whose time is up. The caller holds the wallet lock."""
    due = TokenLot.objects.select_for_update().filter(user=user, remaining__gt=0, expires_at__lte=timezone.now())
    lots = list(due)
    total = sum(lot.remaining for lot in lots)
    if not total:
        return
    TokenLot.objects.filter(pk__in=[lot.pk for lot in lots]).update(remaining=0)
    wallet.balance = max(0, wallet.balance - total)
    wallet.save(update_fields=["balance", "updated_at"])
    TokenTransaction.objects.create(
        user=user, kind=TokenTransaction.Kind.EXPIRED, amount=-total, balance_after=wallet.balance,
        description=f"{total} token{'s' if total != 1 else ''} expired unused",
    )


def get_wallet(user, lock=False):
    """The person's wallet, with any expired tokens already taken off."""
    wallet, _ = Wallet.objects.get_or_create(user=user)
    if lock or TokenLot.objects.filter(user=user, remaining__gt=0, expires_at__lte=timezone.now()).exists():
        with transaction.atomic():
            wallet = Wallet.objects.select_for_update().get(pk=wallet.pk)
            _expire_due(user, wallet)
    return wallet


def expire_all_due():
    """Expire every person's due tokens (used by the admin list and the expire_tokens command)."""
    ids = TokenLot.objects.filter(remaining__gt=0, expires_at__lte=timezone.now()).values_list("user_id", flat=True).distinct()
    for user in User.objects.filter(pk__in=list(ids)):
        get_wallet(user, lock=True)
    return len(ids)


@transaction.atomic
def credit(user, amount, kind, description, payment=None, card=None):
    if amount <= 0:
        raise ValueError("Credit amount must be positive")
    wallet = get_wallet(user, lock=True)
    wallet.balance += amount
    wallet.save(update_fields=["balance", "updated_at"])
    TokenLot.objects.create(user=user, granted=amount, remaining=amount,
                            expires_at=timezone.now() + timedelta(days=settings.TOKEN_EXPIRY_DAYS))
    return TokenTransaction.objects.create(
        user=user, kind=kind, amount=amount, balance_after=wallet.balance,
        description=description, payment=payment, card=card,
    )


@transaction.atomic
def remove_tokens(user, amount, kind, description, card=None):
    """Take tokens off, using the ones that expire soonest first. Raises InsufficientTokens without changing anything."""
    if amount <= 0:
        raise ValueError("Amount must be positive")
    wallet = get_wallet(user, lock=True)
    if wallet.balance < amount:
        raise InsufficientTokens(amount, wallet.balance)
    left = amount
    for lot in TokenLot.objects.select_for_update().filter(user=user, remaining__gt=0):
        take = min(lot.remaining, left)
        lot.remaining -= take
        lot.save(update_fields=["remaining"])
        left -= take
        if not left:
            break
    wallet.balance -= amount
    wallet.save(update_fields=["balance", "updated_at"])
    return TokenTransaction.objects.create(
        user=user, kind=kind, amount=-amount, balance_after=wallet.balance, description=description, card=card,
    )


def spend(user, amount, description, card=None):
    """Deduct tokens atomically. Raises InsufficientTokens without changing anything."""
    return remove_tokens(user, amount, TokenTransaction.Kind.SPEND, description, card=card)


def upcoming_expiries(user, limit=4):
    """[(tokens, expires_at)] for the batches still unspent, soonest first."""
    return [(lot.remaining, lot.expires_at) for lot in
            TokenLot.objects.filter(user=user, remaining__gt=0, expires_at__gt=timezone.now())[:limit]]


def grant_welcome_tokens(user):
    if settings.WELCOME_TOKENS > 0:
        credit(user, settings.WELCOME_TOKENS, TokenTransaction.Kind.WELCOME, "Welcome to Giggles Mail")
    else:
        get_wallet(user)


@transaction.atomic
def settle_payment(reference, paystack_data):
    """Mark a payment successful and credit tokens exactly once.

    Called from both the webhook and the browser-return verify call; whichever
    arrives first credits, the other is a no-op. Returns the Payment.
    """
    payment = Payment.objects.select_for_update().select_related("user").get(reference=reference)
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

    if payment.user_id is None:
        # The account was deleted while this payment was in flight: keep the record, credit nothing.
        log.error("Payment %s (%s) succeeded but its account was deleted. Refund it in Paystack.", reference, payment.user_email)
        payment.status = Payment.Status.SUCCESS
        payment.paid_at = timezone.now()
        payment.save(update_fields=["gateway_response", "channel", "status", "paid_at"])
        return payment

    payment.status = Payment.Status.SUCCESS
    payment.paid_at = timezone.now()
    payment.credited = True
    payment.save()
    credit(
        payment.user, payment.tokens, TokenTransaction.Kind.PURCHASE,
        f"Bought {payment.package.name} ({payment.tokens} tokens)", payment=payment,
    )
    log.info("Credited %s tokens to %s for %s", payment.tokens, payment.user, reference)
    return payment
