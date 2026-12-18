import hashlib
import hmac
import json
from unittest import mock

from django.core.cache import cache
from django.test import override_settings
from rest_framework.test import APITestCase

from orders.models import Order
from products.models import Category, Product
from users.models import User

from .models import Payment

SECRET = "test_secret"
WEBHOOK_SECRET = "whsec_test"
PAY = override_settings(
    ONLINE_PAYMENTS_ENABLED=True,
    RAZORPAY_KEY_ID="rzp_test_key",
    RAZORPAY_KEY_SECRET=SECRET,
    RAZORPAY_WEBHOOK_SECRET=WEBHOOK_SECRET,
)


def sign(order_id, payment_id, secret=SECRET):
    return hmac.new(secret.encode(), f"{order_id}|{payment_id}".encode(), hashlib.sha256).hexdigest()


@PAY
class PaymentTests(APITestCase):
    def setUp(self):
        cache.clear()
        cat = Category.objects.create(name="Fruits")
        self.apple = Product.objects.create(category=cat, name="Apple", price="150", stock=10)
        self.user = User.objects.create_user("asha@example.com", "Fr3sh-Cart-pass!", name="Asha")
        self.client.force_authenticate(self.user)
        res = self.client.post("/api/orders/", {
            "items": [{"product": self.apple.id, "quantity": 2}], "payment_method": "online",
            "full_name": "Asha Rao", "phone": "9876543210", "address_line": "12 MG Road",
            "city": "Hyderabad", "state": "Telangana", "pincode": "500081",
        }, format="json")
        assert res.status_code == 201, res.data
        self.order = Order.objects.get(pk=res.data["id"])

    def start(self):
        with mock.patch("payments.services._client") as client:
            client.return_value.order.create.return_value = {"id": "order_RZP123"}
            res = self.client.post("/api/payments/checkout/", {"order": self.order.id}, format="json")
        return res, client

    def test_checkout_creates_razorpay_order_in_paise_and_is_reusable(self):
        res, client = self.start()
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["razorpay_order_id"], "order_RZP123")
        self.assertEqual(res.data["amount"], 34000)  # Rs 340 = 300 + 40 delivery, in paise
        sent = client.return_value.order.create.call_args[0][0]
        self.assertEqual(sent["amount"], 34000)
        # A retry reuses the same Razorpay order instead of creating another.
        res2, client2 = self.start()
        client2.return_value.order.create.assert_not_called()
        self.assertEqual(res2.data["razorpay_order_id"], "order_RZP123")
        self.assertEqual(Payment.objects.count(), 1)

    def test_gateway_failure_returns_502_and_keeps_order_retryable(self):
        with mock.patch("payments.services._client") as client:
            client.return_value.order.create.side_effect = RuntimeError("boom")
            res = self.client.post("/api/payments/checkout/", {"order": self.order.id}, format="json")
        self.assertEqual(res.status_code, 502)
        self.assertEqual(Payment.objects.count(), 0)
        self.order.refresh_from_db()
        self.assertEqual(self.order.status, "pending")

    def verify(self, payment_id="pay_ABC", signature=None, rzp_order="order_RZP123"):
        return self.client.post("/api/payments/verify/", {
            "order": self.order.id, "razorpay_order_id": rzp_order,
            "razorpay_payment_id": payment_id,
            "razorpay_signature": signature if signature is not None else sign(rzp_order, payment_id),
        }, format="json")

    def test_valid_signature_confirms_order(self):
        self.start()
        res = self.verify()
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["payment_status"], "paid")
        self.assertEqual(res.data["status"], "confirmed")
        self.assertEqual(self.verify().status_code, 200)  # idempotent

    def test_forged_signature_is_rejected(self):
        self.start()
        res = self.verify(signature=sign("order_RZP123", "pay_ABC", secret="attacker"))
        self.assertEqual(res.status_code, 400)
        self.order.refresh_from_db()
        self.assertEqual(self.order.payment_status, "pending")

    def test_payment_for_a_different_razorpay_order_is_rejected(self):
        self.start()
        self.assertEqual(self.verify(rzp_order="order_OTHER").status_code, 400)

    def test_other_customers_cannot_verify_or_start_payment(self):
        self.start()
        self.client.force_authenticate(User.objects.create_user("bob@example.com", "Fr3sh-Cart-pass!", name="B"))
        self.assertEqual(self.verify().status_code, 404)
        self.assertEqual(self.client.post("/api/payments/checkout/", {"order": self.order.id}).status_code, 404)

    def webhook(self, payload, secret=WEBHOOK_SECRET):
        raw = json.dumps(payload).encode()
        sig = hmac.new(secret.encode(), raw, hashlib.sha256).hexdigest()
        self.client.force_authenticate(None)
        return self.client.post(
            "/api/payments/razorpay/webhook/", data=raw, content_type="application/json",
            HTTP_X_RAZORPAY_SIGNATURE=sig,
        )

    def event(self):
        return {"event": "payment.captured", "payload": {"payment": {"entity": {
            "id": "pay_WH1", "order_id": "order_RZP123"}}}}

    def test_webhook_confirms_order_even_if_browser_never_called_back(self):
        self.start()
        self.assertEqual(self.webhook(self.event()).status_code, 200)
        self.order.refresh_from_db()
        self.assertEqual((self.order.status, self.order.payment_status), ("confirmed", "paid"))

    def test_webhook_with_bad_signature_is_rejected(self):
        self.start()
        self.assertEqual(self.webhook(self.event(), secret="wrong").status_code, 400)
        self.order.refresh_from_db()
        self.assertEqual(self.order.payment_status, "pending")

    def test_payment_after_expiry_is_flagged_for_refund_not_revived(self):
        self.start()
        self.order.cancel(by_staff=True)
        self.apple.refresh_from_db()
        self.assertEqual(self.apple.stock, 10)
        self.webhook(self.event())
        self.order.refresh_from_db()
        self.assertEqual((self.order.status, self.order.payment_status), ("cancelled", "refund_due"))
        self.apple.refresh_from_db()
        self.assertEqual(self.apple.stock, 10)  # stock stays released

    def test_cannot_start_payment_on_cod_order(self):
        Order.objects.filter(pk=self.order.pk).update(payment_method="cod")
        res = self.client.post("/api/payments/checkout/", {"order": self.order.id}, format="json")
        self.assertEqual(res.status_code, 400)
