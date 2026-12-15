import secrets
import string

from django.conf import settings
from django.db import models
from django.utils import timezone

SLUG_ALPHABET = string.ascii_lowercase + string.digits


def make_slug(length=8):
    return "".join(secrets.choice(SLUG_ALPHABET) for _ in range(length))


class Category(models.Model):
    """A group on the Designs page ("Birthday", "Wedding"...). The admin adds, renames, orders and hides them.
    The slug is fixed when the category is made, because designs point at it."""

    name = models.CharField(max_length=40)
    slug = models.SlugField(max_length=40, unique=True)
    sort_order = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True, help_text="Off: no button on the Designs page (its cards still show under All)")

    class Meta:
        ordering = ("sort_order", "name")
        verbose_name_plural = "categories"

    def __str__(self):
        return self.name


class CardTemplate(models.Model):
    """Catalogue entry. The visual itself lives in the React template registry under the same `key`."""

    key = models.SlugField(unique=True, help_text="Must match the template key in the frontend registry")
    name = models.CharField(max_length=60)
    tagline = models.CharField(max_length=140)
    description = models.TextField(blank=True)
    category = models.CharField(max_length=40, blank=True, db_index=True,
                                help_text="The slug of a Category (set in Admin → Categories). Empty means it only shows under All.")
    extra_categories = models.JSONField(default=list, blank=True,
                                        help_text="More category slugs this design also appears under (its main one is 'category').")
    token_cost = models.PositiveIntegerField(default=2)
    accent = models.CharField(max_length=7, default="#C9A96E", help_text="Hex colour used on the stamp tile")
    paper = models.CharField(max_length=7, default="#FFF8F0", help_text="Hex background used on the stamp tile")
    supports_photos = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)
    is_new = models.BooleanField(default=False)
    sort_order = models.PositiveIntegerField(default=0)
    audio_enabled = models.BooleanField(default=True, help_text="Off: this design never plays sound and its editor hides the sound options")
    default_track = models.ForeignKey("MusicTrack", null=True, blank=True, on_delete=models.SET_NULL, related_name="+",
                                      help_text="Plays when the card has no music of its own")
    default_music_youtube = models.CharField(max_length=200, blank=True,
                                             help_text="A YouTube link that plays when the card has no music of its own. Used instead of the default song.")
    default_music_icon = models.CharField(max_length=12, default="speaker", choices=[
        ("speaker", "Speaker"), ("cassette", "Cassette"), ("note", "Music note")])

    class Meta:
        ordering = ("sort_order", "name")

    @property
    def category_slugs(self):
        """Every category this design shows under: the main one first, then any extras (no repeats)."""
        out = []
        for slug in [self.category, *(self.extra_categories or [])]:
            if slug and slug not in out:
                out.append(slug)
        return out

    def __str__(self):
        return self.name


class MusicTrack(models.Model):
    class Mood(models.TextChoices):
        ROMANTIC = "romantic", "Romantic"
        BIRTHDAY = "birthday", "Birthday"
        UPBEAT = "upbeat", "Upbeat"
        CALM = "calm", "Calm"
        PLAYFUL = "playful", "Playful"
        GOSPEL = "gospel", "Gospel"
        WEDDING = "wedding", "Wedding"
        CHRISTMAS = "christmas", "Christmas"

    title = models.CharField(max_length=80)
    artist = models.CharField(max_length=80, blank=True)
    mood = models.CharField(max_length=20, choices=Mood.choices)
    file = models.FileField(upload_to="music/library/")
    license_note = models.CharField(max_length=200, blank=True,
                                    help_text="Where this track is licensed from. Only upload tracks you may redistribute.")
    token_cost = models.PositiveIntegerField(default=0, help_text="Tokens a card owner pays to use this track (0 = free)")
    is_active = models.BooleanField(default=True)
    sort_order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ("sort_order", "title")

    def __str__(self):
        return f"{self.title} ({self.mood})"


