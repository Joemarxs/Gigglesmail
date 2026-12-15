import json
import re

from django.conf import settings
from rest_framework import serializers

from .models import Card, CardDuration, CardTemplate, Category, CustomDesignRequest, MediaAsset, MusicTrack

MAX_CONTENT_BYTES = 100_000
SAFE_URL_PREFIXES = ("https://", "http://", "/media/")


def absolute_url(request, file_field):
    if not file_field:
        return None
    url = file_field.url
    if url.startswith("http"):
        return url
    return request.build_absolute_uri(url) if request else url


def _check_urls(node, path="content"):
    """Every value stored under a `url` key must be a plain web/media URL (no javascript: etc.)."""
    if isinstance(node, dict):
        for key, value in node.items():
            if key in {"url", "src"} and value not in (None, ""):
                if not isinstance(value, str) or not value.startswith(SAFE_URL_PREFIXES):
                    raise serializers.ValidationError(f"{path}.{key} must be an uploaded file or https link.")
            _check_urls(value, f"{path}.{key}")
    elif isinstance(node, list):
        for i, value in enumerate(node):
            _check_urls(value, f"{path}[{i}]")


YOUTUBE_RE = re.compile(r"^https?://(www\.|m\.|music\.)?(youtube\.com|youtu\.be|youtube-nocookie\.com)/", re.I)


def _music_url(obj, request, public):
    """The file to play, or None. YouTube, 'none' and the design's own sound have no file here."""
    mode = obj.music_mode
    if mode in ("none", "youtube") or not obj.template.audio_enabled:
        return None
    paid_ok = (not public) or obj.is_paid(Card.ITEM_MUSIC)
    if mode in ("upload", "auto") and obj.custom_music and paid_ok:
        return absolute_url(request, obj.custom_music.file)
    track = obj.music_track
    if mode in ("library", "auto") and track:
        if public and track.token_cost > 0 and not obj.is_paid(f"{Card.ITEM_TRACK_PREFIX}{track.id}"):
            return None  # an unpaid premium song stays silent until its owner pays
        return absolute_url(request, track.file)
    default = obj.template.default_track
    if mode == "auto" and default and default.is_active:
        return absolute_url(request, default.file)
    return None



def _site_base(request, setting):
    """The configured public address. If it was never set (still the localhost default) on a real
    deployment, fall back to the address this request actually came in on, so links never say localhost."""
    configured = getattr(settings, setting)
    if request is None or "localhost" not in configured and "127.0.0.1" not in configured:
        return configured
    host = request.get_host()
    if host.startswith(("localhost", "127.0.0.1")):
        return configured
    if setting == "FRONTEND_URL":
        origin = (request.headers.get("Origin") or "").rstrip("/")
        return origin if origin and "localhost" not in origin else configured
    return f"{request.scheme}://{host}"

class SoundRulesMixin:
    """What the admin decided about sound for the card's design: off means off, and a blank icon means the design's own."""

    def to_representation(self, obj):
        data = super().to_representation(obj)
        if not obj.template.audio_enabled:
            data["music_mode"] = "none"
            data["music_url"] = None
            if "voice_url" in data:
                data["voice_url"] = None
        data["music_icon"] = obj.music_icon or obj.template.default_music_icon
        return data


class CardTemplateSerializer(serializers.ModelSerializer):
    default_music_url = serializers.SerializerMethodField()
    category_name = serializers.SerializerMethodField()
    categories = serializers.ListField(source="category_slugs", child=serializers.CharField(), read_only=True)

    class Meta:
        model = CardTemplate
        fields = ("key", "name", "tagline", "description", "category", "categories", "token_cost", "accent", "paper",
                  "supports_photos", "is_new", "audio_enabled", "default_music_icon", "default_music_url", "default_music_youtube", "category_name")

    def get_category_name(self, obj):
        names = self.context.get("_category_names")
        if names is None:       # one query for the whole list, not one per design
            names = self.context["_category_names"] = dict(Category.objects.values_list("slug", "name"))
        return names.get(obj.category, "")

    def get_default_music_url(self, obj):
        track = obj.default_track
        return absolute_url(self.context.get("request"), track.file) if track and track.is_active else None


class MusicTrackSerializer(serializers.ModelSerializer):
    url = serializers.SerializerMethodField()

    class Meta:
        model = MusicTrack
        fields = ("id", "title", "artist", "mood", "url", "token_cost")

    def get_url(self, obj):
        return absolute_url(self.context.get("request"), obj.file)


class MediaAssetSerializer(serializers.ModelSerializer):
    url = serializers.SerializerMethodField()

    class Meta:
        model = MediaAsset
        fields = ("id", "kind", "url", "original_name", "content_type", "size", "created_at")

    def get_url(self, obj):
        return absolute_url(self.context.get("request"), obj.file)


