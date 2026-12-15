from rest_framework import serializers

from .models import Payment


class PaymentSerializer(serializers.ModelSerializer):
    card_slug = serializers.CharField(source="card.slug", default=None, read_only=True)

    class Meta:
        model = Payment
        fields = ("reference", "label", "amount", "currency", "shown_amount", "shown_currency",
                  "status", "channel", "created_at", "paid_at", "card_slug")
