"""The look shared by every email we send: the Giggles mail logo on a cream header, a white card, a quiet footer.
Built from tables and inline styles because email apps ignore most modern CSS."""
from html import escape

from django.conf import settings

NAVY, RED, CREAM = "#1B2A4E", "#E04A3F", "#FFF6E6"


def logo_url() -> str:
    """Emails need a full web address for images, so the logo is served from the site itself (frontend/public/brand)."""
    return f"{settings.FRONTEND_URL}/brand/email-logo.png"


def button(label: str, url: str) -> str:
    return (f'<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0"><tr>'
            f'<td style="background:{RED};border-radius:999px"><a href="{escape(url)}" '
            f'style="display:inline-block;padding:13px 26px;color:#ffffff;font-weight:bold;font-size:15px;text-decoration:none">{escape(label)}</a></td></tr></table>')


def wrap(inner_html: str, footer_html: str = "", preview: str = "") -> str:
    """inner_html is the message itself (already safe HTML). footer_html is small print under the card."""
    site = settings.FRONTEND_URL
    hidden = (f'<div style="display:none;max-height:0;overflow:hidden;opacity:0">{escape(preview)}</div>' if preview else "")
    return f"""<!doctype html><html><body style="margin:0;padding:0;background:{CREAM}">{hidden}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:{CREAM}"><tr><td align="center" style="padding:28px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px">
<tr><td align="center" style="padding:0 0 18px"><a href="{escape(site)}" style="text-decoration:none"><img src="{escape(logo_url())}" width="180" alt="Giggles mail" style="display:block;border:0;height:auto;max-width:100%"></a></td></tr>
<tr><td style="background:#ffffff;border-radius:18px;border-top:4px solid {RED};padding:28px 28px 22px;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.55;color:{NAVY}">{inner_html}</td></tr>
<tr><td align="center" style="padding:16px 8px 0;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.5;color:#7a7f8c">{footer_html}</td></tr>
</table></td></tr></table></body></html>"""
