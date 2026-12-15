"""Tells the admin by email when a customer asks for a custom design."""
import logging
import threading
from html import escape

from django.conf import settings

from accounts.email import send_email
from .models import SiteSettings

log = logging.getLogger("cards")


def _spawn(fn):
    """Sends in the background so a slow mail service never makes the customer wait. (Tests replace this to run it at once.)"""
    threading.Thread(target=fn, daemon=True).start()


def build_message(req):
    owner = req.owner
    admin_url = f"{settings.FRONTEND_URL}/admin"
    rows = [
        ("Reach them on", req.contact),
        ("Name", owner.display_name or "-"),
        ("Account email", owner.email),
        ("Occasion", req.occasion),
        ("For", req.recipient_name or "-"),
        ("Needed by", req.needed_by.isoformat() if req.needed_by else "-"),
        ("Budget", req.budget or "-"),
    ]
    subject = f"New custom design request: {req.occasion}"
    text = "\n".join(f"{k}: {v}" for k, v in rows) + f"\n\nWhat they imagine:\n{req.brief}\n\nOpen it in the admin page (Requests tab): {admin_url}\n"
    from accounts.email_layout import button, wrap
    inner = ('<h2 style="margin:0 0 14px;font-size:21px;color:#1B2A4E">New custom design request</h2>'
             "<table role='presentation' cellpadding='6' style='border-collapse:collapse;font-size:14px'>"
             + "".join(f"<tr><td style='color:#666;vertical-align:top'>{escape(k)}</td><td><b>{escape(str(v))}</b></td></tr>" for k, v in rows)
             + f"</table><p style='white-space:pre-wrap;margin:16px 0 0'><b>What they imagine</b><br>{escape(req.brief)}</p>"
             + button("Open the Requests tab", admin_url))
    html = wrap(inner, "You get this because you are the support contact in Admin > Settings.", f"{req.occasion}: reach them on {req.contact}")
    return subject, html, text


def notify_admin_of_design_request(req):
    to = SiteSettings.get().support_email
    if not to:
        log.warning("Custom design request %s saved, but no support email is set in Admin > Settings, so nobody was emailed.", req.pk)
        return
    subject, html, text = build_message(req)
    _spawn(lambda: send_email(to, subject, html, text))
