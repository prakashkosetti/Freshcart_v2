from rest_framework.pagination import PageNumberPagination


class ProductPagination(PageNumberPagination):
    page_size = 12
    page_size_query_param = "page_size"  # the cart asks for up to 100 ids at once
    max_page_size = 100
