from django.urls import path

from .views import (InitializePaymentView, PackageListView, PaymentHistoryView, RegionView, PaystackWebhookView,
                    VerifyPaymentView, WalletView)

urlpatterns = [
    path("", WalletView.as_view()),
    path("region/", RegionView.as_view()),
    path("packages/", PackageListView.as_view()),
    path("payments/", PaymentHistoryView.as_view()),
    path("payments/initialize/", InitializePaymentView.as_view()),
    path("payments/verify/<str:reference>/", VerifyPaymentView.as_view()),
    path("paystack/webhook/", PaystackWebhookView.as_view()),
]