class CardSerializer(SoundRulesMixin, serializers.ModelSerializer):
    template = serializers.SlugRelatedField(slug_field="key", queryset=CardTemplate.objects.filter(is_active=True))
    template_detail = CardTemplateSerializer(source="template", read_only=True)
    music_track = serializers.PrimaryKeyRelatedField(
        queryset=MusicTrack.objects.filter(is_active=True), allow_null=True, required=False)
    voice_note = serializers.PrimaryKeyRelatedField(
        queryset=MediaAsset.objects.filter(kind=MediaAsset.Kind.VOICE), allow_null=True, required=False)
    custom_music = serializers.PrimaryKeyRelatedField(
        queryset=MediaAsset.objects.filter(kind=MediaAsset.Kind.MUSIC), allow_null=True, required=False)
    duration = serializers.PrimaryKeyRelatedField(
        queryset=CardDuration.objects.filter(is_active=True), allow_null=True, required=False)
    is_expired = serializers.BooleanField(read_only=True)
    pending_charges = serializers.SerializerMethodField()
    music_url = serializers.SerializerMethodField()
    voice_url = serializers.SerializerMethodField()
    custom_music_url = serializers.SerializerMethodField()
    card_url = serializers.SerializerMethodField()
    share_url = serializers.SerializerMethodField()

    class Meta:
        model = Card
        fields = (
            "id", "slug", "title", "recipient_name", "template", "template_detail", "content",
            "music_track", "custom_music", "voice_note", "voice_delay_seconds", "qr_style",
            "music_mode", "music_youtube", "music_volume", "music_icon",
            "status", "paid_items", "pending_charges", "views",
            "music_url", "voice_url", "custom_music_url", "card_url", "share_url",
            "created_at", "updated_at", "published_at", "duration", "expires_at", "is_expired",
        )
        read_only_fields = ("slug", "status", "paid_items", "views", "created_at", "updated_at", "published_at", "expires_at")

    def validate_content(self, value):
        if not isinstance(value, dict):
            raise serializers.ValidationError("Card content must be an object.")
        if len(json.dumps(value)) > MAX_CONTENT_BYTES:
            raise serializers.ValidationError("This card has too much text. Shorten it a little.")
        _check_urls(value)
        return value

    def validate_qr_style(self, value):
        if not isinstance(value, dict) or len(json.dumps(value)) > 2000:
            raise serializers.ValidationError("Invalid QR style.")
        return value

    def validate_music_youtube(self, value):
        value = (value or "").strip()
        if value and not YOUTUBE_RE.match(value):
            raise serializers.ValidationError("That doesn't look like a YouTube link.")
        return value

    def validate_music_volume(self, value):
        return min(max(value, 0), 100)

    def validate_music_icon(self, value):
        if value not in ("", "speaker", "cassette", "note"):
            raise serializers.ValidationError("Unknown music icon.")
        return value

    def validate_voice_delay_seconds(self, value):
        return min(max(value, 0), 30)

    def _own(self, asset, label):
        if asset and asset.owner_id != self.context["request"].user.id:
            raise serializers.ValidationError({label: "That file does not belong to you."})

    def validate(self, attrs):
        self._own(attrs.get("voice_note"), "voice_note")
        self._own(attrs.get("custom_music"), "custom_music")
        if self.instance and "template" in attrs and attrs["template"] != self.instance.template \
                and self.instance.is_paid(Card.ITEM_TEMPLATE):
            raise serializers.ValidationError({"template": "A published card can't switch templates. Start a new card."})
        if self.instance and self.instance.published_at and "duration" in attrs and attrs["duration"] != self.instance.duration:
            raise serializers.ValidationError({"duration": "A published card's time is extended with Renew, not changed."})
        return attrs

    def get_pending_charges(self, obj):
        return obj.pending_charges()

    def get_music_url(self, obj):
        return _music_url(obj, self.context.get("request"), public=False)

    def get_voice_url(self, obj):
        return absolute_url(self.context.get("request"), obj.voice_note.file) if obj.voice_note else None

    def get_custom_music_url(self, obj):
        return absolute_url(self.context.get("request"), obj.custom_music.file) if obj.custom_music else None

    def get_card_url(self, obj):
        return f"{_site_base(self.context.get('request'), 'FRONTEND_URL')}/c/{obj.slug}"

    def get_share_url(self, obj):
        return f"{_site_base(self.context.get('request'), 'BACKEND_PUBLIC_URL')}/s/{obj.slug}"


class PublicCardSerializer(SoundRulesMixin, serializers.ModelSerializer):
    """What a recipient sees. Unpaid add-ons are left out until the owner pays for them."""

    template = serializers.CharField(source="template.key")
    music_url = serializers.SerializerMethodField()
    voice_url = serializers.SerializerMethodField()

    class Meta:
        model = Card
        fields = ("slug", "template", "recipient_name", "content", "music_url", "voice_url",
                  "voice_delay_seconds", "music_mode", "music_youtube", "music_volume", "music_icon", "published_at")

    def get_music_url(self, obj):
        return _music_url(obj, self.context.get("request"), public=True)

    def get_voice_url(self, obj):
        if obj.voice_note and obj.is_paid(Card.ITEM_VOICE):
            return absolute_url(self.context.get("request"), obj.voice_note.file)
        return None


class CustomDesignRequestSerializer(serializers.ModelSerializer):
    class Meta:
        model = CustomDesignRequest
        fields = ("id", "occasion", "recipient_name", "brief", "needed_by", "budget", "contact", "status",
                  "quote_amount", "created_at")
        read_only_fields = ("status", "quote_amount", "created_at")

    def validate_contact(self, value):
        value = " ".join((value or "").split())
        if len(value) < 3:
            raise serializers.ValidationError("Enter a WhatsApp number, phone number or WhatsApp username we can reach you on.")
        return value


class DurationSerializer(serializers.ModelSerializer):
    """What the owner sees when choosing how long a card stays live."""
    label = serializers.CharField(read_only=True)
    tokens = serializers.IntegerField(source="token_cost", read_only=True)

    class Meta:
        model = CardDuration
        fields = ("id", "label", "days", "tokens")
