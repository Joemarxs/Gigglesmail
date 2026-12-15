from rest_framework import serializers

from . import region
from .models import Payment, TokenPackage, TokenTransaction


class ShownPriceMixin(serializers.Serializer):
    """price/currency is what is charged (KES). display_* is what this visitor should be shown."""
    display_price = serializers.SerializerMethodField()
    display_currency = serializers.SerializerMethodField()

    def _shown(self, obj):
        request = self.context.get("request")
        if request is None:
            return obj.price, obj.currency
        return region.shown_price(obj, request)

    def get_display_price(self, obj):
        amount = self._shown(obj)[0]
        return float(amount)

    def get_display_currency(self, obj):
        return self._shown(obj)[1]


class TokenPackageSerializer(ShownPriceMixin, serializers.ModelSerializer):
    class Meta:
        model = TokenPackage
        fields = ("id", "name", "tokens", "price", "currency", "display_price", "display_currency", "tagline", "is_featured")


class TokenTransactionSerializer(serializers.ModelSerializer):
    card_slug = serializers.CharField(source="card.slug", default=None, read_only=True)

    class Meta:
        model = TokenTransaction
        fields = ("id", "kind", "amount", "balance_after", "description", "card_slug", "created_at")


class PaymentSerializer(serializers.ModelSerializer):
    package_name = serializers.SerializerMethodField()

    def get_package_name(self, obj):
        return obj.label or (obj.package.name if obj.package_id else "")

    class Meta:
        model = Payment
        fields = ("reference", "package_name", "tokens", "amount", "currency", "shown_amount", "shown_currency",
                  "status", "channel", "created_at", "paid_at")
