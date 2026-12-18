"""Load a small demo catalogue. Safe to run more than once."""
from decimal import Decimal

from django.conf import settings
from django.core.management.base import BaseCommand

from products.models import Category, Product

CATEGORIES = [
    ("Fruits", "Fresh and seasonal fruits packed with natural vitamins and nutrients."),
    ("Vegetables", "Fresh farm vegetables for healthy and delicious everyday meals."),
    ("Dairy & Eggs", "Quality dairy products and eggs for your daily nutritional needs."),
    ("Snacks", "Tasty snacks and quick bites for every occasion."),
    ("Beverages", "Refreshing drinks and beverages for every moment."),
    ("Bakery", "Freshly baked bread, cakes and delicious bakery products."),
]

# (category, name, description, unit, price, stock, image file in media/products, featured)
PRODUCTS = [
    ("Fruits", "Fresh Apples", "Juicy, naturally sweet apples. Great for snacking and fruit salads.", "1 kg", "150", 50, "apples.webp", True),
    ("Fruits", "Fresh Bananas", "Naturally sweet bananas, rich in potassium and energy.", "1 dozen", "60", 100, "bananas.jpg", True),
    ("Vegetables", "Tomatoes", "Red, juicy tomatoes for curries, salads and soups.", "1 kg", "40", 100, "tomatos.jpg", True),
    ("Vegetables", "Potatoes", "Good-quality potatoes for fries, curries and everyday cooking.", "1 kg", "35", 100, "potatos.jpg", False),
    ("Dairy & Eggs", "Fresh Milk", "Fresh, nutritious milk for tea, coffee and cooking.", "1 L", "30", 60, "milk.jpg", True),
    ("Snacks", "Potato Chips", "Crispy potato chips for evening snacks and parties.", "1 pack", "20", 75, "potato_chips.jpg", False),
]


class Command(BaseCommand):
    help = "Create demo categories and products (idempotent)."

    def handle(self, *args, **options):
        categories = {}
        for name, description in CATEGORIES:
            categories[name], _ = Category.objects.get_or_create(
                name=name, defaults={"description": description}
            )

        created = 0
        for cat, name, desc, unit, price, stock, image, featured in PRODUCTS:
            product, was_created = Product.objects.get_or_create(
                name=name,
                defaults={
                    "category": categories[cat], "description": desc, "unit": unit,
                    "price": Decimal(price), "stock": stock, "is_featured": featured,
                },
            )
            if was_created:
                created += 1
                if (settings.MEDIA_ROOT / "products" / image).exists():
                    product.image = f"products/{image}"
                    product.save(update_fields=["image"])

        self.stdout.write(self.style.SUCCESS(
            f"{len(categories)} categories ready, {created} new products added."
        ))
