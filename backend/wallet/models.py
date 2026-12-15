import uuid

from django.conf import settings
from django.db import models


class Wallet(models.Model):
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="wallet")
    balance = models.PositiveIntegerField(default=0)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.user} — {self.balance} tokens"


class TokenTransaction(models.Model):
    """Append-only ledger. Balance must always equal the sum of `amount`."""

    class Kind(models.TextChoices):
        PURCHASE = "purchase", "Purchase"
        SPEND = "spend", "Spend"
        WELCOME = "welcome", "Welcome bonus"
        REFUND = "refund", "Refund"
        ADJUSTMENT = "adjustment", "Admin adjustment"
        EXPIRED = "expired", "Expired"

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="token_transactions")
    kind = models.CharField(max_length=20, choices=Kind.choices)
    amount = models.IntegerField(help_text="Positive adds tokens, negative removes them")
    balance_after = models.PositiveIntegerField()
    description = models.CharField(max_length=200)
    payment = models.ForeignKey("Payment", null=True, blank=True, on_delete=models.SET_NULL, related_name="ledger")
    card = models.ForeignKey("cards.Card", null=True, blank=True, on_delete=models.SET_NULL, related_name="ledger")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ("-created_at", "-id")

    def __str__(self):
        return f"{self.user} {self.amount:+d} ({self.kind})"


class TokenLot(models.Model):
    """One batch of tokens and when it runs out. Spending uses the batch that expires first.
    The wallet balance is always the sum of `remaining` over a person's batches."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="token_lots")
    granted = models.PositiveIntegerField()
    remaining = models.PositiveIntegerField()
    expires_at = models.DateTimeField(db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ("expires_at", "id")

    def __str__(self):
        return f"{self.user}: {self.remaining}/{self.granted} until {self.expires_at:%Y-%m-%d}"


class TokenPackage(models.Model):
    name = models.CharField(max_length=60)
    tokens = models.PositiveIntegerField()
    price = models.PositiveIntegerField(help_text="Whole currency units, e.g. 250 = KES 250")
    currency = models.CharField(max_length=3, default="KES")
    price_usd = models.DecimalField(max_digits=8, decimal_places=2, null=True, blank=True,
                                    help_text="Price shown to people outside Kenya, in US dollars. They are charged the KES price. Leave empty to work it out from the exchange rate.")
    tagline = models.CharField(max_length=120, blank=True)
    is_featured = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)
    sort_order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ("sort_order", "price")

    def __str__(self):
        return f"{self.name}: {self.tokens} tokens for {self.currency} {self.price}"


def _reference():
    return f"BHS-{uuid.uuid4().hex[:20].upper()}"


class Payment(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        SUCCESS = "success", "Success"
        FAILED = "failed", "Failed"
        ABANDONED = "abandoned", "Abandoned"

    user = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="payments")
    user_email = models.EmailField(blank=True, help_text="Kept so the payment is still traceable after the account is deleted")
    package = models.ForeignKey(TokenPackage, null=True, blank=True, on_delete=models.PROTECT, related_name="payments")
    label = models.CharField(max_length=80, blank=True, help_text="What was bought, e.g. the bundle name")
    reference = models.CharField(max_length=64, unique=True, default=_reference)
    tokens = models.PositiveIntegerField(help_text="Snapshot of tokens at purchase time")
    amount = models.PositiveIntegerField(help_text="Whole currency units at purchase time")
    currency = models.CharField(max_length=3, default="KES")
    shown_currency = models.CharField(max_length=3, blank=True, help_text="Currency the customer saw, if different from what was charged")
    shown_amount = models.DecimalField(max_digits=8, decimal_places=2, null=True, blank=True)
    country = models.CharField(max_length=2, blank=True)
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.PENDING)
    channel = models.CharField(max_length=40, blank=True, help_text="mobile_money, card, bank, …")
    authorization_url = models.URLField(max_length=500, blank=True)
    credited = models.BooleanField(default=False)
    gateway_response = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    paid_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ("-created_at",)

    def save(self, *args, **kwargs):
        if self.user_id and not self.user_email:
            self.user_email = self.user.email
        super().save(*args, **kwargs)

    @property
    def amount_subunit(self):
        # Paystack expects the lowest currency unit (cents for KES)
        return self.amount * 100

    def __str__(self):
        return f"{self.reference} {self.status}"
