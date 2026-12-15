from django.urls import path

from .views import InitializePaymentView, PaymentHistoryView, PaystackWebhookView, RegionView, VerifyPaymentView

urlpatterns = [
    path("region/", RegionView.as_view()),
    path("payments/", PaymentHistoryView.as_view()),
    path("payments/initialize/", InitializePaymentView.as_view()),
    path("payments/verify/<str:reference>/", VerifyPaymentView.as_view()),
    path("paystack/webhook/", PaystackWebhookView.as_view()),
]
