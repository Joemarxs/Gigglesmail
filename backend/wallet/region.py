"""Works out where a request comes from, and which price to show.

Everyone is charged in KES (that is all the Paystack account takes). People outside Kenya are *shown* the
USD price instead, so they know roughly what their card will be billed.
"""
from decimal import ROUND_HALF_UP, Decimal

from django.conf import settings

# Headers set by the usual hosts / CDNs. Cloudflare's is the one to count on.
COUNTRY_HEADERS = ("HTTP_CF_IPCOUNTRY", "HTTP_CLOUDFRONT_VIEWER_COUNTRY", "HTTP_X_VERCEL_IP_COUNTRY",
                   "HTTP_X_APPENGINE_COUNTRY", "HTTP_X_COUNTRY_CODE", "HTTP_FLY_REGION_COUNTRY")
# Used only when the host sends no country: the browser's own time zone, from the app.
KENYA_ZONES = {"Africa/Nairobi"}


def country_of(request) -> str:
    """Two-letter country code, or '' when it cannot be told."""
    meta = request.META
    for key in COUNTRY_HEADERS:
        value = (meta.get(key) or "").strip().upper()
        if len(value) == 2 and value not in ("XX", "T1"):
            return value
    zone = (meta.get("HTTP_X_TIMEZONE") or "").strip()
    if zone in KENYA_ZONES:
        return "KE"
    if zone:
        return "ZZ"          # somewhere else; exact country unknown
    return ""


def shown_currency(request) -> str:
    return "KES" if country_of(request) == "KE" else "USD"


def usd_price(product) -> Decimal:
    """The admin's USD price, or the KES price converted at USD_KES_RATE."""
    if product.price_usd is not None:
        return Decimal(product.price_usd)
    from cards.models import SiteSettings  # local import: cards imports wallet
    raw = Decimal(product.price) / Decimal(SiteSettings.get().usd_kes_rate)
    return raw.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def shown_price(product, request):
    """(amount, currency) to put on the page. The charge itself never changes."""
    if shown_currency(request) == "USD" and product.currency == "KES":
        return usd_price(product), "USD"
    return Decimal(product.price), product.currency


def payment_channels(request) -> list[str]:
    """Which ways to pay Paystack offers this visitor: mobile money (M-Pesa) and card in Kenya, card only elsewhere."""
    return ["mobile_money", "card"] if country_of(request) == "KE" else ["card"]