class MediaAsset(models.Model):
    class Kind(models.TextChoices):
        PHOTO = "photo", "Photo"
        VOICE = "voice", "Voice note"
        MUSIC = "music", "Custom music"

    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="media")
    kind = models.CharField(max_length=10, choices=Kind.choices)
    file = models.FileField(upload_to="uploads/%Y/%m/")
    original_name = models.CharField(max_length=200, blank=True)
    content_type = models.CharField(max_length=80, blank=True)
    size = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.kind}: {self.original_name}"


class CardDuration(models.Model):
    """How long a card stays open for its recipient, and what that costs in tokens. Admins set these."""

    days = models.PositiveIntegerField(unique=True, help_text="How many days the card stays live")
    token_cost = models.PositiveIntegerField(default=1, help_text="Tokens charged for this length of time")
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["days"]

    @property
    def label(self):
        d = self.days
        if d % 30 == 0:
            n = d // 30
            return f"{n} month{'s' if n != 1 else ''}"
        if d % 7 == 0:
            n = d // 7
            return f"{n} week{'s' if n != 1 else ''}"
        return f"{d} day{'s' if d != 1 else ''}"

    def __str__(self):
        return f"{self.label} for {self.token_cost} tokens"


class Card(models.Model):
    class Status(models.TextChoices):
        DRAFT = "draft", "Draft"
        PUBLISHED = "published", "Published"

    # Paid feature codes stored in `paid_items`
    ITEM_TEMPLATE = "template"
    ITEM_VOICE = "voice_note"
    ITEM_MUSIC = "custom_music"
    ITEM_DURATION = "duration"
    ITEM_TRACK_PREFIX = "track:"

    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="cards")
    slug = models.SlugField(unique=True, default=make_slug, editable=False)
    template = models.ForeignKey(CardTemplate, on_delete=models.PROTECT, related_name="cards")
    title = models.CharField(max_length=100, help_text="Private name shown in the dashboard")
    recipient_name = models.CharField(max_length=80, blank=True)
    content = models.JSONField(default=dict, blank=True)
    music_track = models.ForeignKey(MusicTrack, null=True, blank=True, on_delete=models.SET_NULL, related_name="cards")
    custom_music = models.ForeignKey(MediaAsset, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    voice_note = models.ForeignKey(MediaAsset, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    voice_delay_seconds = models.PositiveSmallIntegerField(default=2)
    class MusicMode(models.TextChoices):
        AUTO = "auto", "The design's own sound (or the chosen track)"
        NONE = "none", "No music"
        LIBRARY = "library", "A track from the library"
        UPLOAD = "upload", "Their own song"
        YOUTUBE = "youtube", "A YouTube link"

    music_mode = models.CharField(max_length=10, choices=MusicMode.choices, default=MusicMode.AUTO)
    music_youtube = models.CharField(max_length=200, blank=True)
    music_volume = models.PositiveSmallIntegerField(default=60)
    music_icon = models.CharField(max_length=12, blank=True, default="", help_text="Blank = the design's default icon")
    qr_style = models.JSONField(default=dict, blank=True)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.DRAFT)
    paid_items = models.JSONField(default=list, blank=True)
    views = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    published_at = models.DateTimeField(null=True, blank=True)
    duration = models.ForeignKey(CardDuration, null=True, blank=True, on_delete=models.SET_NULL, related_name="cards")
    expires_at = models.DateTimeField(null=True, blank=True, help_text="Empty = the card never expires (cards made before durations existed)")

    class Meta:
        ordering = ("-updated_at",)

    @property
    def is_expired(self):
        return bool(self.expires_at and self.expires_at <= timezone.now())

    def chosen_duration(self):
        """The length the owner picked, or the shortest live one. None when the admin offers no lengths."""
        if self.duration_id and self.duration.is_active:
            return self.duration
        return CardDuration.objects.filter(is_active=True).first()

    def __str__(self):
        return f"{self.title} ({self.slug})"

    def is_paid(self, item):
        return item in (self.paid_items or [])

    def pending_charges(self):
        """Items the owner still has to pay for before they show on the live card."""
        items = []
        if not self.is_paid(self.ITEM_TEMPLATE):
            items.append({"code": self.ITEM_TEMPLATE, "label": f"{self.template.name} template",
                          "tokens": self.template.token_cost})
        prices = SiteSettings.get()
        audio_on = self.template.audio_enabled
        if audio_on and self.voice_note_id and not self.is_paid(self.ITEM_VOICE):
            items.append({"code": self.ITEM_VOICE, "label": "Voice note", "tokens": prices.voice_note_cost})
        if audio_on and self.custom_music_id and self.music_mode in (self.MusicMode.AUTO, self.MusicMode.UPLOAD) \
                and not self.is_paid(self.ITEM_MUSIC):
            items.append({"code": self.ITEM_MUSIC, "label": "Your own music", "tokens": prices.custom_music_cost})
        track = self.music_track
        if audio_on and track and track.token_cost > 0 and self.music_mode in (self.MusicMode.AUTO, self.MusicMode.LIBRARY) \
                and not self.is_paid(f"{self.ITEM_TRACK_PREFIX}{track.id}"):
            items.append({"code": f"{self.ITEM_TRACK_PREFIX}{track.id}", "label": f"Song: {track.title}", "tokens": track.token_cost})
        d = self.chosen_duration() if self.published_at is None else None
        if d and d.token_cost > 0:
            items.append({"code": self.ITEM_DURATION, "label": f"Stays live for {d.label}", "tokens": d.token_cost})
        return [i for i in items if i["tokens"] > 0 or i["code"] == self.ITEM_TEMPLATE]


class CustomDesignRequest(models.Model):
    class Status(models.TextChoices):
        NEW = "new", "New"
        QUOTED = "quoted", "Quoted"
        IN_PROGRESS = "in_progress", "In progress"
        DELIVERED = "delivered", "Delivered"
        CANCELLED = "cancelled", "Cancelled"

    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="design_requests")
    occasion = models.CharField(max_length=80)
    recipient_name = models.CharField(max_length=80, blank=True)
    brief = models.TextField()
    needed_by = models.DateField(null=True, blank=True)
    budget = models.CharField(max_length=60, blank=True)
    contact = models.CharField(max_length=80, help_text="WhatsApp number, phone number or WhatsApp username the customer wants to be reached on.")
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.NEW)
    admin_notes = models.TextField(blank=True)
    quote_amount = models.PositiveIntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ("-created_at",)

    def __str__(self):
        return f"{self.occasion} for {self.owner}"


