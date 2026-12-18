from django.contrib import admin

from .models import Brand, Category, Product


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ("name", "is_active", "created_at")
    list_editable = ("is_active",)
    search_fields = ("name",)


@admin.register(Brand)
class BrandAdmin(admin.ModelAdmin):
    search_fields = ("name",)


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = (
        "name", "brand", "category", "unit", "price", "mrp", "stock", "is_available", "is_featured",
    )
    list_editable = ("price", "mrp", "stock", "is_available", "is_featured")
    list_filter = ("category", "brand", "is_available", "is_featured")
    search_fields = ("name", "brand__name", "pack_group")
    list_per_page = 50