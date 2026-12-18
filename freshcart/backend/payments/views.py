import json
import logging

from django.shortcuts import get_object_or_404
from django.views.decorators.csrf import csrf_exempt
from rest_framework import serializers, status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from orders.models import Order
from orders.serializers import OrderSerializer

from . import services
from .models import Payment

logger = logging.getLogger(__name__)


class CheckoutSerializer(serializers.Serializer):
    order = serializers.IntegerField(min_value=1)


class VerifySerializer(serializers.Serializer):
    order = serializers.IntegerField(min_value=1)
    razorpay_order_id = serializers.CharField()
    razorpay_payment_id = serializers.CharField()
    razorpay_signature = serializers.CharField()


class StartCheckoutView(APIView):
    """POST {order} -> parameters for Razorpay Checkout (also used to retry)."""

    def post(self, request):
        serializer = CheckoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        order = get_object_or_404(Order, pk=serializer.validated_data["order"], user=request.user)
        try:
            return Response(services.start_checkout(order))
        except services.PaymentError as exc:
            code = status.HTTP_502_BAD_GATEWAY if "reach" in str(exc) else status.HTTP_400_BAD_REQUEST
            return Response({"detail": str(exc)}, status=code)


class VerifyPaymentView(APIView):
    """Called by the browser after Razorpay reports success."""

    def post(self, request):
        serializer = VerifySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        order = get_object_or_404(Order, pk=data["order"], user=request.user)
        try:
            order = services.verify_and_mark_paid(
                order, data["razorpay_order_id"], data["razorpay_payment_id"],
                data["razorpay_signature"],
            )
        except services.PaymentError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        return Response(OrderSerializer(order).data)


class RazorpayWebhookView(APIView):
    """
    Server-to-server notification, so an order is still confirmed if the
    customer closes the tab right after paying.
    Configure in the Razorpay dashboard: URL  https://<your-domain>/api/payments/razorpay/webhook/
    with events `payment.captured` and `order.paid`, and set RAZORPAY_WEBHOOK_SECRET.
    """

    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = []

    @classmethod
    def as_view(cls, **initkwargs):
        return csrf_exempt(super().as_view(**initkwargs))

    def post(self, request):
        raw = request.body
        if not services.webhook_signature_is_valid(raw, request.headers.get("X-Razorpay-Signature")):
            return Response(status=status.HTTP_400_BAD_REQUEST)
        try:
            payload = json.loads(raw)
            event = payload.get("event")
            entity = payload["payload"]["payment"]["entity"]
        except (ValueError, KeyError, TypeError):
            return Response(status=status.HTTP_200_OK)  # not an event we handle

        if event in {"payment.captured", "order.paid"}:
            payment = Payment.objects.filter(provider_order_id=entity.get("order_id")).first()
            if payment:
                services.mark_paid(payment, payment_id=entity.get("id", ""))
            else:
                logger.warning("Webhook for unknown Razorpay order %s", entity.get("order_id"))
        return Response(status=status.HTTP_200_OK)
