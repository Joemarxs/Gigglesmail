import hashlib
import hmac
import io
import json
from unittest import mock

from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.test import TestCase, override_settings
from PIL import Image
from rest_framework.test import APIClient

from accounts.models import User
from datetime import timedelta

from django.utils import timezone

from cards.models import Card, CardDuration, MediaAsset, SiteSettings
from wallet.models import Payment

SECRET = "sk_test_dearly"


def png_bytes():
    buf = io.BytesIO()
    Image.new("RGB", (4, 4), "red").save(buf, "PNG")
    return buf.getvalue()


@override_settings(PAYSTACK_SECRET_KEY=SECRET, MEDIA_ROOT="/tmp/dearly-test-media")
class DearlyFlowTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_dearly", stdout=io.StringIO())
        CardDuration.objects.all().delete()      # these flows use the site-wide one-year lifetime; lengths have their own tests

    def setUp(self):
        cache.clear()          # the sign-up throttle counts across tests
        self.client = APIClient()
        res = self.client.post("/api/auth/register/", {"email": "Joe@Example.com", "password": "kadi-nzuri-2027",
                                                       "display_name": "Joe"}, format="json")
        self.assertEqual(res.status_code, 201, res.data)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {res.data['access']}")
        self.user = User.objects.get(email="joe@example.com")

    def no_free_card(self):
        s = SiteSettings.get()
        s.free_cards_per_account = 0
        s.save()

    def make_card(self, template="golden-hour", **extra):
        body = {"template": template, "title": "Eddy's birthday", "recipient_name": "Eddy",
                "content": {"recipient": "Eddy", "paragraphs": ["Happy birthday"]}, **extra}
        res = self.client.post("/api/cards/", body, format="json")
        self.assertEqual(res.status_code, 201, res.data)
        return res.data

    def upload(self, kind, name, data, content_type):
        return self.client.post("/api/media/", {"kind": kind, "file": SimpleUploadedFile(name, data, content_type)},
                                format="multipart")

    # --- accounts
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

    def test_register_and_login_have_no_tokens(self):
        res = APIClient().post("/api/auth/login/", {"email": "joe@example.com", "password": "kadi-nzuri-2027"}, format="json")
        self.assertEqual(res.status_code, 200)
        self.assertNotIn("token_balance", res.data["user"])

    # --- publishing and paying
    def test_the_first_card_is_free_and_runs_for_a_year(self):
        card = self.make_card()
        self.assertTrue(card["checkout"]["free"])
        self.assertFalse(card["checkout"]["required"])
        res = self.client.post(f"/api/cards/{card['slug']}/publish/")
        self.assertEqual(res.status_code, 200, res.data)
        row = Card.objects.get(slug=card["slug"])
        self.assertTrue(row.was_free)
        self.assertEqual(row.status, "published")
        self.assertAlmostEqual((row.expires_at - timezone.now()).days, 365, delta=1)
        # editing and sending it again is still free
        self.client.patch(f"/api/cards/{card['slug']}/", {"content": {"recipient": "Eddy B"}}, format="json")
        self.assertEqual(self.client.post(f"/api/cards/{card['slug']}/publish/").status_code, 200)

    def test_the_second_card_needs_payment(self):
        self.client.post(f"/api/cards/{self.make_card()['slug']}/publish/")        # uses the free card
        card = self.make_card(template="velvet-rose")                                # KES 150
        self.assertTrue(card["checkout"]["required"])
        self.assertEqual((card["checkout"]["price"], card["checkout"]["currency"]), (150, "KES"))
        res = self.client.post(f"/api/cards/{card['slug']}/publish/")
        self.assertEqual(res.status_code, 402)
        self.assertTrue(res.data["payment_required"])
        self.assertEqual(Card.objects.get(slug=card["slug"]).status, "draft")

    def test_a_free_design_needs_no_payment(self):
        self.no_free_card()
        from cards.models import CardTemplate
        CardTemplate.objects.filter(key="golden-hour").update(price_kes=0)
        card = self.make_card()
        self.assertEqual(self.client.post(f"/api/cards/{card['slug']}/publish/").status_code, 200)

    def test_voice_note_and_own_music_come_with_the_card(self):
        voice = self.upload("voice", "hi.webm", b"\x1aE\xdf\xa3fakewebm", "audio/webm")
        self.assertEqual(voice.status_code, 201, voice.data)
        card = self.make_card(voice_note=voice.data["id"])
        self.assertEqual(self.client.post(f"/api/cards/{card['slug']}/publish/").status_code, 200)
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

    def test_personal_share_link_greets_the_guest(self):
        card = self.make_card()
        self.client.post(f"/api/cards/{card['slug']}/publish/")
        html = self.client.get(f"/s/{card['slug']}?to=Wanjiru%20K").content.decode()
        self.assertIn('og:title" content="A card for Wanjiru K"', html)
        self.assertIn("?to=Wanjiru+K", html)
        long = self.client.get(f"/s/{card['slug']}?to=" + "x" * 200).content.decode()
        self.assertNotIn("x" * 41, long)

    # --- Paystack
    def _start_payment(self, template="velvet-rose"):
        self.no_free_card()
        self.card = self.make_card(template=template)
        with mock.patch("wallet.paystack.initialize_transaction",
                        return_value={"authorization_url": "https://checkout.paystack.com/x", "access_code": "x"}):
            res = self.client.post("/api/wallet/payments/initialize/", {"card": self.card["slug"]}, format="json")
        self.assertEqual(res.status_code, 201, res.data)
        return Payment.objects.get(reference=res.data["reference"])

    def _webhook(self, payload, secret=SECRET):
        raw = json.dumps(payload).encode()
        sig = hmac.new(secret.encode(), raw, hashlib.sha512).hexdigest()
        return APIClient().post("/api/wallet/paystack/webhook/", raw, content_type="application/json",
                                HTTP_X_PAYSTACK_SIGNATURE=sig)

    def test_payment_is_for_the_designs_price_in_kes(self):
        payment = self._start_payment()
        self.assertEqual((payment.amount, payment.currency, payment.label), (150, "KES", "Velvet Rose"))
        self.assertEqual(Card.objects.get(slug=self.card["slug"]).status, "draft")   # paying hasn't happened yet

    def test_webhook_puts_the_card_live_once(self):
        payment = self._start_payment()
        event = {"event": "charge.success", "data": {"reference": payment.reference, "status": "success",
                                                      "amount": 15000, "currency": "KES", "channel": "mobile_money"}}
        self.assertEqual(self._webhook(event).status_code, 200)
        first = Card.objects.get(slug=self.card["slug"])
        self.assertEqual(first.status, "published")
        self.assertTrue(first.is_paid())
        self.assertAlmostEqual((first.expires_at - timezone.now()).days, 365, delta=1)
        self.assertEqual(self._webhook(event).status_code, 200)  # Paystack retries
        self.assertEqual(Card.objects.get(slug=self.card["slug"]).expires_at, first.expires_at)
        payment.refresh_from_db()
        self.assertEqual((payment.channel, payment.status, payment.credited), ("mobile_money", "success", True))
        res = self.client.get(f"/api/wallet/payments/verify/{payment.reference}/")   # browser return after the webhook
        self.assertEqual(res.data["card_slug"], self.card["slug"])
        # editing it and sending it again later is free
        self.client.post(f"/api/cards/{self.card['slug']}/unpublish/")
        self.assertEqual(self.client.post(f"/api/cards/{self.card['slug']}/publish/").status_code, 200)

    def test_webhook_rejects_bad_signature_and_wrong_amount(self):
        payment = self._start_payment()
        event = {"event": "charge.success", "data": {"reference": payment.reference, "status": "success",
                                                      "amount": 15000, "currency": "KES"}}
        self.assertEqual(self._webhook(event, secret="wrong").status_code, 401)
        event["data"]["amount"] = 100  # someone paid KES 1
        self._webhook(event)
        payment.refresh_from_db()
        self.assertEqual(payment.status, "failed")
        self.assertEqual(Card.objects.get(slug=self.card["slug"]).status, "draft")

    def test_verify_on_return_puts_the_card_live_when_the_webhook_is_late(self):
        payment = self._start_payment()
        data = {"reference": payment.reference, "status": "success", "amount": 15000, "currency": "KES", "channel": "card"}
        with mock.patch("wallet.paystack.verify_transaction", return_value=data):
            res = self.client.get(f"/api/wallet/payments/verify/{payment.reference}/")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["payment"]["status"], "success")
        self.assertEqual(Card.objects.get(slug=self.card["slug"]).status, "published")

    def test_an_expired_card_is_renewed_by_paying_again(self):
        payment = self._start_payment()
        event = {"event": "charge.success", "data": {"reference": payment.reference, "status": "success", "amount": 15000, "currency": "KES"}}
        self._webhook(event)
        Card.objects.filter(slug=self.card["slug"]).update(expires_at=timezone.now() - timedelta(days=1))
        self.assertEqual(APIClient().get(f"/api/public/cards/{self.card['slug']}/").status_code, 410)
        res = self.client.post(f"/api/cards/{self.card['slug']}/publish/")
        self.assertEqual(res.status_code, 402)
        self.assertTrue(res.data["checkout"]["renewal"])
        with mock.patch("wallet.paystack.initialize_transaction", return_value={"authorization_url": "https://x", "access_code": "x"}):
            again = self.client.post("/api/wallet/payments/initialize/", {"card": self.card["slug"]}, format="json")
        self.assertEqual(again.status_code, 201)
        self._webhook({"event": "charge.success", "data": {"reference": again.data["reference"], "status": "success", "amount": 15000, "currency": "KES"}})
        row = Card.objects.get(slug=self.card["slug"])
        self.assertFalse(row.is_expired)
        self.assertEqual(APIClient().get(f"/api/public/cards/{self.card['slug']}/").status_code, 200)

    def test_you_cannot_pay_for_someone_elses_card_or_a_paid_one_twice(self):
        payment = self._start_payment()
        other = APIClient()
        res = other.post("/api/auth/register/", {"email": "amy@example.com", "password": "kadi-nzuri-2027"}, format="json")
        other.credentials(HTTP_AUTHORIZATION=f"Bearer {res.data['access']}")
        self.assertEqual(other.post("/api/wallet/payments/initialize/", {"card": self.card["slug"]}, format="json").status_code, 404)
        self._webhook({"event": "charge.success", "data": {"reference": payment.reference, "status": "success", "amount": 15000, "currency": "KES"}})
        self.assertEqual(self.client.post("/api/wallet/payments/initialize/", {"card": self.card["slug"]}, format="json").status_code, 400)


