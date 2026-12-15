import hashlib
import hmac
import io
import json
from unittest import mock

from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.test import TestCase, override_settings
from PIL import Image
from rest_framework.test import APIClient

from accounts.models import User
from cards.models import Card, CardDuration, MediaAsset
from wallet.models import Payment, TokenPackage, TokenTransaction

SECRET = "sk_test_dearly"


def png_bytes():
    buf = io.BytesIO()
    Image.new("RGB", (4, 4), "red").save(buf, "PNG")
    return buf.getvalue()


@override_settings(WELCOME_TOKENS=2, VOICE_NOTE_TOKEN_COST=1, CUSTOM_MUSIC_TOKEN_COST=1,
                   PAYSTACK_SECRET_KEY=SECRET, MEDIA_ROOT="/tmp/dearly-test-media")
class DearlyFlowTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_dearly", stdout=io.StringIO())
        CardDuration.objects.all().delete()      # these flows are about template and add-on prices; durations have their own tests

    def setUp(self):
        self.client = APIClient()
        res = self.client.post("/api/auth/register/", {"email": "Joe@Example.com", "password": "kadi-nzuri-2027",
                                                       "display_name": "Joe"}, format="json")
        self.assertEqual(res.status_code, 201, res.data)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {res.data['access']}")
        self.user = User.objects.get(email="joe@example.com")

    def balance(self):
        return self.client.get("/api/wallet/").data["balance"]

    def make_card(self, template="golden-hour", **extra):
        body = {"template": template, "title": "Eddy's birthday", "recipient_name": "Eddy",
                "content": {"recipient": "Eddy", "paragraphs": ["Happy birthday"]}, **extra}
        res = self.client.post("/api/cards/", body, format="json")
        self.assertEqual(res.status_code, 201, res.data)
        return res.data

    def upload(self, kind, name, data, content_type):
        return self.client.post("/api/media/", {"kind": kind, "file": SimpleUploadedFile(name, data, content_type)},
                                format="multipart")

    # --- accounts & wallet
    def test_favorites_are_per_user_and_repeatable(self):
        self.assertEqual(self.client.get("/api/favorites/").data, [])
        for _ in range(2):  # hearting twice is harmless
            self.assertEqual(self.client.put("/api/favorites/golden-hour/").status_code, 200)
        self.assertEqual(self.client.get("/api/favorites/").data, ["golden-hour"])
        self.assertEqual(self.client.put("/api/favorites/no-such-design/").status_code, 404)
        other = APIClient()
        self.assertEqual(other.get("/api/favorites/").status_code, 401)
        self.client.delete("/api/favorites/golden-hour/")
        self.assertEqual(self.client.get("/api/favorites/").data, [])

    def test_register_grants_welcome_tokens_and_login_works(self):
        self.assertEqual(self.balance(), 2)
        res = APIClient().post("/api/auth/login/", {"email": "joe@example.com", "password": "kadi-nzuri-2027"},
                               format="json")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["user"]["token_balance"], 2)

    # --- publishing & charges
    def test_publish_charges_template_once(self):
        card = self.make_card()
        self.assertEqual(card["pending_charges"][0]["tokens"], 2)
        res = self.client.post(f"/api/cards/{card['slug']}/publish/")
        self.assertEqual(res.status_code, 200, res.data)
        self.assertEqual(res.data["charged"], 2)
        self.assertEqual(res.data["balance"], 0)
        # Editing text + republishing is free
        self.client.patch(f"/api/cards/{card['slug']}/", {"content": {"recipient": "Eddy B"}}, format="json")
        res = self.client.post(f"/api/cards/{card['slug']}/publish/")
        self.assertEqual(res.data["charged"], 0)

    def test_insufficient_tokens_returns_402_and_charges_nothing(self):
        card = self.make_card(template="velvet-rose")  # costs 3, balance 2
        res = self.client.post(f"/api/cards/{card['slug']}/publish/")
        self.assertEqual(res.status_code, 402)
        self.assertEqual(res.data["needed"], 3)
        self.assertEqual(self.balance(), 2)
        self.assertEqual(Card.objects.get(slug=card["slug"]).status, "draft")

    def test_voice_note_hidden_publicly_until_paid(self):
        voice = self.upload("voice", "hi.webm", b"\x1aE\xdf\xa3fakewebm", "audio/webm")
        self.assertEqual(voice.status_code, 201, voice.data)
        card = self.make_card()
        self.client.post(f"/api/cards/{card['slug']}/publish/")  # pays template (2), balance 0
        self.client.patch(f"/api/cards/{card['slug']}/", {"voice_note": voice.data["id"]}, format="json")

        public = APIClient().get(f"/api/public/cards/{card['slug']}/")
        self.assertEqual(public.status_code, 200)
        self.assertIsNone(public.data["voice_url"])

        res = self.client.post(f"/api/cards/{card['slug']}/publish/")
        self.assertEqual(res.status_code, 402)
        TokenTransaction.objects.all()  # noqa
        from wallet.services import credit
        credit(self.user, 1, TokenTransaction.Kind.ADJUSTMENT, "test")
        res = self.client.post(f"/api/cards/{card['slug']}/publish/")
        self.assertEqual(res.data["charged"], 1)
        public = APIClient().get(f"/api/public/cards/{card['slug']}/")
        self.assertTrue(public.data["voice_url"].endswith(".webm"))
        self.assertEqual(public.data["template"], "golden-hour")

    def test_drafts_are_private_and_cards_are_owner_scoped(self):
        card = self.make_card()
        self.assertEqual(APIClient().get(f"/api/public/cards/{card['slug']}/").status_code, 404)
        other = APIClient()
        res = other.post("/api/auth/register/", {"email": "amy@example.com", "password": "kadi-nzuri-2027"},
                         format="json")
        other.credentials(HTTP_AUTHORIZATION=f"Bearer {res.data['access']}")
        self.assertEqual(other.get(f"/api/cards/{card['slug']}/").status_code, 404)
        voice = self.upload("voice", "hi.webm", b"\x1aE\xdf\xa3x", "audio/webm")
        res = other.post("/api/cards/", {"template": "golden-hour", "title": "x", "voice_note": voice.data["id"]},
                         format="json")
        self.assertEqual(res.status_code, 400)

    def test_content_rejects_javascript_urls(self):
        res = self.client.post("/api/cards/", {"template": "golden-hour", "title": "x",
                                               "content": {"photos": [{"url": "javascript:alert(1)"}]}},
                               format="json")
        self.assertEqual(res.status_code, 400)

    def test_music_settings(self):
        card = self.make_card()
        url = f"/api/cards/{card['slug']}/"
        res = self.client.patch(url, {"music_mode": "youtube", "music_youtube": "https://youtu.be/dQw4w9WgXcQ",
                                      "music_volume": 140, "music_icon": "cassette"}, format="json")
        self.assertEqual(res.status_code, 200, res.data)
        self.assertEqual(res.data["music_volume"], 100)
        self.assertEqual(res.data["music_icon"], "cassette")
        self.assertIsNone(res.data["music_url"])
        bad = self.client.patch(url, {"music_youtube": "https://evil.example/x"}, format="json")
        self.assertEqual(bad.status_code, 400)
        bad = self.client.patch(url, {"music_icon": "<script>"}, format="json")
        self.assertEqual(bad.status_code, 400)

    def test_upload_validation(self):
        self.assertEqual(self.upload("photo", "a.png", png_bytes(), "image/png").status_code, 201)
        self.assertEqual(self.upload("photo", "a.png", b"not an image", "image/png").status_code, 400)
        self.assertEqual(self.upload("photo", "a.exe", b"MZ", "application/octet-stream").status_code, 400)
        self.assertEqual(self.upload("music", "song.mp3", b"ID3", "audio/mpeg").status_code, 201)
        self.assertEqual(MediaAsset.objects.filter(owner=self.user).count(), 2)

    def test_share_page_has_og_tags(self):
        card = self.make_card()
        self.client.post(f"/api/cards/{card['slug']}/publish/")
        html = self.client.get(f"/s/{card['slug']}").content.decode()
        self.assertIn('og:title" content="A card for Eddy"', html)
        self.assertIn("og/golden-hour.png", html)

    # --- Paystack
    def _start_payment(self):
        package = TokenPackage.objects.get(name="Sweet spot")
        with mock.patch("wallet.paystack.initialize_transaction",
                        return_value={"authorization_url": "https://checkout.paystack.com/x", "access_code": "x"}):
            res = self.client.post("/api/wallet/payments/initialize/", {"package_id": package.id}, format="json")
        self.assertEqual(res.status_code, 201, res.data)
        return Payment.objects.get(reference=res.data["reference"])

    def _webhook(self, payload, secret=SECRET):
        raw = json.dumps(payload).encode()
        sig = hmac.new(secret.encode(), raw, hashlib.sha512).hexdigest()
        return APIClient().post("/api/wallet/paystack/webhook/", raw, content_type="application/json",
                                HTTP_X_PAYSTACK_SIGNATURE=sig)

    def test_webhook_credits_once(self):
        payment = self._start_payment()
        event = {"event": "charge.success", "data": {"reference": payment.reference, "status": "success",
                                                      "amount": 60000, "currency": "KES", "channel": "mobile_money"}}
        self.assertEqual(self._webhook(event).status_code, 200)
        self.assertEqual(self._webhook(event).status_code, 200)  # Paystack retries
        self.assertEqual(self.balance(), 17)
        payment.refresh_from_db()
        self.assertEqual(payment.channel, "mobile_money")
        # Browser return after webhook: no double credit, no Paystack call needed
        res = self.client.get(f"/api/wallet/payments/verify/{payment.reference}/")
        self.assertEqual(res.data["balance"], 17)

    def test_webhook_rejects_bad_signature_and_wrong_amount(self):
        payment = self._start_payment()
        event = {"event": "charge.success", "data": {"reference": payment.reference, "status": "success",
                                                      "amount": 60000, "currency": "KES"}}
        self.assertEqual(self._webhook(event, secret="wrong").status_code, 401)
        event["data"]["amount"] = 100  # someone paid KES 1
        self._webhook(event)
        payment.refresh_from_db()
        self.assertEqual(payment.status, "failed")
        self.assertEqual(self.balance(), 2)

    def test_verify_on_return_credits_when_webhook_is_late(self):
        payment = self._start_payment()
        data = {"reference": payment.reference, "status": "success", "amount": 60000, "currency": "KES",
                "channel": "card"}
        with mock.patch("wallet.paystack.verify_transaction", return_value=data):
            res = self.client.get(f"/api/wallet/payments/verify/{payment.reference}/")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["payment"]["status"], "success")
        self.assertEqual(res.data["balance"], 17)

