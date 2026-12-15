from django.contrib import admin

from .models import Payment


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    list_display = ("reference", "user_email", "label", "amount", "currency", "status", "channel", "created_at")
    list_filter = ("status", "currency", "channel")
    search_fields = ("reference", "user_email", "label")
    readonly_fields = [f.name for f in Payment._meta.fields]

    def has_add_permission(self, request):
        return False
