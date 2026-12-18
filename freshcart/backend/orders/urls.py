from django.urls import path

from . import views

urlpatterns = [
    path("config/", views.StoreConfigView.as_view(), name="store-config"),
    path("orders/", views.OrderListCreateView.as_view(), name="orders"),
    path("orders/<int:pk>/", views.OrderDetailView.as_view(), name="order-detail"),
    path("orders/<int:pk>/cancel/", views.OrderCancelView.as_view(), name="order-cancel"),
]
