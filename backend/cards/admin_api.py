"""The staff-only API behind the in-app admin page. Everything here needs a signed-in staff account."""
from decimal import Decimal, InvalidOperation

from django.core.exceptions import ValidationError
from django.core.validators import validate_email
from django.db.models import Count, Q
from django.utils import timezone
from rest_framework import generics, permissions, serializers, status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView


from django.utils.text import slugify

from .models import CardDuration, CardTemplate, Category, CustomDesignRequest, MusicTrack, SiteSettings
from .serializers import YOUTUBE_RE
from .privacy_default import DEFAULT_PRIVACY
from .terms_default import DEFAULT_TERMS
from .views import sample_key
from .uploads import validate_upload

STAFF = [permissions.IsAdminUser]


class AdminTemplateSerializer(serializers.ModelSerializer):
    default_track_title = serializers.CharField(source="default_track.title", default=None, read_only=True)
    card_count = serializers.IntegerField(read_only=True)

    extra_categories = serializers.ListField(child=serializers.CharField(max_length=40), required=False, max_length=20)

    class Meta:
        model = CardTemplate
        fields = ("key", "name", "category", "extra_categories", "price_kes", "price_usd", "is_active", "is_new", "sort_order",
                  "audio_enabled", "default_track", "default_track_title", "default_music_youtube", "default_music_icon", "card_count")
        read_only_fields = ("key", "name")

    def validate_default_music_youtube(self, value):
        value = (value or "").strip()
        if value and not YOUTUBE_RE.match(value):
            raise serializers.ValidationError("That doesn't look like a YouTube link.")
        return value

    def validate_category(self, value):
        value = (value or "").strip()
        if value and not Category.objects.filter(slug=value).exists():
            raise serializers.ValidationError("That category doesn't exist. Add it in the Categories tab first.")
        return value

    def validate_extra_categories(self, value):
        slugs = []
        for slug in value:
            slug = (slug or "").strip()
            if slug and slug not in slugs:
                slugs.append(slug)
        known = set(Category.objects.filter(slug__in=slugs).values_list("slug", flat=True))
        missing = [s for s in slugs if s not in known]
        if missing:
            raise serializers.ValidationError("That category doesn't exist. Add it in the Categories tab first.")
        return slugs


class TemplateSyncItem(serializers.Serializer):
    """One card pack's catalogue details, sent by the admin page. Unknown extras are ignored."""
    key = serializers.SlugField(max_length=50)
    name = serializers.CharField(max_length=60)
    tagline = serializers.CharField(max_length=140)
    description = serializers.CharField(allow_blank=True, required=False, default="")
    category = serializers.CharField(max_length=40, allow_blank=True, required=False, default="")
    token_cost = serializers.IntegerField(min_value=0, max_value=100, required=False, default=0)   # old packs; only used to pick a starting price
    price = serializers.IntegerField(min_value=0, max_value=1000000, required=False)
    accent = serializers.RegexField(r"^#[0-9a-fA-F]{6}$")
    paper = serializers.RegexField(r"^#[0-9a-fA-F]{6}$")
    sort_order = serializers.IntegerField(min_value=0, max_value=10000, default=50)
    is_new = serializers.BooleanField(default=False)
    supports_photos = serializers.BooleanField(default=False)


class AdminTrackSerializer(serializers.ModelSerializer):
    url = serializers.SerializerMethodField()

    class Meta:
        model = MusicTrack
        fields = ("id", "title", "artist", "mood", "is_active", "sort_order", "license_note", "url")

    def get_url(self, obj):
        request = self.context.get("request")
        return request.build_absolute_uri(obj.file.url) if request and obj.file else None


class AdminTemplateList(generics.ListAPIView):
    permission_classes = STAFF
    serializer_class = AdminTemplateSerializer
    pagination_class = None
    queryset = CardTemplate.objects.select_related("default_track").annotate(card_count=Count("cards"))


class AdminTemplateDetail(generics.UpdateAPIView):
    permission_classes = STAFF
    serializer_class = AdminTemplateSerializer
    lookup_field = "key"
    http_method_names = ["patch"]
    queryset = CardTemplate.objects.select_related("default_track").annotate(card_count=Count("cards"))

    def perform_update(self, serializer):
        serializer.save()


