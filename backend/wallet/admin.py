from django.contrib import admin, messages

from .models import Payment, TokenPackage, TokenTransaction, Wallet
from .services import credit


@admin.register(TokenPackage)
class TokenPackageAdmin(admin.ModelAdmin):
    list_display = ("name", "tokens", "price", "price_usd", "currency", "is_featured", "is_active", "sort_order")
    list_editable = ("price_usd", "is_featured", "is_active", "sort_order")


@admin.register(Wallet)
class WalletAdmin(admin.ModelAdmin):
    list_display = ("user", "balance", "updated_at")
    search_fields = ("user__email",)
    readonly_fields = ("user", "balance", "updated_at")
    actions = ["grant_five_tokens"]

    @admin.action(description="Grant 5 tokens (goodwill)")
    def grant_five_tokens(self, request, queryset):
        for wallet in queryset:
            credit(wallet.user, 5, TokenTransaction.Kind.ADJUSTMENT, f"Goodwill tokens from {request.user.email}")
        self.message_user(request, f"Granted 5 tokens to {queryset.count()} wallet(s).", messages.SUCCESS)


@admin.register(TokenTransaction)
class TokenTransactionAdmin(admin.ModelAdmin):
    list_display = ("user", "kind", "amount", "balance_after", "description", "created_at")
    list_filter = ("kind",)
    search_fields = ("user__email", "description")
    readonly_fields = [f.name for f in TokenTransaction._meta.fields]

    def has_add_permission(self, request):
        return False


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    list_display = ("reference", "user", "label", "amount", "currency", "shown_amount", "shown_currency", "country", "status", "channel", "credited", "created_at")
    list_filter = ("status", "channel", "credited")
    search_fields = ("reference", "user__email")
    readonly_fields = [f.name for f in Payment._meta.fields]