@override_settings(PAYSTACK_SECRET_KEY=SECRET, MEDIA_ROOT="/tmp/dearly-test-media")
class CardLengthTests(TestCase):
    """The admin's lengths (3 days, 2 weeks, 1 month, 1 year...) and what each adds to the price."""

    @classmethod
    def setUpTestData(cls):
        call_command("seed_dearly", stdout=io.StringIO())
        CardDuration.objects.all().delete()
        cls.short = CardDuration.objects.create(days=3, price_kes=0, is_default=True)
        cls.year = CardDuration.objects.create(days=365, price_kes=200)

    def setUp(self):
        self.user = User.objects.create_user("o@x.com", "kadi-nzuri-2027")
        self.c = APIClient(); self.c.force_authenticate(self.user)
        s = SiteSettings.get(); s.free_cards_per_account = 0; s.save()

    def card(self, template="velvet-rose"):
        return self.c.post("/api/cards/", {"template": template, "title": "T"}, format="json").data

    def test_the_options_and_totals_are_listed(self):
        co = self.card()["checkout"]
        self.assertEqual([(o["label"], o["extra"], o["price"]) for o in co["options"]], [("3 days", 0, 150), ("1 year", 200, 350)])
        self.assertEqual((co["duration"], co["price"]), (self.short.id, 150))

    def test_the_longer_length_costs_more_and_sets_the_date(self):
        card = self.card()
        res = self.c.post(f"/api/cards/{card['slug']}/publish/", {"duration": self.year.id}, format="json")
        self.assertEqual((res.status_code, res.data["checkout"]["price"]), (402, 350))
        with mock.patch("wallet.paystack.initialize_transaction", return_value={"authorization_url": "https://x", "access_code": "x"}):
            pay = self.c.post("/api/wallet/payments/initialize/", {"card": card["slug"], "duration": self.year.id}, format="json")
        p = Payment.objects.get(reference=pay.data["reference"])
        self.assertEqual(p.amount, 350)
        from wallet.services import settle_payment
        settle_payment(p.reference, {"status": "success", "amount": 35000, "currency": "KES"})
        row = Card.objects.get(slug=card["slug"])
        self.assertEqual(row.status, "published")
        self.assertAlmostEqual((row.expires_at - timezone.now()).days, 365, delta=1)
        self.assertEqual(row.duration_id, self.year.id)

    def test_the_free_card_covers_the_design_but_not_a_paid_upgrade(self):
        s = SiteSettings.get(); s.free_cards_per_account = 1; s.save()
        card = self.card()
        short = self.c.post(f"/api/cards/{card['slug']}/publish/", {"duration": self.short.id}, format="json")
        self.assertEqual(short.status_code, 200)
        row = Card.objects.get(slug=card["slug"])
        self.assertTrue(row.was_free)
        self.assertAlmostEqual((row.expires_at - timezone.now()).days, 3, delta=1)
        second = self.card()
        up = self.c.post(f"/api/cards/{second['slug']}/publish/", {"duration": self.year.id}, format="json")
        self.assertEqual(up.status_code, 402)       # the free card is already used, so the whole 350

    def test_free_card_plus_longer_length_only_charges_the_extra(self):
        s = SiteSettings.get(); s.free_cards_per_account = 1; s.save()
        card = self.card()
        res = self.c.post(f"/api/cards/{card['slug']}/publish/", {"duration": self.year.id}, format="json")
        self.assertEqual((res.status_code, res.data["checkout"]["price"], res.data["checkout"]["free"]), (402, 200, True))
        with mock.patch("wallet.paystack.initialize_transaction", return_value={"authorization_url": "https://x", "access_code": "x"}):
            pay = self.c.post("/api/wallet/payments/initialize/", {"card": card["slug"], "duration": self.year.id}, format="json")
        from wallet.services import settle_payment
        settle_payment(pay.data["reference"], {"status": "success", "amount": 20000, "currency": "KES"})
        self.assertTrue(Card.objects.get(slug=card["slug"]).was_free)

    def test_admin_manages_lengths(self):
        staff = APIClient(); staff.force_authenticate(User.objects.create_user("s@x.com", "kadi-nzuri-2027", is_staff=True))
        self.assertEqual(self.c.get("/api/admin/durations/").status_code, 403)
        made = staff.post("/api/admin/durations/", {"days": 30, "price_kes": 50, "is_default": True}, format="json")
        self.assertEqual((made.status_code, made.data["label"]), (201, "1 month"))
        self.assertFalse(CardDuration.objects.get(pk=self.short.pk).is_default)       # only one default
        self.assertEqual(staff.post("/api/admin/durations/", {"days": 30, "price_kes": 1}, format="json").status_code, 400)
        self.assertEqual(staff.patch(f"/api/admin/durations/{made.data['id']}/", {"price_kes": 80}, format="json").data["price_kes"], 80)
        self.assertEqual(staff.delete(f"/api/admin/durations/{made.data['id']}/").status_code, 204)