class AdminTrackList(generics.ListCreateAPIView):
    permission_classes = STAFF
    serializer_class = AdminTrackSerializer
    pagination_class = None
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    queryset = MusicTrack.objects.all()

    def create(self, request, *args, **kwargs):
        upload = request.FILES.get("file")
        if not upload:
            return Response({"file": "Choose an audio file."}, status=status.HTTP_400_BAD_REQUEST)
        validate_upload("music", upload)
        return super().create(request, *args, **kwargs)

    def perform_create(self, serializer):
        serializer.save(file=self.request.FILES["file"])


class AdminTrackDetail(generics.RetrieveUpdateAPIView):
    permission_classes = STAFF
    serializer_class = AdminTrackSerializer
    http_method_names = ["get", "patch"]
    queryset = MusicTrack.objects.all()


class AdminSiteView(APIView):
    """Site-wide details the admin sets: for now the support email shown in the footer."""
    permission_classes = STAFF

    def _data(self, s):
        return {"support_email": s.support_email, "sample_card_key": sample_key(s), "usd_kes_rate": str(s.usd_kes_rate),
                "card_fee_percent": str(s.card_fee_percent), "card_lifetime_days": s.card_lifetime_days, "free_cards_per_account": s.free_cards_per_account,
                "sample_options": list(CardTemplate.objects.filter(is_active=True).order_by("sort_order", "name").values("key", "name"))}

    def get(self, request):
        return Response(self._data(SiteSettings.get()))

    def patch(self, request):
        s = SiteSettings.get()
        if "usd_kes_rate" in request.data:
            try:
                rate = Decimal(str(request.data["usd_kes_rate"]).strip()).quantize(Decimal("0.01"))
            except (InvalidOperation, ValueError):
                rate = Decimal(0)
            if not Decimal("1") <= rate <= Decimal("100000"):
                return Response({"usd_kes_rate": "Enter how many KES make one US dollar, for example 129."},
                                status=status.HTTP_400_BAD_REQUEST)
            s.usd_kes_rate = rate
        if "card_fee_percent" in request.data:
            try:
                pct = Decimal(str(request.data["card_fee_percent"]).strip() or "0").quantize(Decimal("0.01"))
            except (InvalidOperation, ValueError):
                pct = Decimal(-1)
            if not Decimal("0") <= pct <= Decimal("30"):
                return Response({"card_fee_percent": "Enter a percent from 0 to 30, for example 4."}, status=status.HTTP_400_BAD_REQUEST)
            s.card_fee_percent = pct
        for field, top in (("card_lifetime_days", 3650), ("free_cards_per_account", 100)):
            if field in request.data:
                try:
                    value = int(request.data[field])
                except (TypeError, ValueError):
                    return Response({field: "Enter a whole number."}, status=status.HTTP_400_BAD_REQUEST)
                if not 0 <= value <= top:
                    return Response({field: f"Enter a number from 0 to {top}."}, status=status.HTTP_400_BAD_REQUEST)
                setattr(s, field, value)
        if "sample_card_key" in request.data:
            key = str(request.data["sample_card_key"] or "").strip()
            if key and not CardTemplate.objects.filter(key=key, is_active=True).exists():
                return Response({"sample_card_key": "Pick one of the live designs."}, status=status.HTTP_400_BAD_REQUEST)
            s.sample_card_key = key
        if "support_email" in request.data:
            value = str(request.data["support_email"] or "").strip().lower()
            if value:
                try:
                    validate_email(value)
                except ValidationError:
                    return Response({"support_email": "Enter a valid email address, or leave it empty to show none."},
                                    status=status.HTTP_400_BAD_REQUEST)
            s.support_email = value
        s.save()
        return Response(self._data(s))


class _AdminLegalPageView(APIView):
    """Edit a legal page (Terms, Privacy). Saving empty text goes back to the starter text."""
    permission_classes = STAFF
    field = ""
    default = ""

    def _data(self, s):
        text = getattr(s, f"{self.field}_text")
        return {"text": text or self.default, "is_starter": not text, "updated_at": getattr(s, f"{self.field}_updated_at")}

    def get(self, request):
        return Response(self._data(SiteSettings.get()))

    def put(self, request):
        s = SiteSettings.get()
        text = str(request.data.get("text") or "").replace("\r\n", "\n").strip()
        if len(text) > 60000:
            return Response({"text": "That is too long. Keep it under 60,000 characters."}, status=status.HTTP_400_BAD_REQUEST)
        saved = "" if text == self.default.strip() else text
        setattr(s, f"{self.field}_text", saved)
        setattr(s, f"{self.field}_updated_at", timezone.now() if saved else None)
        s.save()
        return Response(self._data(s))


