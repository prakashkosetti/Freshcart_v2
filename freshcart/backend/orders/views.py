from django.conf import settings
from django.shortcuts import get_object_or_404
from rest_framework import generics, status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from .errors import OrderError
from .models import Order
from .serializers import OrderCreateSerializer, OrderSerializer
from .services import create_order
from .slots import available_slots

SHIPPING_FIELDS = ("full_name", "phone", "address_line", "city", "state", "pincode")


class StoreConfigView(APIView):
    """Public settings the storefront needs to show correct totals."""

    permission_classes = [AllowAny]

    def get(self, request):
        return Response(
            {
                "store_name": settings.STORE_NAME,
                "currency": settings.CURRENCY,
                "delivery_fee": f"{settings.DELIVERY_FEE:.2f}",
                "free_delivery_threshold": f"{settings.FREE_DELIVERY_THRESHOLD:.2f}",
                "max_qty_per_item": settings.MAX_QTY_PER_ITEM,
                "online_payments_enabled": settings.ONLINE_PAYMENTS_ENABLED,
                "unpaid_order_expiry_minutes": settings.UNPAID_ORDER_EXPIRY_MINUTES,
                "delivery_options": [{"date": o["date"].isoformat(), "slots": o["slots"]} for o in available_slots()],
            }
        )


class OrderListCreateView(generics.ListCreateAPIView):
    serializer_class = OrderSerializer

    def get_throttles(self):
        # Only placing orders is rate-limited, not browsing your history.
        self.throttle_scope = "orders" if self.request.method == "POST" else None
        return super().get_throttles()

    def get_queryset(self):
        return Order.objects.filter(user=self.request.user).prefetch_related("items")

    def create(self, request, *args, **kwargs):
        serializer = OrderCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        try:
            order = create_order(
                user=request.user,
                items=data["items"],
                shipping={field: data[field] for field in SHIPPING_FIELDS},
                payment_method=data["payment_method"],
                notes=data["notes"],
                save_address=data["save_address"],
                delivery_date=data["delivery_date"],
                delivery_slot=data["delivery_slot"],
            )
        except OrderError as exc:
            return Response(
                {"detail": exc.message, "items": exc.items}, status=status.HTTP_409_CONFLICT
            )
        return Response(OrderSerializer(order).data, status=status.HTTP_201_CREATED)


class OrderDetailView(generics.RetrieveAPIView):
    serializer_class = OrderSerializer

    def get_queryset(self):
        return Order.objects.filter(user=self.request.user).prefetch_related("items")


class OrderCancelView(APIView):
    def post(self, request, pk):
        order = get_object_or_404(Order, pk=pk, user=request.user)
        try:
            order.cancel()
        except OrderError as exc:
            return Response({"detail": exc.message}, status=status.HTTP_409_CONFLICT)
        return Response(OrderSerializer(order).data)
