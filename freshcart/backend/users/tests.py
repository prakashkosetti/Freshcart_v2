from django.core.cache import cache
from django.urls import reverse
from rest_framework.test import APITestCase

from .models import User

STRONG = "Fr3sh-Cart-pass!"


class AuthTests(APITestCase):
    def setUp(self):
        cache.clear()  # reset rate-limit counters between tests

    def register(self, **overrides):
        data = {"email": "Asha@Example.com", "name": "Asha Rao", "password": STRONG}
        data.update(overrides)
        return self.client.post(reverse("register"), data, format="json")

    def test_register_returns_tokens_and_normalises_email(self):
        res = self.register()
        self.assertEqual(res.status_code, 201)
        self.assertEqual(res.data["user"]["email"], "asha@example.com")
        self.assertIn("access", res.data)
        self.assertIn("refresh", res.data)
        self.assertNotIn("password", res.data["user"])

    def test_duplicate_email_is_rejected_case_insensitively(self):
        self.register()
        res = self.register(email="ASHA@example.com")
        self.assertEqual(res.status_code, 400)
        self.assertIn("email", res.data)

    def test_weak_password_is_rejected(self):
        res = self.register(password="12345678")
        self.assertEqual(res.status_code, 400)
        self.assertIn("password", res.data)

    def test_invalid_phone_is_rejected(self):
        self.assertEqual(self.register(phone="12345").status_code, 400)
        self.assertEqual(self.register(phone="+91 98765 43210").status_code, 201)

    def test_login_with_any_email_casing(self):
        User.objects.create_user("asha@example.com", STRONG, name="Asha")
        res = self.client.post(
            reverse("login"), {"email": "ASHA@Example.com", "password": STRONG}, format="json"
        )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["user"]["name"], "Asha")

    def test_wrong_password_is_unauthorised(self):
        User.objects.create_user("asha@example.com", STRONG, name="Asha")
        res = self.client.post(
            reverse("login"), {"email": "asha@example.com", "password": "nope"}, format="json"
        )
        self.assertEqual(res.status_code, 401)

    def test_login_is_rate_limited(self):
        for _ in range(10):
            self.client.post(reverse("login"), {"email": "x@y.com", "password": "bad"}, format="json")
        res = self.client.post(reverse("login"), {"email": "x@y.com", "password": "bad"}, format="json")
        self.assertEqual(res.status_code, 429)

    def test_profile_requires_login_and_can_be_updated(self):
        self.assertEqual(self.client.get(reverse("me")).status_code, 401)
        user = User.objects.create_user("asha@example.com", STRONG, name="Asha")
        self.client.force_authenticate(user)
        res = self.client.patch(
            reverse("me"),
            {"city": "Hyderabad", "pincode": "500081", "email": "hacker@example.com"},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        user.refresh_from_db()
        self.assertEqual(user.city, "Hyderabad")
        self.assertEqual(user.email, "asha@example.com")  # email is read-only

    def test_logout_blacklists_refresh_token(self):
        refresh = self.register().data["refresh"]
        self.assertEqual(self.client.post(reverse("logout"), {"refresh": refresh}).status_code, 204)
        res = self.client.post(reverse("token-refresh"), {"refresh": refresh}, format="json")
        self.assertEqual(res.status_code, 401)

    def test_change_password(self):
        user = User.objects.create_user("asha@example.com", STRONG, name="Asha")
        self.client.force_authenticate(user)
        bad = self.client.post(
            reverse("change-password"), {"old_password": "wrong", "new_password": "An0ther-Pass!"}
        )
        self.assertEqual(bad.status_code, 400)
        ok = self.client.post(
            reverse("change-password"), {"old_password": STRONG, "new_password": "An0ther-Pass!"}
        )
        self.assertEqual(ok.status_code, 200)
        user.refresh_from_db()
        self.assertTrue(user.check_password("An0ther-Pass!"))
