from django.urls import path

from . import views

urlpatterns = [
    path("payments/checkout/", views.StartCheckoutView.as_view(), name="payment-checkout"),
    path("payments/verify/", views.VerifyPaymentView.as_view(), name="payment-verify"),
    path("payments/razorpay/webhook/", views.RazorpayWebhookView.as_view(), name="razorpay-webhook"),
]