class AdminTermsView(_AdminLegalPageView):
    field, default = "terms", DEFAULT_TERMS


class AdminPrivacyView(_AdminLegalPageView):
    field, default = "privacy", DEFAULT_PRIVACY


class AdminTemplateSync(APIView):
    """Adds cards that exist in the website code but not in the catalogue yet.
    It only ever creates: names, prices and visibility you edited are never overwritten."""
    permission_classes = STAFF

    def post(self, request):
        items = request.data.get("templates")
        if not isinstance(items, list) or len(items) > 200:
            return Response({"detail": "Send a list of cards."}, status=status.HTTP_400_BAD_REQUEST)
        created, existing, problems = [], [], {}
        for raw in items:
            ser = TemplateSyncItem(data=raw if isinstance(raw, dict) else {})
            key = raw.get("key", "?") if isinstance(raw, dict) else "?"
            if not ser.is_valid():
                problems[str(key)] = {k: str(v[0]) for k, v in ser.errors.items()}
                continue
            data = dict(ser.validated_data)
            key = data.pop("key")
            tokens = data.pop("token_cost", 0)
            price = data.pop("price", None)
            data["price_kes"] = price if price is not None else (tokens * 50 or 150)   # a starting price; you set the real one in the Cards tab
            if not Category.objects.filter(slug=data.get("category", "")).exists():
                data["category"] = ""      # the admin hasn't made that category: the card waits under All until they pick one
            _, made = CardTemplate.objects.get_or_create(key=key, defaults=data)
            (created if made else existing).append(key)
        return Response({"created": created, "existing": existing, "problems": problems})


class AdminDesignRequestSerializer(serializers.ModelSerializer):
    owner_email = serializers.CharField(source="owner.email", read_only=True)
    owner_name = serializers.CharField(source="owner.display_name", read_only=True)

    class Meta:
        model = CustomDesignRequest
        fields = ("id", "owner_email", "owner_name", "occasion", "recipient_name", "brief", "needed_by", "budget",
                  "contact", "status", "quote_amount", "admin_notes", "created_at")
        read_only_fields = ("owner_email", "owner_name", "occasion", "recipient_name", "brief", "needed_by", "budget", "contact", "created_at")


class AdminDesignRequestList(generics.ListAPIView):
    """Every custom design request, newest first."""
    permission_classes = STAFF
    serializer_class = AdminDesignRequestSerializer
    pagination_class = None
    queryset = CustomDesignRequest.objects.select_related("owner")


class AdminDesignRequestDetail(generics.UpdateAPIView):
    """The admin sets the status, the quote and private notes. The customer's own words stay as they wrote them."""
    permission_classes = STAFF
    serializer_class = AdminDesignRequestSerializer
    http_method_names = ["patch"]
    queryset = CustomDesignRequest.objects.select_related("owner")


class AdminCategorySerializer(serializers.ModelSerializer):
    card_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = Category
        fields = ("id", "name", "slug", "sort_order", "is_active", "card_count")
        read_only_fields = ("slug", "sort_order")

    def validate_name(self, value):
        value = " ".join((value or "").split())
        if not value:
            raise serializers.ValidationError("Give the category a name.")
        clash = Category.objects.filter(name__iexact=value)
        if self.instance:
            clash = clash.exclude(pk=self.instance.pk)
        if clash.exists():
            raise serializers.ValidationError("You already have a category with that name.")
        return value


def _counted(qs=None):
    """Each category with how many designs sit in it (designs point at the slug, so this is counted by hand)."""
    rows = list(qs if qs is not None else Category.objects.all())
    counts = {}
    for t in CardTemplate.objects.all():
        for slug in t.category_slugs:
            counts[slug] = counts.get(slug, 0) + 1
    for c in rows:
        c.card_count = counts.get(c.slug, 0)
    return rows


class AdminCategoryList(APIView):
    """The groups on the Designs page: list them, add one."""
    permission_classes = STAFF

    def get(self, request):
        return Response(AdminCategorySerializer(_counted(), many=True).data)

    def post(self, request):
        ser = AdminCategorySerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        base = slugify(ser.validated_data["name"])[:36] or "category"
        slug, n = base, 2
        while Category.objects.filter(slug=slug).exists():
            slug, n = f"{base}-{n}", n + 1
        last = Category.objects.order_by("-sort_order").first()
        cat = ser.save(slug=slug, sort_order=(last.sort_order if last else 0) + 10)
        return Response(AdminCategorySerializer(_counted([cat])[0]).data, status=status.HTTP_201_CREATED)


