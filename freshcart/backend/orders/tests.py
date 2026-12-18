from datetime import timedelta
from decimal import Decimal

from django.core import mail
from django.core.cache import cache
from django.core.management import call_command
from django.utils import timezone
from rest_framework.test import APITestCase

from products.models import Category, Product
from users.models import User

from .models import Order

ADDRESS = {
    "full_name": "Asha Rao",
    "phone": "9876543210",
    "address_line": "12 MG Road, Flat 4B",
    "city": "Hyderabad",
    "state": "Telangana",
    "pincode": "500081",
}


class OrderTestCase(APITestCase):
    def setUp(self):
        cache.clear()
        cat = Category.objects.create(name="Fruits")
        self.apple = Product.objects.create(category=cat, name="Apple", unit="1 kg", price="150.00", stock=10)
        self.milk = Product.objects.create(category=cat, name="Milk", unit="1 L", price="30.00", stock=3)
        self.user = User.objects.create_user("asha@example.com", "Fr3sh-Cart-pass!", name="Asha Rao")
        self.client.force_authenticate(self.user)

    def place(self, items, **overrides):
        body = {"items": items, "payment_method": "cod", **ADDRESS}
        body.update(overrides)
        return self.client.post("/api/orders/", body, format="json")


class CreateOrderTests(OrderTestCase):
    def test_anonymous_cannot_order(self):
        self.client.force_authenticate(None)
        self.assertEqual(self.place([{"product": self.apple.id, "quantity": 1}]).status_code, 401)

    def test_server_calculates_prices_and_ignores_client_values(self):
        res = self.place(
            [{"product": self.apple.id, "quantity": 2, "price": "1.00"}],
            total="1.00", subtotal="1.00", delivery_fee="0",
        )
        self.assertEqual(res.status_code, 201)
        self.assertEqual(Decimal(res.data["subtotal"]), Decimal("300.00"))
        self.assertEqual(Decimal(res.data["delivery_fee"]), Decimal("40.00"))
        self.assertEqual(Decimal(res.data["total"]), Decimal("340.00"))
        self.assertEqual(res.data["status"], "pending")
        self.assertEqual(res.data["items"][0]["product_name"], "Apple")

    def test_free_delivery_at_threshold(self):
        # 4 x 150 = 600 >= 499
        res = self.place([{"product": self.apple.id, "quantity": 4}])
        self.assertEqual(Decimal(res.data["delivery_fee"]), Decimal("0.00"))
        self.assertEqual(Decimal(res.data["total"]), Decimal("600.00"))

    def test_stock_is_reduced_and_duplicate_lines_are_merged(self):
        res = self.place([
            {"product": self.apple.id, "quantity": 2},
            {"product": self.apple.id, "quantity": 1},
        ])
        self.assertEqual(res.status_code, 201)
        self.assertEqual(len(res.data["items"]), 1)
        self.assertEqual(res.data["items"][0]["quantity"], 3)
        self.apple.refresh_from_db()
        self.assertEqual(self.apple.stock, 7)

    def test_price_change_after_order_does_not_alter_the_order(self):
        res = self.place([{"product": self.apple.id, "quantity": 1}])
        self.apple.price = Decimal("999.00")
        self.apple.save()
        detail = self.client.get(f"/api/orders/{res.data['id']}/")
        self.assertEqual(Decimal(detail.data["items"][0]["unit_price"]), Decimal("150.00"))

    def test_out_of_stock_returns_409_and_changes_nothing(self):
        res = self.place([
            {"product": self.apple.id, "quantity": 1},
            {"product": self.milk.id, "quantity": 4},  # only 3 left
        ])
        self.assertEqual(res.status_code, 409)
        self.assertEqual(res.data["items"][0]["product"], self.milk.id)
        self.assertEqual(res.data["items"][0]["available"], 3)
        self.assertEqual(Order.objects.count(), 0)
        self.apple.refresh_from_db()
        self.assertEqual(self.apple.stock, 10)  # rolled back, not half-applied

    def test_unavailable_product_returns_409(self):
        self.milk.is_available = False
        self.milk.save()
        res = self.place([{"product": self.milk.id, "quantity": 1}])
        self.assertEqual(res.status_code, 409)

    def test_quantity_cap(self):
        res = self.place([{"product": self.apple.id, "quantity": 21}])
        self.assertEqual(res.status_code, 409)

    def test_validation_errors(self):
        item = [{"product": self.apple.id, "quantity": 1}]
        self.assertEqual(self.place([]).status_code, 400)
        self.assertEqual(self.place(item, pincode="12345").status_code, 400)
        self.assertEqual(self.place(item, phone="123").status_code, 400)
        self.assertEqual(self.place([{"product": self.apple.id, "quantity": 0}]).status_code, 400)

    def test_online_payment_rejected_when_not_configured(self):
        res = self.place([{"product": self.apple.id, "quantity": 1}], payment_method="online")
        self.assertEqual(res.status_code, 400)

    def test_phone_is_normalised(self):
        res = self.place([{"product": self.apple.id, "quantity": 1}], phone="+91 98765-43210")
        self.assertEqual(res.data["phone"], "9876543210")

    def test_save_address_updates_profile(self):
        self.place([{"product": self.apple.id, "quantity": 1}], save_address=True)
        self.user.refresh_from_db()
        self.assertEqual(self.user.city, "Hyderabad")
        self.assertEqual(self.user.pincode, "500081")

    def test_cod_order_sends_confirmation_email(self):
        with self.captureOnCommitCallbacks(execute=True):
            self.place([{"product": self.apple.id, "quantity": 1}])
        self.assertEqual(len(mail.outbox), 1)
        self.assertIn("asha@example.com", mail.outbox[0].to)

    def test_orders_are_rate_limited(self):
        from unittest import mock

        from rest_framework.throttling import ScopedRateThrottle

        with mock.patch.object(ScopedRateThrottle, "THROTTLE_RATES", {"orders": "2/hour"}):
            codes = [
                self.place([{"product": self.apple.id, "quantity": 1}]).status_code
                for _ in range(3)
            ]
        self.assertEqual(codes, [201, 201, 429])


