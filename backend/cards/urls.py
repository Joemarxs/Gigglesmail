from django.urls import include, path
from rest_framework.routers import DefaultRouter

from accounts import admin_api as users_adm

from . import admin_api as adm
from .views import (CardViewSet, DesignRequestViewSet, FavoriteDetailView, FavoriteListView, MediaUploadView, MusicTrackListView, PublicCardView, SiteInfoView, TermsView, PrivacyView, DurationListView,
                    TemplateListView, CategoryListView)

router = DefaultRouter()
router.register("cards", CardViewSet, basename="card")
router.register("design-requests", DesignRequestViewSet, basename="design-request")

urlpatterns = [
    path("templates/", TemplateListView.as_view()),
    path("categories/", CategoryListView.as_view()),
    path("admin/categories/", adm.AdminCategoryList.as_view()),
    path("admin/categories/order/", adm.AdminCategoryOrder.as_view()),
    path("admin/categories/<int:pk>/", adm.AdminCategoryDetail.as_view()),
    path("favorites/", FavoriteListView.as_view()),
    path("favorites/<slug:key>/", FavoriteDetailView.as_view()),
    path("admin/templates/sync/", adm.AdminTemplateSync.as_view()),
    path("admin/templates/", adm.AdminTemplateList.as_view()),
    path("admin/templates/<slug:key>/", adm.AdminTemplateDetail.as_view()),
    path("admin/tracks/", adm.AdminTrackList.as_view()),
    path("admin/tracks/<int:pk>/", adm.AdminTrackDetail.as_view()),
    path("admin/durations/", adm.AdminDurationList.as_view()),
    path("admin/durations/<int:pk>/", adm.AdminDurationDetail.as_view()),
    path("admin/bundles/", adm.AdminBundleList.as_view()),
    path("admin/bundles/<int:pk>/", adm.AdminBundleDetail.as_view()),
    path("admin/requests/", adm.AdminDesignRequestList.as_view()),
    path("admin/requests/<int:pk>/", adm.AdminDesignRequestDetail.as_view()),
    path("admin/site/", adm.AdminSiteView.as_view()),
    path("admin/prices/", adm.AdminPricesView.as_view()),
    path("admin/emails/", users_adm.AdminEmailView.as_view()),
    path("admin/users/", users_adm.AdminUserList.as_view()),
    path("admin/users/<int:pk>/", users_adm.AdminUserDetail.as_view()),
    path("admin/users/<int:pk>/suspend/", users_adm.AdminUserSuspend.as_view()),
    path("admin/users/<int:pk>/tokens/", users_adm.AdminUserTokens.as_view()),
    path("music/", MusicTrackListView.as_view()),
    path("media/", MediaUploadView.as_view()),
    path("site/", SiteInfoView.as_view()),
    path("durations/", DurationListView.as_view()),
    path("terms/", TermsView.as_view()),
    path("admin/terms/", adm.AdminTermsView.as_view()),
    path("privacy/", PrivacyView.as_view()),
    path("admin/privacy/", adm.AdminPrivacyView.as_view()),
    path("public/cards/<slug:slug>/", PublicCardView.as_view()),
    path("", include(router.urls)),
]
