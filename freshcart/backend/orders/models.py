from django.conf import settings
from django.db import models, transaction
from django.db.models import F

from products.models import Product
from users.validators import phone_validator, pincode_validator

from .errors import OrderError


class Order(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        CONFIRMED = "confirmed", "Confirmed"
        OUT_FOR_DELIVERY = "out_for_delivery", "Out for delivery"
        DELIVERED = "delivered", "Delivered"
        CANCELLED = "cancelled", "Cancelled"

    class PaymentMethod(models.TextChoices):
        COD = "cod", "Cash on delivery"
        ONLINE = "online", "Online (UPI / card / netbanking)"

    class PaymentStatus(models.TextChoices):
        PENDING = "pending", "Pending"
        PAID = "paid", "Paid"
        REFUND_DUE = "refund_due", "Refund due"
        REFUNDED = "refunded", "Refunded"

    # Customers may cancel until the order is on its way.
    CUSTOMER_CANCELLABLE = (Status.PENDING, Status.CONFIRMED)
    # Staff may also cancel an order that is out for delivery (failed delivery).
    STAFF_CANCELLABLE = (Status.PENDING, Status.CONFIRMED, Status.OUT_FOR_DELIVERY)

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="orders"
    )
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)
    payment_method = models.CharField(max_length=10, choices=PaymentMethod.choices)
    payment_status = models.CharField(
        max_length=12, choices=PaymentStatus.choices, default=PaymentStatus.PENDING
    )

    subtotal = models.DecimalField(max_digits=10, decimal_places=2)
    delivery_fee = models.DecimalField(max_digits=8, decimal_places=2, default=0)
    total = models.DecimalField(max_digits=10, decimal_places=2)

    # Delivery address is copied onto the order so later profile edits don't change it.
    full_name = models.CharField(max_length=150)
    phone = models.CharField(max_length=10, validators=[phone_validator])
    address_line = models.CharField(max_length=255)
    city = models.CharField(max_length=100)
    state = models.CharField(max_length=100)
    pincode = models.CharField(max_length=6, validators=[pincode_validator])
    notes = models.CharField(max_length=300, blank=True)
    delivery_date = models.DateField(null=True, blank=True)
    delivery_slot = models.CharField(max_length=20, blank=True)  # e.g. "10:00-12:00"
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        indexes = [models.Index(fields=["user", "-created_at"])]

    def __str__(self):
        return f"Order #{self.pk}"

    @property
    def can_cancel(self):
        return self.status in self.CUSTOMER_CANCELLABLE

    @property
    def can_pay(self):
        return (
            self.payment_method == self.PaymentMethod.ONLINE
            and self.payment_status == self.PaymentStatus.PENDING
            and self.status == self.Status.PENDING
        )

    def cancel(self, *, by_staff=False):
        """Cancel the order and put its stock back on the shelf (atomic)."""
        allowed = self.STAFF_CANCELLABLE if by_staff else self.CUSTOMER_CANCELLABLE
        with transaction.atomic():
            order = Order.objects.select_for_update().get(pk=self.pk)
            if order.status not in allowed:
                raise OrderError(
                    f"Order #{order.pk} is {order.get_status_display().lower()} "
                    "and can no longer be cancelled."
                )
            for item in order.items.all():
                if item.product_id:
                    Product.objects.filter(pk=item.product_id).update(
                        stock=F("stock") + item.quantity
                    )
            order.status = self.Status.CANCELLED
            if order.payment_status == self.PaymentStatus.PAID:
                order.payment_status = self.PaymentStatus.REFUND_DUE
            order.save(update_fields=["status", "payment_status", "updated_at"])
        self.refresh_from_db()
        return self


class OrderItem(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="items")
    # Product may be deleted later; the name & price are snapshotted below.
    product = models.ForeignKey(Product, on_delete=models.SET_NULL, null=True, blank=True)
    product_name = models.CharField(max_length=200)
    unit = models.CharField(max_length=50, blank=True)
    unit_price = models.DecimalField(max_digits=10, decimal_places=2)
    quantity = models.PositiveIntegerField()

    def __str__(self):
        return f"{self.quantity} x {self.product_name}"

    @property
    def line_total(self):
        return self.unit_price * self.quantity
