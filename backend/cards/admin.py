from django.contrib import admin

from .models import Card, CardTemplate, Category, CustomDesignRequest, MediaAsset, MusicTrack, SiteSettings


@admin.register(CardTemplate)
class CardTemplateAdmin(admin.ModelAdmin):
    list_display = ("name", "key", "category", "token_cost", "is_active", "audio_enabled", "is_new", "sort_order")
    list_editable = ("token_cost", "is_active", "audio_enabled", "is_new", "sort_order")
    prepopulated_fields = {"key": ("name",)}


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ("name", "slug", "sort_order", "is_active")
    list_editable = ("sort_order", "is_active")
    prepopulated_fields = {"slug": ("name",)}


@admin.register(MusicTrack)
class MusicTrackAdmin(admin.ModelAdmin):
    list_display = ("title", "artist", "mood", "token_cost", "is_active", "sort_order")
    list_editable = ("token_cost", "is_active", "sort_order")
    list_filter = ("mood",)


@admin.register(Card)
class CardAdmin(admin.ModelAdmin):
    list_display = ("title", "slug", "owner", "template", "status", "views", "updated_at")
    list_filter = ("status", "template")
    search_fields = ("title", "slug", "owner__email", "recipient_name")
    readonly_fields = ("slug", "views", "paid_items", "created_at", "updated_at", "published_at")


@admin.register(MediaAsset)
class MediaAssetAdmin(admin.ModelAdmin):
    list_display = ("original_name", "kind", "owner", "size", "created_at")
    list_filter = ("kind",)
    search_fields = ("owner__email", "original_name")


@admin.register(CustomDesignRequest)
class CustomDesignRequestAdmin(admin.ModelAdmin):
    list_display = ("occasion", "owner", "contact", "needed_by", "budget", "status", "quote_amount", "created_at")
    list_filter = ("status",)
    list_editable = ("status",)
    search_fields = ("owner__email", "occasion", "contact")


@admin.register(SiteSettings)
class SiteSettingsAdmin(admin.ModelAdmin):
    list_display = ("voice_note_cost", "custom_music_cost", "support_email")