class OrderAccessAndCancelTests(OrderTestCase):
    def test_customers_only_see_their_own_orders(self):
        mine = self.place([{"product": self.apple.id, "quantity": 1}]).data["id"]
        other = User.objects.create_user("bob@example.com", "Fr3sh-Cart-pass!", name="Bob")
        self.client.force_authenticate(other)
        self.assertEqual(self.client.get("/api/orders/").data["count"], 0)
        self.assertEqual(self.client.get(f"/api/orders/{mine}/").status_code, 404)
        self.assertEqual(self.client.post(f"/api/orders/{mine}/cancel/").status_code, 404)

    def test_cancel_restores_stock(self):
        order_id = self.place([{"product": self.apple.id, "quantity": 3}]).data["id"]
        self.apple.refresh_from_db()
        self.assertEqual(self.apple.stock, 7)
        res = self.client.post(f"/api/orders/{order_id}/cancel/")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["status"], "cancelled")
        self.apple.refresh_from_db()
        self.assertEqual(self.apple.stock, 10)

    def test_cannot_cancel_twice_or_after_dispatch(self):
        order_id = self.place([{"product": self.apple.id, "quantity": 1}]).data["id"]
        self.client.post(f"/api/orders/{order_id}/cancel/")
        self.assertEqual(self.client.post(f"/api/orders/{order_id}/cancel/").status_code, 409)
        self.apple.refresh_from_db()
        self.assertEqual(self.apple.stock, 10)  # not restored twice

        order_id = self.place([{"product": self.apple.id, "quantity": 1}]).data["id"]
        Order.objects.filter(pk=order_id).update(status="out_for_delivery")
        self.assertEqual(self.client.post(f"/api/orders/{order_id}/cancel/").status_code, 409)

    def test_paid_order_cancellation_flags_refund(self):
        order_id = self.place([{"product": self.apple.id, "quantity": 1}]).data["id"]
        Order.objects.filter(pk=order_id).update(payment_status="paid", status="confirmed")
        res = self.client.post(f"/api/orders/{order_id}/cancel/")
        self.assertEqual(res.data["payment_status"], "refund_due")

    def test_order_history_is_newest_first_and_paginated(self):
        for _ in range(3):
            self.place([{"product": self.apple.id, "quantity": 1}])
        res = self.client.get("/api/orders/")
        ids = [o["id"] for o in res.data["results"]]
        self.assertEqual(ids, sorted(ids, reverse=True))


class ExpiryAndConfigTests(OrderTestCase):
    def make_order(self, **fields):
        order = Order.objects.create(
            user=self.user, subtotal="150", total="190", delivery_fee="40", **ADDRESS, **fields
        )
        order.items.create(product=self.apple, product_name="Apple", unit_price="150", quantity=2)
        self.apple.stock -= 2
        self.apple.save()
        return order

    def test_unpaid_online_orders_expire_and_release_stock(self):
        old = self.make_order(payment_method="online")
        recent = self.make_order(payment_method="online")
        cod = self.make_order(payment_method="cod")
        past = timezone.now() - timedelta(minutes=45)
        Order.objects.filter(pk__in=[old.pk, cod.pk]).update(created_at=past)

        call_command("expire_unpaid_orders", "--minutes", "30", verbosity=0)

        old.refresh_from_db(); recent.refresh_from_db(); cod.refresh_from_db()
        self.assertEqual(old.status, "cancelled")
        self.assertEqual(recent.status, "pending")
        self.assertEqual(cod.status, "pending")  # COD is never auto-expired
        self.apple.refresh_from_db()
        self.assertEqual(self.apple.stock, 10 - 6 + 2)

    def test_public_config(self):
        self.client.force_authenticate(None)
        res = self.client.get("/api/config/")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["free_delivery_threshold"], "499.00")
        self.assertFalse(res.data["online_payments_enabled"])
