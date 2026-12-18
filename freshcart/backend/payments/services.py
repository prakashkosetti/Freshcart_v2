import hashlib
import hmac
import logging

import razorpay
from django.conf import settings
from django.db import transaction

from orders.emails import send_order_confirmation
from orders.models import Order

from .models import Payment

logger = logging.getLogger(__name__)


class PaymentError(Exception):
    pass


def _client():
    return razorpay.Client(auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET))


def _hmac_hex(secret, message):
    return hmac.new(secret.encode(), message, hashlib.sha256).hexdigest()


def signature_is_valid(razorpay_order_id, razorpay_payment_id, signature):
    """Razorpay signs "<order_id>|<payment_id>" with the key secret (HMAC-SHA256)."""
    expected = _hmac_hex(
        settings.RAZORPAY_KEY_SECRET, f"{razorpay_order_id}|{razorpay_payment_id}".encode()
    )
    return hmac.compare_digest(expected, str(signature or ""))


def webhook_signature_is_valid(raw_body, signature):
    if not settings.RAZORPAY_WEBHOOK_SECRET:
        return False
    expected = _hmac_hex(settings.RAZORPAY_WEBHOOK_SECRET, raw_body)
    return hmac.compare_digest(expected, str(signature or ""))


def start_checkout(order):
    """
    Return the details the browser needs to open Razorpay Checkout for `order`.
    Re-uses the existing Razorpay order when the customer retries payment.
    """
    if not settings.ONLINE_PAYMENTS_ENABLED:
        raise PaymentError("Online payment is not available right now.")
    if not order.can_pay:
        raise PaymentError("This order can't be paid online.")

    payment = Payment.objects.filter(order=order).first()
    if payment is None:
        try:
            remote = _client().order.create(
                {
                    "amount": int(order.total * 100),  # paise
                    "currency": settings.CURRENCY,
                    "receipt": f"order_{order.pk}",
                    "notes": {"order_id": str(order.pk)},
                }
            )
        except Exception as exc:
            logger.exception("Razorpay order creation failed for order %s", order.pk)
            raise PaymentError(
                "We couldn't reach the payment provider. Please try again."
            ) from exc
        payment = Payment.objects.create(
            order=order, provider_order_id=remote["id"], amount=order.total
        )

    return {
        "key": settings.RAZORPAY_KEY_ID,
        "razorpay_order_id": payment.provider_order_id,
        "amount": int(order.total * 100),
        "currency": settings.CURRENCY,
        "name": settings.STORE_NAME,
        "description": f"Order #{order.pk}",
    }


def mark_paid(payment, *, payment_id, signature=""):
    """
    Idempotently record a successful payment (called by both the browser
    callback and the webhook, whichever arrives first).
    """
    with transaction.atomic():
        payment = Payment.objects.select_for_update().get(pk=payment.pk)
        order = Order.objects.select_for_update().get(pk=payment.order_id)
        if payment.status == Payment.Status.PAID:
            return order, False

        payment.status = Payment.Status.PAID
        payment.provider_payment_id = payment_id
        payment.signature = signature
        payment.save()

        if order.status == Order.Status.CANCELLED:
            # Paid after we expired the order: stock is already released, so
            # flag it for a refund instead of reviving it.
            order.payment_status = Order.PaymentStatus.REFUND_DUE
            order.save(update_fields=["payment_status", "updated_at"])
            logger.warning("Order %s was paid after cancellation: refund due", order.pk)
            return order, False

        order.payment_status = Order.PaymentStatus.PAID
        if order.status == Order.Status.PENDING:
            order.status = Order.Status.CONFIRMED
        order.save(update_fields=["payment_status", "status", "updated_at"])

    transaction.on_commit(lambda: send_order_confirmation(order))
    return order, True


def verify_and_mark_paid(order, razorpay_order_id, razorpay_payment_id, signature):
    payment = Payment.objects.filter(order=order).first()
    if payment is None or payment.provider_order_id != razorpay_order_id:
        raise PaymentError("This payment doesn't match the order.")
    if not signature_is_valid(razorpay_order_id, razorpay_payment_id, signature):
        raise PaymentError("Payment verification failed.")
    return mark_paid(payment, payment_id=razorpay_payment_id, signature=signature)[0]

