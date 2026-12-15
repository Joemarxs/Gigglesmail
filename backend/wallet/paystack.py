import hashlib
import hmac

import requests
from django.conf import settings


class PaystackError(Exception):
    pass


def _headers():
    if not settings.PAYSTACK_SECRET_KEY:
        raise PaystackError("PAYSTACK_SECRET_KEY is not set")
    return {"Authorization": f"Bearer {settings.PAYSTACK_SECRET_KEY}", "Content-Type": "application/json"}


def initialize_transaction(*, email, amount_subunit, currency, reference, callback_url, metadata, channels=None):
    payload = {
        "email": email,
        "amount": amount_subunit,
        "currency": currency,
        "reference": reference,
        "callback_url": callback_url,
        "metadata": metadata,
    }
    if channels:
        payload["channels"] = channels      # which ways to pay Paystack offers, e.g. ["card"]
    try:
        res = requests.post(
            f"{settings.PAYSTACK_BASE_URL}/transaction/initialize",
            json=payload,
            headers=_headers(),
            timeout=20,
        )
        body = res.json()
    except (requests.RequestException, ValueError) as exc:
        raise PaystackError(f"Could not reach Paystack: {exc}") from exc
    if not res.ok or not body.get("status"):
        raise PaystackError(body.get("message") or "Paystack rejected the request")
    return body["data"]


def verify_transaction(reference):
    try:
        res = requests.get(
            f"{settings.PAYSTACK_BASE_URL}/transaction/verify/{reference}", headers=_headers(), timeout=20
        )
        body = res.json()
    except (requests.RequestException, ValueError) as exc:
        raise PaystackError(f"Could not reach Paystack: {exc}") from exc
    if not res.ok or not body.get("status"):
        raise PaystackError(body.get("message") or "Verification failed")
    return body["data"]


def valid_signature(raw_body: bytes, signature: str) -> bool:
    if not settings.PAYSTACK_SECRET_KEY or not signature:
        return False
    expected = hmac.new(settings.PAYSTACK_SECRET_KEY.encode(), raw_body, hashlib.sha512).hexdigest()
    return hmac.compare_digest(expected, signature)
