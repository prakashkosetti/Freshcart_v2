import os

from django.conf import settings
from django.contrib import admin
from django.db import connection
from django.http import JsonResponse
from django.urls import include, path, re_path
from django.views.static import serve


def health(request):
    """Used by Docker / load balancers to check the app and database are up."""
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
    except Exception:
        return JsonResponse({"status": "error"}, status=503)
    return JsonResponse({"status": "ok"})


ADMIN_URL = os.getenv("DJANGO_ADMIN_URL", "admin/")

urlpatterns = [
    path(ADMIN_URL, admin.site.urls),
    path("api/health/", health),
    path("api/", include("products.urls")),
    path("api/", include("users.urls")),
    path("api/", include("orders.urls")),
    path("api/", include("payments.urls")),
]

if settings.SERVE_MEDIA:
    urlpatterns += [
        re_path(
            r"^media/(?P<path>.*)$", serve, {"document_root": settings.MEDIA_ROOT}
        ),
    ]

admin.site.site_header = f"{settings.STORE_NAME} admin"
admin.site.site_title = f"{settings.STORE_NAME} admin"