class FavoriteTemplate(models.Model):
    """A design a person has hearted, so they can find it again."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="favorite_templates")
    template = models.ForeignKey(CardTemplate, on_delete=models.CASCADE, related_name="favorited_by")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["user", "template"], name="unique_favorite_per_user")]
        ordering = ["-created_at"]


class SiteSettings(models.Model):
    """One row of prices the admin can change without a deploy."""

    voice_note_cost = models.PositiveIntegerField(default=1)
    custom_music_cost = models.PositiveIntegerField(default=1)
    terms_text = models.TextField(blank=True, help_text="The Terms and Conditions page. Empty means the starter text is shown.")
    terms_updated_at = models.DateTimeField(null=True, blank=True)
    privacy_text = models.TextField(blank=True, help_text="The Privacy Policy page. Empty means the starter text is shown.")
    privacy_updated_at = models.DateTimeField(null=True, blank=True)
    support_email = models.EmailField(blank=True, help_text="Shown in the footer and on payment help. Leave empty to show none.")
    usd_kes_rate = models.DecimalField(max_digits=8, decimal_places=2, default=129,
                                       help_text="How many KES make one US dollar. Used to show USD prices that have none set.")
    sample_card_key = models.SlugField(blank=True, help_text="Design opened by the landing page's 'Open a sample' button. Empty uses the default.")

    class Meta:
        verbose_name_plural = "Site settings"

    @classmethod
    def get(cls):
        obj, _ = cls.objects.get_or_create(pk=1, defaults={
            "voice_note_cost": settings.VOICE_NOTE_TOKEN_COST, "custom_music_cost": settings.CUSTOM_MUSIC_TOKEN_COST,
            "usd_kes_rate": settings.USD_KES_RATE})
        return obj
