from django.apps import AppConfig


class AccountsConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "accounts"

    def ready(self):
        """Tell visitors apart for rate limiting without trusting what a visitor can fake.
        - BEHIND_CLOUDFLARE=true (the API address is proxied, orange cloud): Cloudflare sets CF-Connecting-IP itself, so use it.
        - otherwise (DNS only, the default): headers like X-Forwarded-For can be typed by anyone, but the host's own edge
          (Render) adds the visitor's real address as the LAST entry, so use that one; else the socket address."""
        from django.conf import settings
        from rest_framework.throttling import BaseThrottle

        def get_ident(self, request):
            meta = request.META
            if settings.BEHIND_CLOUDFLARE:
                cf = (meta.get("HTTP_CF_CONNECTING_IP") or "").strip()
                if cf:
                    return cf
            forwarded = [p.strip() for p in (meta.get("HTTP_X_FORWARDED_FOR") or "").split(",") if p.strip()]
            return forwarded[-1] if forwarded else meta.get("REMOTE_ADDR")

        BaseThrottle.get_ident = get_ident
