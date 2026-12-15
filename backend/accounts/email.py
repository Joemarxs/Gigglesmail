"""Sends email through Brevo's transactional API (plain HTTPS, so it works on hosts that block SMTP)."""
import logging
from html import escape

import requests
from django.conf import settings

log = logging.getLogger("accounts")
BREVO_URL = "https://api.brevo.com/v3/smtp/email"


SUPPORT, ACCOUNTS = "support", "accounts"


def sender_for(kind: str = SUPPORT) -> tuple[str, str]:
    """(name, address) an email goes out from. "accounts" is for passwords and other account mail and falls back
    to the support sender while BREVO_ACCOUNTS_EMAIL is not set, so nothing breaks before it is verified in Brevo."""
    if kind == ACCOUNTS and settings.BREVO_ACCOUNTS_EMAIL:
        return settings.BREVO_ACCOUNTS_NAME or settings.BREVO_SENDER_NAME, settings.BREVO_ACCOUNTS_EMAIL
    return settings.BREVO_SENDER_NAME, settings.BREVO_SENDER_EMAIL


def deliver(to: str, subject: str, html: str, text: str, reply_to: str = "", kind: str = SUPPORT) -> str:
    """Sends one email. Returns "" when Brevo accepted it, otherwise a short plain-English reason it did not.
    kind picks the sender: "support" (broadcasts, notices to the admin) or "accounts" (passwords, account mail)."""
    name, address = sender_for(kind)
    if not settings.BREVO_API_KEY or not address:
        if settings.DEBUG:      # only while developing: the message (with its reset link) is printed so you can use it
            log.warning("Brevo is not set up (BREVO_API_KEY / sender address), so no email was sent to %s.\n%s", to, text)
        else:                   # never write a working reset link into production logs
            log.error("Brevo is not set up (BREVO_API_KEY / sender address), so no email was sent.")
        return "Brevo is not set up: BREVO_API_KEY or BREVO_SENDER_EMAIL is missing in the server's environment."
    try:
        res = requests.post(
            BREVO_URL,
            headers={"api-key": settings.BREVO_API_KEY, "accept": "application/json", "content-type": "application/json"},
            json={"sender": {"name": name, "email": address},
                  "to": [{"email": to}], "subject": subject, "htmlContent": html, "textContent": text,
                  **({"replyTo": {"email": reply_to}} if reply_to else {})},
            timeout=15,
        )
    except requests.RequestException as exc:
        log.error("Brevo request failed: %s", exc)
        return f"Could not reach Brevo ({exc.__class__.__name__})."
    if not res.ok:
        log.error("Brevo refused the email (%s): %s", res.status_code, res.text[:300])
        try:
            detail = str(res.json().get("message") or "")
        except ValueError:
            detail = ""
        return f"Brevo refused it ({res.status_code}): {detail or res.text[:200]}"
    return ""


def send_email(to: str, subject: str, html: str, text: str, reply_to: str = "", kind: str = SUPPORT) -> bool:
    """True when Brevo accepted the message. Never raises: a mail problem must not break the page."""
    return deliver(to, subject, html, text, reply_to, kind) == ""


def send_password_reset(user, link: str) -> bool:
    from .email_layout import button, wrap
    name = escape(user.display_name or "there")
    text = (f"Hi {user.display_name or 'there'},\n\nSomeone asked to reset the password for your Giggles Mail account. "
            f"Use this link within the hour:\n\n{link}\n\nIf it wasn't you, ignore this email. Your password stays the same.\n\nGiggles Mail")
    inner = (f'<h2 style="margin:0 0 14px;font-size:21px;color:#1B2A4E">Reset your password</h2>'
             f'<p style="margin:0 0 12px">Hi {name},</p>'
             f'<p style="margin:0 0 4px">Someone asked to reset the password for your Giggles Mail account. This link works for one hour.</p>'
             + button("Choose a new password", link)
             + f'<p style="margin:0 0 10px;font-size:13px;color:#555">Or paste this into your browser:<br><span style="word-break:break-all">{escape(link)}</span></p>'
             f'<p style="margin:0;font-size:13px;color:#555">If it wasn\'t you, ignore this email. Your password stays the same.</p>')
    html = wrap(inner, "Giggles Mail account email. You received it because a password reset was requested for this address.", "Use this link within the hour to choose a new password.")
    return send_email(user.email, "Reset your Giggles Mail password", html, text, kind=ACCOUNTS)
