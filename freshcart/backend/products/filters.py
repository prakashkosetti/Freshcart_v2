import django_filters

from .models import Product


class ProductFilter(django_filters.FilterSet):
    category = django_filters.NumberFilter(field_name="category_id")
    brand = django_filters.NumberFilter(field_name="brand_id") 
    in_stock = django_filters.BooleanFilter(method="filter_in_stock")
    min_price = django_filters.NumberFilter(field_name="price", lookup_expr="gte")
    max_price = django_filters.NumberFilter(field_name="price", lookup_expr="lte")
    # ?ids=1,2,3 -> used by the cart & wishlist to refresh prices and stock
    ids = django_filters.CharFilter(method="filter_ids")

    class Meta:
        model = Product
        fields = ["category", "is_featured"]

    def filter_in_stock(self, queryset, name, value):
        return queryset.filter(stock__gt=0) if value else queryset

    def filter_ids(self, queryset, name, value):
        ids = [int(part) for part in value.split(",") if part.strip().isdigit()][:100]
        return queryset.filter(id__in=ids)
