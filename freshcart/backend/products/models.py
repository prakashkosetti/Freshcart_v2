from django.core.exceptions import ValidationError
from django.core.validators import MinValueValidator
from django.db import models


class Category(models.Model):
    name = models.CharField(max_length=100, unique=True)
    description = models.TextField(blank=True)
    image = models.ImageField(upload_to="categories/", blank=True, null=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name"]
        verbose_name_plural = "categories"

    def __str__(self):
        return self.name


class Brand(models.Model):
    name = models.CharField(max_length=100, unique=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class Product(models.Model):
    category = models.ForeignKey(Category, on_delete=models.PROTECT, related_name="products")
    brand = models.ForeignKey(
        Brand, on_delete=models.SET_NULL, null=True, blank=True, related_name="products"
    )
    name = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    image = models.ImageField(upload_to="products/", blank=True, null=True)
    unit = models.CharField(
        max_length=50, blank=True, help_text='Pack size shown to customers, e.g. "1 kg"'
    )
    price = models.DecimalField(max_digits=10, decimal_places=2, validators=[MinValueValidator(0)])
    mrp = models.DecimalField(
        "original price (MRP)", max_digits=10, decimal_places=2, null=True, blank=True,
        validators=[MinValueValidator(0)],
        help_text="Crossed-out price shown next to the selling price. Leave empty if there is no discount.",
    )
    pack_group = models.CharField(
        max_length=100, blank=True,
        help_text='Give every pack size of the same item the same label, e.g. "amul-taaza-milk".',
    )
    stock = models.PositiveIntegerField(default=0)
    is_available = models.BooleanField(default=True, help_text="Untick to hide the product from the shop.")
    is_featured = models.BooleanField(default=False, help_text="Show on the home page.")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name"]
        indexes = [
            models.Index(fields=["is_available", "category"]),
            models.Index(fields=["pack_group"]),
        ]

    def __str__(self):
        return self.name

    def clean(self):
        if self.mrp is not None and self.price is not None and self.mrp < self.price:
            raise ValidationError({"mrp": "The original price can't be lower than the selling price."})

    @property
    def in_stock(self):
        return self.stock > 0

    @property
    def discount_percent(self):
        if self.mrp and self.price is not None and self.mrp > self.price:
            return round((self.mrp - self.price) / self.mrp * 100)
        return 0