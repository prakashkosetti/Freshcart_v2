import logging
from decimal import ROUND_HALF_UP, Decimal

from django.conf import settings
from django.db import transaction
from django.db.models import F

from products.models import Product

from .emails import send_order_confirmation
from .errors import OrderError
from .models import Order, OrderItem

logger = logging.getLogger(__name__)
TWO_PLACES = Decimal("0.01")


def money(value):
    return Decimal(value).quantize(TWO_PLACES, rounding=ROUND_HALF_UP)


def delivery_fee_for(subtotal):
    """Free delivery from the threshold upwards, otherwise a flat fee."""
    if subtotal >= settings.FREE_DELIVERY_THRESHOLD:
        return money(0)
    return money(settings.DELIVERY_FEE)


@transaction.atomic
def create_order(
    *, user, items, shipping, payment_method, notes="", save_address=False,
    delivery_date=None, delivery_slot="",
):
    """
    Create an order from `items` = [{"product": id, "quantity": n}, ...].

    The client only says WHAT and HOW MANY. Prices, availability, delivery fee
    and totals are all decided here, on the server, from the database, with the
    product rows locked so two shoppers can't buy the last unit at once.
    """
    quantities = {}
    for item in items:
        quantities[item["product"]] = quantities.get(item["product"], 0) + item["quantity"]

    for product_id, qty in quantities.items():
        if qty > settings.MAX_QTY_PER_ITEM:
            raise OrderError(
                f"You can order at most {settings.MAX_QTY_PER_ITEM} of any one item."
            )

    # Lock rows in a stable order so concurrent orders can't deadlock each other.
    products = {
        p.id: p
        for p in Product.objects.select_for_update(of=("self",))
        .filter(id__in=quantities.keys(), is_available=True, category__is_active=True)
        .order_by("id")
    }

    problems = []
    for product_id, qty in sorted(quantities.items()):
        product = products.get(product_id)
        if product is None:
            problems.append({"product": product_id, "name": None, "available": 0})
        elif qty > product.stock:
            problems.append(
                {"product": product_id, "name": product.name, "available": product.stock}
            )
    if problems:
        raise OrderError(
            "Some items in your cart are no longer available in the quantity you chose.",
            items=problems,
        )

    subtotal = money(sum(products[pid].price * qty for pid, qty in quantities.items()))
    delivery_fee = delivery_fee_for(subtotal)

    order = Order.objects.create(
        user=user,
        payment_method=payment_method,
        subtotal=subtotal,
        delivery_fee=delivery_fee,
        total=subtotal + delivery_fee,
        notes=notes,
        delivery_date=delivery_date,
        delivery_slot=delivery_slot,
        **shipping,
    )
    OrderItem.objects.bulk_create(
        OrderItem(
            order=order,
            product=products[pid],
            product_name=products[pid].name,
            unit=products[pid].unit,
            unit_price=products[pid].price,
            quantity=qty,
        )
        for pid, qty in quantities.items()
    )
    # Atomic decrement in SQL (F expression) on top of the row lock.
    for pid, qty in quantities.items():
        Product.objects.filter(pk=pid).update(stock=F("stock") - qty)

    if save_address:
        for field, value in shipping.items():
            if field != "full_name":
                setattr(user, field, value)
        user.save(update_fields=[f for f in shipping if f != "full_name"])

    if payment_method == Order.PaymentMethod.COD:
        transaction.on_commit(lambda: send_order_confirmation(order))

    return order


def expire_unpaid_orders(minutes):
    """Cancel online orders nobody paid for, releasing their stock."""
    from datetime import timedelta

    from django.utils import timezone

    cutoff = timezone.now() - timedelta(minutes=minutes)
    stale = Order.objects.filter(
        payment_method=Order.PaymentMethod.ONLINE,
        payment_status=Order.PaymentStatus.PENDING,
        status=Order.Status.PENDING,
        created_at__lt=cutoff,
    )
    cancelled = 0
    for order in stale:
        try:
            order.cancel(by_staff=True)
            cancelled += 1
        except OrderError:
            logger.info("Order %s changed while expiring; skipped", order.pk)
    return cancelled
