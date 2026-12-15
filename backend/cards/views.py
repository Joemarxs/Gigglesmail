from datetime import timedelta

from django.conf import settings
from django.db import transaction
from django.db.models import Count, F
from django.shortcuts import get_object_or_404, render
from django.utils import timezone
from rest_framework import generics, mixins, permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from wallet.services import InsufficientTokens, get_wallet, spend

from .notify import notify_admin_of_design_request
from .models import Card, CardDuration, CardTemplate, Category, CustomDesignRequest, FavoriteTemplate, MediaAsset, MusicTrack, SiteSettings
from .serializers import (CardSerializer, CardTemplateSerializer, CustomDesignRequestSerializer, DurationSerializer,
                          MediaAssetSerializer, MusicTrackSerializer, PublicCardSerializer)
from .privacy_default import DEFAULT_PRIVACY
from .terms_default import DEFAULT_TERMS
from .uploads import validate_upload


class TemplateListView(generics.ListAPIView):
    permission_classes = [permissions.AllowAny]
    serializer_class = CardTemplateSerializer
    queryset = CardTemplate.objects.filter(is_active=True)
    pagination_class = None


class CategoryListView(APIView):
    """The buttons on the Designs page: the admin's categories, in their order, that have at least one shown design."""
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        counts = {}
        for t in CardTemplate.objects.filter(is_active=True):
            for slug in t.category_slugs:
                counts[slug] = counts.get(slug, 0) + 1
        return Response([{"slug": c.slug, "name": c.name, "count": counts[c.slug]}
                         for c in Category.objects.filter(is_active=True) if counts.get(c.slug)])


class FavoriteListView(APIView):
    """GET: the keys of the designs this person has hearted."""

    def get(self, request):
        keys = FavoriteTemplate.objects.filter(user=request.user, template__is_active=True).values_list("template__key", flat=True)
        return Response(list(keys))


class FavoriteDetailView(APIView):
    """PUT hearts a design, DELETE un-hearts it. Both can be repeated safely."""

    def put(self, request, key):
        template = get_object_or_404(CardTemplate, key=key, is_active=True)
        FavoriteTemplate.objects.get_or_create(user=request.user, template=template)
        return Response({"key": key, "favorite": True})

    def delete(self, request, key):
        FavoriteTemplate.objects.filter(user=request.user, template__key=key).delete()
        return Response({"key": key, "favorite": False})


class MusicTrackListView(generics.ListAPIView):
    permission_classes = [permissions.AllowAny]
    serializer_class = MusicTrackSerializer
    queryset = MusicTrack.objects.filter(is_active=True)
    pagination_class = None


class MediaUploadView(APIView):
    parser_classes = [MultiPartParser, FormParser]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "uploads"

    def post(self, request):
        upload = request.FILES.get("file")
        kind = request.data.get("kind")
        if not upload:
            return Response({"file": "Choose a file to upload."}, status=status.HTTP_400_BAD_REQUEST)
        content_type = validate_upload(kind, upload)
        asset = MediaAsset.objects.create(
            owner=request.user, kind=kind, file=upload, original_name=upload.name[:200],
            content_type=content_type, size=upload.size,
        )
        return Response(MediaAssetSerializer(asset, context={"request": request}).data, status=status.HTTP_201_CREATED)


class CardViewSet(viewsets.ModelViewSet):
    serializer_class = CardSerializer
    lookup_field = "slug"
    pagination_class = None

    def get_queryset(self):
        return Card.objects.filter(owner=self.request.user).select_related(
            "template", "music_track", "voice_note", "custom_music")

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)

    @action(detail=True, methods=["post"])
    def publish(self, request, slug=None):
        with transaction.atomic():
            card = get_object_or_404(Card.objects.select_for_update(), owner=request.user, slug=slug)
            charges = card.pending_charges()
            total = sum(item["tokens"] for item in charges)
            if total > 0:
                labels = ", ".join(item["label"] for item in charges)
                try:
                    spend(request.user, total, f"“{card.title}”: {labels}", card=card)
                except InsufficientTokens as exc:
                    return Response(
                        {"detail": f"You need {exc.needed} tokens to publish this card and have {exc.balance}.",
                         "needed": exc.needed, "balance": exc.balance, "charges": charges},
                        status=status.HTTP_402_PAYMENT_REQUIRED,
                    )
            card.paid_items = sorted(set(card.paid_items or []) | {item["code"] for item in charges})
            card.status = Card.Status.PUBLISHED
            if not card.published_at:
                card.published_at = timezone.now()
                length = card.chosen_duration()
                if length:                      # the clock starts the first time it goes live
                    card.duration = length
                    card.expires_at = card.published_at + timedelta(days=length.days)
            card.save(update_fields=["paid_items", "status", "published_at", "updated_at", "duration", "expires_at"])
        data = self.get_serializer(card).data
        data["balance"] = get_wallet(request.user).balance
        data["charged"] = total
        return Response(data)

    @action(detail=True, methods=["post"])
    def extend(self, request, slug=None):
        """Pay to keep a live card open for longer. The time is added to what is left (or starts now if it has run out)."""
        length = CardDuration.objects.filter(pk=request.data.get("duration"), is_active=True).first()
        if not length:
            return Response({"detail": "Choose how much time to add."}, status=status.HTTP_400_BAD_REQUEST)
        with transaction.atomic():
            card = get_object_or_404(Card.objects.select_for_update(), owner=request.user, slug=slug)
            if not card.published_at or not card.expires_at:
                return Response({"detail": "This card does not run out, so there is nothing to renew."},
                                status=status.HTTP_400_BAD_REQUEST)
            if length.token_cost > 0:
                try:
                    spend(request.user, length.token_cost, f"“{card.title}”: {length.label} more", card=card)
                except InsufficientTokens as exc:
                    return Response({"detail": f"You need {exc.needed} tokens and have {exc.balance}.",
                                     "needed": exc.needed, "balance": exc.balance},
                                    status=status.HTTP_402_PAYMENT_REQUIRED)
            now = timezone.now()
            card.expires_at = max(card.expires_at, now) + timedelta(days=length.days)
            card.duration = length
            card.save(update_fields=["expires_at", "duration", "updated_at"])
        data = self.get_serializer(card).data
        data["balance"] = get_wallet(request.user).balance
        return Response(data)

    @action(detail=True, methods=["post"])
    def unpublish(self, request, slug=None):
        card = self.get_object()
        card.status = Card.Status.DRAFT
        card.save(update_fields=["status", "updated_at"])
        return Response(self.get_serializer(card).data)

    @action(detail=True, methods=["post"])
    def duplicate(self, request, slug=None):
        card = self.get_object()
        copy = Card.objects.create(
            owner=request.user, template=card.template, title=f"{card.title} (copy)"[:100], duration=card.duration,
            recipient_name=card.recipient_name, content=card.content, music_track=card.music_track,
            voice_delay_seconds=card.voice_delay_seconds, qr_style=card.qr_style,
            music_mode="auto" if card.music_mode == "upload" else card.music_mode,
            music_youtube=card.music_youtube, music_volume=card.music_volume, music_icon=card.music_icon,
        )
        return Response(self.get_serializer(copy).data, status=status.HTTP_201_CREATED)