class AdminCategoryDetail(APIView):
    """Rename or hide a category, or delete it (its designs then show only under All until given another)."""
    permission_classes = STAFF

    def patch(self, request, pk):
        cat = generics.get_object_or_404(Category, pk=pk)
        ser = AdminCategorySerializer(cat, data=request.data, partial=True)
        ser.is_valid(raise_exception=True)
        ser.save()
        return Response(AdminCategorySerializer(_counted([cat])[0]).data)

    def delete(self, request, pk):
        cat = generics.get_object_or_404(Category, pk=pk)
        moved = 0
        for t in CardTemplate.objects.all():
            if cat.slug not in t.category_slugs:
                continue
            rest = [x for x in t.category_slugs if x != cat.slug]
            t.category = rest[0] if rest else ""
            t.extra_categories = rest[1:]
            t.save(update_fields=["category", "extra_categories"])
            if not rest:
                moved += 1
        cat.delete()
        return Response({"detail": "Deleted.", "uncategorised": moved})


class AdminCategoryOrder(APIView):
    """Send the ids in the order you want them to appear."""
    permission_classes = STAFF

    def post(self, request):
        ids = request.data.get("ids")
        if not isinstance(ids, list) or not all(isinstance(i, int) for i in ids):
            return Response({"detail": "Send a list of category ids."}, status=status.HTTP_400_BAD_REQUEST)
        known = {c.pk: c for c in Category.objects.filter(pk__in=ids)}
        rest = [c for c in Category.objects.exclude(pk__in=ids)]
        for n, c in enumerate([known[i] for i in ids if i in known] + rest):
            Category.objects.filter(pk=c.pk).update(sort_order=(n + 1) * 10)
        return Response(AdminCategorySerializer(_counted(), many=True).data)


class AdminDurationSerializer(serializers.ModelSerializer):
    label = serializers.CharField(read_only=True)
    card_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = CardDuration
        fields = ("id", "days", "label", "price_kes", "is_default", "is_active", "card_count")

    def validate_days(self, v):
        if not 1 <= v <= 3650:
            raise serializers.ValidationError("Use between 1 day and 10 years (3650 days).")
        return v


def _durations():
    return CardDuration.objects.annotate(card_count=Count("cards"))


def _one_default(chosen):
    """Only one length is pre-selected."""
    if chosen.is_default:
        CardDuration.objects.exclude(pk=chosen.pk).update(is_default=False)


class AdminDurationList(APIView):
    """How long a card can stay open, and what each length adds to the price."""
    permission_classes = STAFF

    def get(self, request):
        return Response(AdminDurationSerializer(_durations(), many=True).data)

    def post(self, request):
        ser = AdminDurationSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        if CardDuration.objects.filter(days=ser.validated_data["days"]).exists():
            return Response({"detail": "That length already exists."}, status=status.HTTP_400_BAD_REQUEST)
        d = ser.save()
        if not CardDuration.objects.exclude(pk=d.pk).filter(is_default=True).exists():
            d.is_default = True
            d.save(update_fields=["is_default"])
        _one_default(d)
        return Response(AdminDurationSerializer(_durations().get(pk=d.pk)).data, status=status.HTTP_201_CREATED)


class AdminDurationDetail(APIView):
    permission_classes = STAFF

    def patch(self, request, pk):
        d = generics.get_object_or_404(CardDuration, pk=pk)
        ser = AdminDurationSerializer(d, data=request.data, partial=True)
        ser.is_valid(raise_exception=True)
        if "days" in ser.validated_data and CardDuration.objects.exclude(pk=pk).filter(days=ser.validated_data["days"]).exists():
            return Response({"detail": "That length already exists."}, status=status.HTTP_400_BAD_REQUEST)
        d = ser.save()
        _one_default(d)
        return Response(AdminDurationSerializer(_durations().get(pk=d.pk)).data)

    def delete(self, request, pk):
        d = generics.get_object_or_404(CardDuration, pk=pk)
        d.delete()          # cards keep the date they were given
        return Response(status=status.HTTP_204_NO_CONTENT)
