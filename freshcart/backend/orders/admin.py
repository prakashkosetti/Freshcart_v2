from django.contrib import admin, messages

from .errors import OrderError
from .models import Order, OrderItem


class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0
    can_delete = False
    readonly_fields = ("product", "product_name", "unit", "unit_price", "quantity")

    def has_add_permission(self, request, obj=None):
        return False


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    """
    Orders are created by customers through the API and are read-only here.
    Staff move them along with the actions below, which keep stock and payment
    status consistent (e.g. cancelling returns stock to the shelf).
    """
    list_display = (
        "id", "user", "status", "delivery_date", "delivery_slot", "payment_method",
        "payment_status", "total", "created_at",
    )
    list_filter = ("status", "delivery_date", "payment_method", "payment_status", "created_at")
    search_fields = ("id", "user__email", "full_name", "phone", "pincode")
    date_hierarchy = "created_at"
    inlines = [OrderItemInline]
    actions = ["confirm_orders", "out_for_delivery", "mark_delivered", "cancel_orders"]

    def get_readonly_fields(self, request, obj=None):
        return [f.name for f in Order._meta.fields]

    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False

    def _move(self, request, queryset, *, allowed_from, to, note=None):
        moved = 0
        for order in queryset:
            if order.status not in allowed_from:
                continue
            if (
                to == Order.Status.CONFIRMED
                and order.payment_method == Order.PaymentMethod.ONLINE
                and order.payment_status != Order.PaymentStatus.PAID
            ):
                continue  # online orders are confirmed automatically when paid
            order.status = to
            fields = ["status", "updated_at"]
            if (
                to == Order.Status.DELIVERED
                and order.payment_method == Order.PaymentMethod.COD
            ):
                order.payment_status = Order.PaymentStatus.PAID  # cash collected
                fields.append("payment_status")
            order.save(update_fields=fields)
            moved += 1
        skipped = queryset.count() - moved
        self.message_user(request, f"{moved} order(s) updated.", messages.SUCCESS)
        if skipped:
            self.message_user(
                request,
                f"{skipped} order(s) skipped (wrong status, or online order not yet paid).",
                messages.WARNING,
            )

    @admin.action(description="Confirm selected orders")
    def confirm_orders(self, request, queryset):
        self._move(request, queryset, allowed_from=[Order.Status.PENDING], to=Order.Status.CONFIRMED)

    @admin.action(description="Mark as out for delivery")
    def out_for_delivery(self, request, queryset):
        self._move(
            request, queryset,
            allowed_from=[Order.Status.CONFIRMED], to=Order.Status.OUT_FOR_DELIVERY,
        )

    @admin.action(description="Mark as delivered")
    def mark_delivered(self, request, queryset):
        self._move(
            request, queryset,
            allowed_from=[Order.Status.CONFIRMED, Order.Status.OUT_FOR_DELIVERY],
            to=Order.Status.DELIVERED,
        )

    @admin.action(description="Cancel selected orders (returns stock to the shelf)")
    def cancel_orders(self, request, queryset):
        done = 0
        for order in queryset:
            try:
                order.cancel(by_staff=True)
                done += 1
            except OrderError:
                continue
        self.message_user(request, f"{done} order(s) cancelled and stock restored.", messages.SUCCESS)
