from rest_framework import serializers

from .models import Brand, Category, Product


def _absolute(request, file_field):
    if not file_field:
        return None
    url = file_field.url
    return request.build_absolute_uri(url) if request else url


class CategorySerializer(serializers.ModelSerializer):
    image_url = serializers.SerializerMethodField()

    class Meta:
        model = Category
        fields = ["id", "name", "description", "image_url"]

    def get_image_url(self, obj):
        return _absolute(self.context.get("request"), obj.image)

class BrandSerializer(serializers.ModelSerializer):
    class Meta:
        model = Brand
        fields = ["id", "name"]


class ProductSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source="category.name", read_only=True)
    brand_name = serializers.CharField(source="brand.name", read_only=True, default=None)   # NEW
    discount_percent = serializers.IntegerField(read_only=True)                              # NEW
    image_url = serializers.SerializerMethodField()
    in_stock = serializers.BooleanField(read_only=True)

    class Meta:
        model = Product
        fields = [
            "id", "name", "description", "category", "category_name", "brand", "brand_name",
            "image_url", "unit", "price", "mrp", "discount_percent", "stock", "in_stock",
            "is_featured",
        ]
    def get_image_url(self, obj):
        return _absolute(self.context.get("request"), obj.image)


class ProductDetailSerializer(ProductSerializer):
    """Adds the other pack sizes of the same item (only needed on the detail page)."""

    sizes = serializers.SerializerMethodField()

    class Meta(ProductSerializer.Meta):
        fields = ProductSerializer.Meta.fields + ["sizes"]

    def get_sizes(self, obj):
        if not obj.pack_group:
            return []
        siblings = Product.objects.filter(
            pack_group=obj.pack_group, is_available=True, category__is_active=True
        ).order_by("price")
        return [
            {"id": p.id, "unit": p.unit, "price": p.price, "mrp": p.mrp, "in_stock": p.in_stock}
            for p in siblings
        ]