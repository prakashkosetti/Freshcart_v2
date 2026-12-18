from rest_framework import viewsets
from rest_framework.permissions import AllowAny

from .filters import ProductFilter
from .models import Brand, Category, Product
from .pagination import ProductPagination
from .serializers import (BrandSerializer, CategorySerializer, ProductDetailSerializer, ProductSerializer,)


class CategoryViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Category.objects.filter(is_active=True)
    serializer_class = CategorySerializer
    permission_classes = [AllowAny]
    pagination_class = None

class BrandViewSet(viewsets.ReadOnlyModelViewSet):
    """Only brands that currently have something to buy."""

    queryset = Brand.objects.filter(
        products__is_available=True, products__category__is_active=True
    ).distinct()
    serializer_class = BrandSerializer
    permission_classes = [AllowAny]
    pagination_class = None


class ProductViewSet(viewsets.ReadOnlyModelViewSet):
    """
    GET /api/products/?search=milk&category=3&ordering=price&page=2
    Out-of-stock products are listed (so shoppers see them) but can't be ordered.
    """

    queryset = Product.objects.filter(
        is_available=True, category__is_active=True
    ).select_related("category","brand")
    serializer_class = ProductSerializer
    permission_classes = [AllowAny]
    pagination_class = ProductPagination
    filterset_class = ProductFilter
    search_fields = ["name", "description", "category__name","brand_name"]
    ordering_fields = ["price", "name", "created_at"]
    ordering = ["name"]

    def get_serializer_class(self):
        return ProductDetailSerializer if self.action == "retrieve" else ProductSerializer