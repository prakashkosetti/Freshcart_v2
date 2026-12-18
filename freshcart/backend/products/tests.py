from decimal import Decimal

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from rest_framework.test import APITestCase

from .models import Category, Product


class ProductAPITests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.fruit = Category.objects.create(name="Fruits")
        cls.dairy = Category.objects.create(name="Dairy")
        cls.hidden_cat = Category.objects.create(name="Hidden", is_active=False)
        cls.apple = Product.objects.create(category=cls.fruit, name="Apple", price="150", stock=5)
        cls.banana = Product.objects.create(category=cls.fruit, name="Banana", price="60", stock=0)
        cls.milk = Product.objects.create(category=cls.dairy, name="Milk", price="30", stock=9, is_featured=True)
        cls.retired = Product.objects.create(category=cls.fruit, name="Retired", price="1", stock=9, is_available=False)
        cls.in_hidden = Product.objects.create(category=cls.hidden_cat, name="Secret", price="1", stock=9)

    def names(self, res):
        return [p["name"] for p in res.data["results"]]

    def test_public_list_hides_unavailable_but_shows_out_of_stock(self):
        res = self.client.get("/api/products/")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(self.names(res), ["Apple", "Banana", "Milk"])
        banana = next(p for p in res.data["results"] if p["name"] == "Banana")
        self.assertFalse(banana["in_stock"])

    def test_hidden_products_have_no_detail_page(self):
        self.assertEqual(self.client.get(f"/api/products/{self.retired.id}/").status_code, 404)
        self.assertEqual(self.client.get(f"/api/products/{self.in_hidden.id}/").status_code, 404)
        self.assertEqual(self.client.get(f"/api/products/{self.apple.id}/").status_code, 200)

    def test_search_category_and_ids_filters(self):
        self.assertEqual(self.names(self.client.get("/api/products/?search=mil")), ["Milk"])
        self.assertEqual(self.names(self.client.get(f"/api/products/?category={self.fruit.id}")), ["Apple", "Banana"])
        ids = f"{self.apple.id},{self.milk.id},abc"
        self.assertEqual(self.names(self.client.get(f"/api/products/?ids={ids}")), ["Apple", "Milk"])
        self.assertEqual(self.names(self.client.get("/api/products/?in_stock=true")), ["Apple", "Milk"])
        self.assertEqual(self.names(self.client.get("/api/products/?is_featured=true")), ["Milk"])

    def test_ordering_by_price(self):
        res = self.client.get("/api/products/?ordering=-price")
        self.assertEqual(self.names(res), ["Apple", "Banana", "Milk"])

    def test_pagination_shape(self):
        for i in range(15):
            Product.objects.create(category=self.dairy, name=f"Extra {i:02d}", price="1", stock=1)
        res = self.client.get("/api/products/")
        self.assertEqual(res.data["count"], 18)
        self.assertEqual(len(res.data["results"]), 12)
        self.assertIsNotNone(res.data["next"])

    def test_page_size_can_be_raised_up_to_100(self):
        for i in range(15):
            Product.objects.create(category=self.dairy, name=f"Extra {i:02d}", price="1", stock=1)
        self.assertEqual(len(self.client.get("/api/products/?page_size=100").data["results"]), 18)
        self.assertEqual(len(self.client.get("/api/products/?page_size=5").data["results"]), 5)

    def test_categories_only_active_and_unpaginated(self):
        res = self.client.get("/api/categories/")
        self.assertEqual([c["name"] for c in res.data], ["Dairy", "Fruits"])

    def test_image_url_is_absolute(self):
        with override_settings(MEDIA_ROOT="/tmp/freshcart-test-media"):
            self.apple.image = SimpleUploadedFile("a.jpg", b"fake", content_type="image/jpeg")
            self.apple.save()
            res = self.client.get(f"/api/products/{self.apple.id}/")
        self.assertTrue(res.data["image_url"].startswith("http://testserver/media/products/"))

    def test_price_serialised_as_decimal_string(self):
        res = self.client.get(f"/api/products/{self.apple.id}/")
        self.assertEqual(Decimal(res.data["price"]), Decimal("150.00"))
