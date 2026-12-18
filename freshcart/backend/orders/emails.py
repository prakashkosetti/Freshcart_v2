import logging

from django.conf import settings
from django.core.mail import send_mail

logger = logging.getLogger(__name__)


def send_order_confirmation(order):
    """Best-effort email; a mail outage must never break checkout."""
    try:
        lines = "\n".join(
            f"  {item.quantity} x {item.product_name} - Rs {item.line_total:.2f}"
            for item in order.items.all()
        )
        pay = (
            "Pay cash on delivery."
            if order.payment_method == order.PaymentMethod.COD
            else "Payment received. Thank you!"
        )
        body = (
            f"Hi {order.full_name},\n\n"
            f"Thanks for your order #{order.pk} at {settings.STORE_NAME}.\n\n"
            f"{lines}\n\n"
            f"Subtotal: Rs {order.subtotal:.2f}\n"
            f"Delivery: Rs {order.delivery_fee:.2f}\n"
            f"Total: Rs {order.total:.2f}\n\n"
            f"{pay}\n\n"
            f"Delivering to:\n  {order.address_line}, {order.city}, "
            f"{order.state} {order.pincode}\n"
        )
        send_mail(
            f"{settings.STORE_NAME} order #{order.pk} confirmed",
            body,
            settings.DEFAULT_FROM_EMAIL,
            [order.user.email],
            fail_silently=False,
        )
    except Exception:
        logger.exception("Could not send confirmation email for order %s", order.pk)
