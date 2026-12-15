from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.http import JsonResponse
from django.urls import include, path

from cards.views import share_preview

admin.site.site_header = "Giggles Mail admin"
admin.site.site_title = "Giggles Mail"

urlpatterns = [
    path(settings.ADMIN_URL, admin.site.urls),
    path("api/health/", lambda r: JsonResponse({"ok": True})),
    path("api/auth/", include("accounts.urls")),
    path("api/wallet/", include("wallet.urls")),
    path("api/", include("cards.urls")),
    path("s/<slug:slug>", share_preview, name="share-preview"),
]

if settings.DEBUG or not settings.USE_R2:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
