import uuid

from django.conf import settings
from django.db import models


def _reference():
    return f"BHS-{uuid.uuid4().hex[:20].upper()}"


class Payment(models.Model):
    """One payment for one card, taken by Paystack. When it succeeds the card goes live (or is renewed)."""

    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        SUCCESS = "success", "Success"
        FAILED = "failed", "Failed"
        ABANDONED = "abandoned", "Abandoned"

    user = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="payments")
    user_email = models.EmailField(blank=True, help_text="Kept so the payment is still traceable after the account is deleted")
    card = models.ForeignKey("cards.Card", null=True, blank=True, on_delete=models.SET_NULL, related_name="payments")
    label = models.CharField(max_length=80, blank=True, help_text="What was bought, e.g. the design's name")
    reference = models.CharField(max_length=64, unique=True, default=_reference)
    amount = models.PositiveIntegerField(help_text="Whole currency units at purchase time")
    fee = models.PositiveIntegerField(default=0, help_text="Card processing fee included in the amount, in whole currency units")
    currency = models.CharField(max_length=3, default="KES")
    shown_currency = models.CharField(max_length=3, blank=True, help_text="Currency the customer saw, if different from what was charged")
    shown_amount = models.DecimalField(max_digits=8, decimal_places=2, null=True, blank=True)
    country = models.CharField(max_length=2, blank=True)
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.PENDING)
    channel = models.CharField(max_length=40, blank=True, help_text="mobile_money, card, bank, …")
    authorization_url = models.URLField(max_length=500, blank=True)
    duration = models.ForeignKey("cards.CardDuration", null=True, blank=True, on_delete=models.SET_NULL, related_name="payments")
    free_card = models.BooleanField(default=False, help_text="The design price was covered by the account's free card")
    credited = models.BooleanField(default=False, help_text="The card has been put live for this payment")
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
