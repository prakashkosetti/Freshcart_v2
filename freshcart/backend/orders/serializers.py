from django.conf import settings
from rest_framework import serializers
from users.validators import normalize_phone, phone_validator, pincode_validator

from .models import Order, OrderItem
from .slots import is_slot_available

class OrderItemInputSerializer(serializers.Serializer):
    product = serializers.IntegerField(min_value=1)
    quantity = serializers.IntegerField(min_value=1)


class OrderCreateSerializer(serializers.Serializer):
    items = OrderItemInputSerializer(many=True, allow_empty=False, max_length=50)
    full_name = serializers.CharField(min_length=2, max_length=150)
    phone = serializers.CharField()
    address_line = serializers.CharField(min_length=5, max_length=255)
    city = serializers.CharField(max_length=100)
    state = serializers.CharField(max_length=100)
    pincode = serializers.CharField(validators=[pincode_validator])
    notes = serializers.CharField(max_length=300, required=False, allow_blank=True, default="")
    payment_method = serializers.ChoiceField(choices=Order.PaymentMethod.choices)
    save_address = serializers.BooleanField(required=False, default=False)
    delivery_date = serializers.DateField(required=False, allow_null=True, default=None)
    delivery_slot = serializers.CharField(max_length=20, required=False, allow_blank=True, default="")


    def validate(self, attrs):
        # Slots are optional only when the shop has switched them off.
        if settings.DELIVERY_SLOTS:
            day, slot = attrs.get("delivery_date"), attrs.get("delivery_slot")
            if not day or not slot:
                raise serializers.ValidationError({"delivery_slot": "Please choose a delivery slot."})
            if not is_slot_available(day, slot):
                raise serializers.ValidationError(
                    {"delivery_slot": "That delivery slot is no longer available. Please choose another."}
                )
        else:
            attrs["delivery_date"], attrs["delivery_slot"] = None, ""
        return attrs

    def validate_phone(self, value):
        value = normalize_phone(value)
        phone_validator(value)
        return value

    def validate_payment_method(self, value):
        if value == Order.PaymentMethod.ONLINE and not settings.ONLINE_PAYMENTS_ENABLED:
            raise serializers.ValidationError("Online payment is not available right now.")
        return value


class OrderItemSerializer(serializers.ModelSerializer):
    line_total = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)

    class Meta:
        model = OrderItem
        fields = ["id", "product", "product_name", "unit", "unit_price", "quantity", "line_total"]


class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True, read_only=True)
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    payment_method_display = serializers.CharField(
        source="get_payment_method_display", read_only=True
    )
    payment_status_display = serializers.CharField(
        source="get_payment_status_display", read_only=True
    )
    can_cancel = serializers.BooleanField(read_only=True)
    can_pay = serializers.BooleanField(read_only=True)

    class Meta:
        model = Order
        fields = [
            "id", "status", "status_display", "payment_method", "payment_method_display",
            "payment_status", "payment_status_display", "subtotal", "delivery_fee", "total",
            "full_name", "phone", "address_line", "city", "state", "pincode", "notes",
            "delivery_date", "delivery_slot", "created_at", "items" , "can_cancel", "can_pay",
        ]
