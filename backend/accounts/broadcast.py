"""Sends an admin's email to one person, some people or everyone, one message each (nobody sees anyone else's address)."""
import logging
import re
import threading
import time
from html import escape

from django.conf import settings
from django.db.models import F

from .email import deliver
from .models import AdminEmail, User

log = logging.getLogger("accounts")
MAX_SELECTED = 200
MAX_ALL = 5000
PAUSE = 0.15      # seconds between messages, so a big send stays friendly to Brevo's limits
URL = re.compile(r"(https?://[^\s<]+)")


def _spawn(fn):
    threading.Thread(target=fn, daemon=True).start()


def _link(match):
    url = match.group(1)
    return '<a href="' + url + '" style="color:#E04A3F">' + url + "</a>"


def _paragraph(text: str) -> str:
    safe = URL.sub(_link, escape(text)).replace("\n", "<br>")
    return "<p style='margin:0 0 14px'>" + safe + "</p>"


def personalise(text: str, user) -> str:
    return text.replace("{name}", (user.display_name or "").split(" ")[0] or "there")


def render(subject: str, message: str, user, support_email: str):
    subject = personalise(subject, user)
    body = personalise(message, user)
    site = settings.FRONTEND_URL
    footer_text = f"\n\n--\nYou're receiving this because you have a Giggles mail account ({site}). Reply to this email if you'd rather not hear from us."
    text = body + footer_text
    paragraphs = "".join(_paragraph(p) for p in re.split(r"\n{2,}", body.strip()) if p.strip())
    from .email_layout import wrap
    html = wrap(paragraphs,
                f"You're receiving this because you have a Giggles mail account at {escape(site)}.<br>Reply to this email if you'd rather not hear from us.")
    return subject, html, text


def start_send(record: AdminEmail, users: list, support_email: str):
    """Sends in the background and keeps the record's counters up to date."""
    ids = [u.pk for u in users]

    def run():
        for user in User.objects.filter(pk__in=ids):
            subject, html, text = render(record.subject, record.message, user, support_email)
            error = deliver(user.email, subject, html, text, reply_to=support_email)
            if error:
                AdminEmail.objects.filter(pk=record.pk).update(failed_count=F("failed_count") + 1, last_error=error[:300])
            else:
                AdminEmail.objects.filter(pk=record.pk).update(sent_count=F("sent_count") + 1)
            if len(ids) > 1:
                time.sleep(PAUSE)
        AdminEmail.objects.filter(pk=record.pk).update(finished=True)
    _spawn(run)
