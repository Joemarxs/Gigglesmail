"""Putting a card live: the price, the free card, and how long it stays open."""
from datetime import timedelta
from decimal import ROUND_HALF_UP, Decimal

from django.utils import timezone

from wallet import region

from .models import Card, CardDuration, SiteSettings


def free_card_available(user) -> bool:
    limit = SiteSettings.get().free_cards_per_account
    return limit > 0 and Card.objects.filter(owner=user, was_free=True).count() < limit


def active_durations():
    return list(CardDuration.objects.filter(is_active=True))


def pick_duration(card, wanted_id=None):
    """The duration to use: the one asked for, else the one chosen before, else the admin's default, else the first.
    None when the admin has set none (the site-wide lifetime applies)."""
    options = active_durations()
    if not options:
        return None
    by_id = {d.id: d for d in options}
    if wanted_id in by_id:
        return by_id[wanted_id]
    if card.duration_id in by_id:
        return by_id[card.duration_id]
    return next((d for d in options if d.is_default), options[0])


def lifetime_days(duration) -> int:
    return duration.days if duration else SiteSettings.get().card_lifetime_days


def quote(card, request, duration):
    """What this card costs to send now with this duration: (free_applies, kes_total, shown_total, shown_currency)."""
    renewal = card.is_paid() and card.is_expired
    price = card.template.price_kes
    free = not renewal and free_card_available(card.owner)
    design = 0 if free else price
    extra = duration.price_kes if duration else 0
    total = design + extra
    cur = region.shown_currency(request)
    if cur == "USD":
        rate = Decimal(SiteSettings.get().usd_kes_rate)
        usd = Decimal(0) if free else region.usd_price(card.template)
        usd += (Decimal(extra) / rate).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        return free, total, usd, "USD"
    return free, total, Decimal(total), "KES"


def checkout_info(card, request, duration_id=None) -> dict:
    """What the editor needs at the Send step: whether payment is due, the options, and the total for the chosen one."""
    if not card.needs_payment:
        return {"required": False, "renewal": False, "free": False, "price": 0, "currency": "KES",
                "display_price": 0.0, "display_currency": "KES", "options": [], "duration": card.duration_id}
    chosen = pick_duration(card, duration_id)
    free, total, shown, shown_cur = quote(card, request, chosen)
    options = []
    for d in active_durations():
        _, t, sh, _c = quote(card, request, d)
        extra_shown = (Decimal(d.price_kes) / Decimal(SiteSettings.get().usd_kes_rate)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP) if _c == "USD" else d.price_kes
        options.append({"id": d.id, "label": d.label, "days": d.days, "extra": d.price_kes, "price": t, "display_price": float(sh),
                        "display_extra": float(extra_shown)})
    return {"required": total > 0, "renewal": card.is_paid() and card.is_expired, "free": free, "price": total, "currency": "KES",
            "display_price": float(shown), "display_currency": shown_cur, "lifetime_days": lifetime_days(chosen),
            "options": options, "duration": chosen.id if chosen else None}


def activate_card(card, *, free=False, duration=None):
    """Mark the card paid (or free) and put it live. The clock starts now, and starts again when an expired card is renewed.
    The caller holds a lock on the card."""
    now = timezone.now()
    days = lifetime_days(duration)
    renewing = card.is_paid() and card.is_expired
    first = not card.is_paid()
    card.paid_items = sorted(set(card.paid_items or []) | {Card.ITEM_TEMPLATE})
    card.status = Card.Status.PUBLISHED
    if not card.published_at:
        card.published_at = now
    if first or renewing:
        card.expires_at = now + timedelta(days=days) if days else None
        card.duration = duration
    if free and first:
        card.was_free = True
    card.save(update_fields=["paid_items", "status", "published_at", "expires_at", "was_free", "duration", "updated_at"])
    return card