DEFAULT_SAMPLE = "velvet-rose"


def sample_key(s):
    """The design the landing page's sample button opens: the admin's choice if it is still live, else a safe default."""
    if s.sample_card_key and CardTemplate.objects.filter(key=s.sample_card_key, is_active=True).exists():
        return s.sample_card_key
    return DEFAULT_SAMPLE


class DurationListView(generics.ListAPIView):
    """The lengths of time a card can stay live, with their token prices."""
    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    serializer_class = DurationSerializer
    queryset = CardDuration.objects.filter(is_active=True)
    pagination_class = None


class SiteInfoView(APIView):
    """What every visitor may know about the site (the support email set in the admin)."""
    permission_classes = [permissions.AllowAny]
    authentication_classes = []

    def get(self, request):
        s = SiteSettings.get()
        return Response({"support_email": s.support_email, "sample_card_key": sample_key(s),
                         "google_client_id": settings.GOOGLE_CLIENT_ID})


class _LegalPageView(APIView):
    """The text of a legal page (Terms, Privacy) for everyone."""
    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    field = ""
    default = ""

    def get(self, request):
        s = SiteSettings.get()
        text = (getattr(s, f"{self.field}_text") or self.default).replace("{{support_email}}", s.support_email or "the contact details on our site")
        return Response({"text": text, "updated_at": getattr(s, f"{self.field}_updated_at")})


class TermsView(_LegalPageView):
    field, default = "terms", DEFAULT_TERMS


class PrivacyView(_LegalPageView):
    field, default = "privacy", DEFAULT_PRIVACY


class PublicCardView(APIView):
    permission_classes = [permissions.AllowAny]
    authentication_classes = []

    def get(self, request, slug):
        card = get_object_or_404(
            Card.objects.select_related("template", "music_track", "voice_note", "custom_music"),
            slug=slug, status=Card.Status.PUBLISHED,
        )
        if card.is_expired:
            return Response({"detail": "This card has expired.", "expired": True}, status=status.HTTP_410_GONE)
        if request.query_params.get("count", "1") != "0":
            Card.objects.filter(pk=card.pk).update(views=F("views") + 1)
        return Response(PublicCardSerializer(card, context={"request": request}).data)


class DesignRequestViewSet(mixins.CreateModelMixin, mixins.ListModelMixin, viewsets.GenericViewSet):
    serializer_class = CustomDesignRequestSerializer
    pagination_class = None

    def get_queryset(self):
        return CustomDesignRequest.objects.filter(owner=self.request.user)

    def perform_create(self, serializer):
        req = serializer.save(owner=self.request.user)
        notify_admin_of_design_request(req)


def share_preview(request, slug):
    """WhatsApp/Facebook crawlers can't run React, so the share link serves real OG tags and then
    forwards people to the card in the React app."""
    card = Card.objects.select_related("template").filter(slug=slug, status=Card.Status.PUBLISHED).first()
    if card and card.is_expired:
        card = None
    target = f"{settings.FRONTEND_URL}/c/{slug}"
    if not card:
        return render(request, "share_preview.html", {
            "title": "Giggles Mail", "description": "This card isn't available.", "target": settings.FRONTEND_URL,
            "image": request.build_absolute_uri(f"{settings.STATIC_URL}og/default.png"), "url": target,
        }, status=404)
    who = card.recipient_name.strip()
    title = f"A card for {who}" if who else "You've got a card"
    return render(request, "share_preview.html", {
        "title": title,
        "description": "Tap to open your envelope. Sound on.",
        "image": request.build_absolute_uri(f"{settings.STATIC_URL}og/{card.template.key}.png"),
        "url": target,
        "target": target,
    })
