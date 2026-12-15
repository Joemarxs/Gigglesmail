import io

from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from accounts.models import User
from cards.models import Card, CardTemplate, MusicTrack
from wallet.models import Payment, TokenPackage
from wallet.services import credit, get_wallet, settle_payment
from wallet.models import TokenTransaction


@override_settings(WELCOME_TOKENS=0, MEDIA_ROOT="/tmp/dearly-test-media")
class AdminPanelTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_dearly", stdout=io.StringIO())

    def login(self, staff):
        user = User.objects.create_user(f"{'s' if staff else 'u'}@x.com", "kadi-nzuri-2027", is_staff=staff)
        c = APIClient()
        c.force_authenticate(user)
        return c, user

    def test_default_youtube_link_is_validated_and_public(self):
        staff, _ = self.login(True)
        key = CardTemplate.objects.first().key
        bad = staff.patch(f"/api/admin/templates/{key}/", {"default_music_youtube": "https://example.com/x"}, format="json")
        self.assertEqual(bad.status_code, 400)
        ok = staff.patch(f"/api/admin/templates/{key}/", {"default_music_youtube": " https://youtu.be/dQw4w9WgXcQ "}, format="json")
        self.assertEqual(ok.status_code, 200)
        self.assertEqual(ok.data["default_music_youtube"], "https://youtu.be/dQw4w9WgXcQ")
        pub = APIClient().get("/api/templates/").data
        row = next(t for t in (pub["results"] if isinstance(pub, dict) else pub) if t["key"] == key)
        self.assertEqual(row["default_music_youtube"], "https://youtu.be/dQw4w9WgXcQ")
        cleared = staff.patch(f"/api/admin/templates/{key}/", {"default_music_youtube": ""}, format="json")
        self.assertEqual(cleared.data["default_music_youtube"], "")

    def test_only_staff_can_use_the_admin_api(self):
        c, _ = self.login(False)
        for url in ("/api/admin/templates/", "/api/admin/tracks/", "/api/admin/bundles/", "/api/admin/prices/"):
            self.assertEqual(c.get(url).status_code, 403, url)
        self.assertEqual(APIClient().get("/api/admin/bundles/").status_code, 401)

    def test_hiding_a_card_removes_it_from_the_public_list(self):
        staff, _ = self.login(True)
        key = CardTemplate.objects.first().key
        self.assertTrue(any(t["key"] == key for t in APIClient().get("/api/templates/").data))
        self.assertEqual(staff.patch(f"/api/admin/templates/{key}/", {"is_active": False}, format="json").status_code, 200)
        self.assertFalse(any(t["key"] == key for t in APIClient().get("/api/templates/").data))
        self.assertTrue(any(t["key"] == key for t in staff.get("/api/admin/templates/").data))  # still listed for admins

    def test_audio_off_silences_the_card_and_default_icon_applies(self):
        staff, _ = self.login(True)
        user_c, user = self.login(False)
        track = MusicTrack.objects.create(title="T", mood="calm", file=SimpleUploadedFile("t.mp3", b"x"))
        tpl = CardTemplate.objects.first()
        staff.patch(f"/api/admin/templates/{tpl.key}/", {"default_track": track.id, "default_music_icon": "cassette"}, format="json")
        card = Card.objects.create(owner=user, template=tpl, title="c", status="published")
        data = APIClient().get(f"/api/public/cards/{card.slug}/").data
        self.assertTrue(data["music_url"].endswith(".mp3"))
        self.assertEqual(data["music_icon"], "cassette")
        staff.patch(f"/api/admin/templates/{tpl.key}/", {"audio_enabled": False}, format="json")
        data = APIClient().get(f"/api/public/cards/{card.slug}/").data
        self.assertIsNone(data["music_url"])
        self.assertEqual(data["music_mode"], "none")

    def test_a_priced_track_is_charged_once_and_silent_until_paid(self):
        _, user = self.login(False)
        track = MusicTrack.objects.create(title="Premium", mood="calm", token_cost=3, file=SimpleUploadedFile("p.mp3", b"x"))
        tpl = CardTemplate.objects.first()
        card = Card.objects.create(owner=user, template=tpl, title="c", music_track=track, music_mode="library")
        codes = {i["code"]: i["tokens"] for i in card.pending_charges()}
        self.assertEqual(codes[f"track:{track.id}"], 3)
        card.status = "published"; card.save()
        self.assertIsNone(APIClient().get(f"/api/public/cards/{card.slug}/").data["music_url"])
        card.paid_items = [f"track:{track.id}"]; card.save()
        self.assertIsNotNone(APIClient().get(f"/api/public/cards/{card.slug}/").data["music_url"])
        self.assertNotIn(f"track:{track.id}", [i["code"] for i in card.pending_charges()])

    def test_bundle_crud_and_purchase_grants_tokens(self):
        staff, _ = self.login(True)
        res = staff.post("/api/admin/bundles/", {"name": "Gold", "tokens": 20, "price": 500, "price_usd": "4.00", "currency": "KES"}, format="json")
        self.assertEqual(res.status_code, 201, res.data)
        self.assertEqual(staff.post("/api/admin/bundles/", {"name": "Free", "price": 0, "tokens": 5}, format="json").status_code, 400)
        self.assertEqual(staff.post("/api/admin/bundles/", {"name": "Empty", "price": 50, "tokens": 0}, format="json").status_code, 400)
        bundle = TokenPackage.objects.get(pk=res.data["id"])
        self.assertIn("Gold", [p["name"] for p in APIClient().get("/api/wallet/packages/").data])

        _, user = self.login(False)
        pay = Payment.objects.create(user=user, package=bundle, label=bundle.name, tokens=20, amount=500, currency="KES")
        settle_payment(pay.reference, {"status": "success", "amount": 50000, "currency": "KES"})
        self.assertEqual(get_wallet(user).balance, 20)
        # buying again simply adds more tokens
        pay2 = Payment.objects.create(user=user, package=bundle, label=bundle.name, tokens=20, amount=500, currency="KES")
        settle_payment(pay2.reference, {"status": "success", "amount": 50000, "currency": "KES"})
        self.assertEqual(get_wallet(user).balance, 40)
        self.assertEqual(staff.get("/api/admin/bundles/").data[-1]["sold"], 2)
        # a bundle that has been bought can't be deleted, only switched off
        self.assertEqual(staff.delete(f"/api/admin/bundles/{bundle.id}/").status_code, 409)
        staff.patch(f"/api/admin/bundles/{bundle.id}/", {"is_active": False}, format="json")
        self.assertNotIn("Gold", [p["name"] for p in APIClient().get("/api/wallet/packages/").data])

    def test_prices_can_be_changed(self):
        staff, _ = self.login(True)
        self.assertEqual(staff.patch("/api/admin/prices/", {"voice_note_cost": 4}, format="json").data["voice_note_cost"], 4)
        self.assertEqual(staff.patch("/api/admin/prices/", {"voice_note_cost": -1}, format="json").status_code, 400)


@override_settings(WELCOME_TOKENS=0)
class TemplateSyncTests(TestCase):
    PACK = {"key": "paper-lantern", "name": "Paper Lantern", "category": "love", "token_cost": 3, "accent": "#B5692E",
            "paper": "#E9E6E0", "tagline": "A wooden radio.", "description": "", "sort_order": 15, "is_new": True, "supports_photos": False}

    def staff(self):
        c = APIClient()
        c.force_authenticate(User.objects.create_user("s@x.com", "kadi-nzuri-2027", is_staff=True))
        return c

    def test_staff_only(self):
        u = APIClient()
        u.force_authenticate(User.objects.create_user("u@x.com", "kadi-nzuri-2027"))
        self.assertEqual(u.post("/api/admin/templates/sync/", {"templates": [self.PACK]}, format="json").status_code, 403)

    def test_adds_missing_cards_and_never_overwrites_edits(self):
        c = self.staff()
        r = c.post("/api/admin/templates/sync/", {"templates": [self.PACK]}, format="json")
        self.assertEqual(r.data["created"], ["paper-lantern"])
        CardTemplate.objects.filter(key="paper-lantern").update(name="Retro Radio", token_cost=9, is_active=False)
        r = c.post("/api/admin/templates/sync/", {"templates": [self.PACK]}, format="json")
        self.assertEqual((r.data["created"], r.data["existing"]), ([], ["paper-lantern"]))
        t = CardTemplate.objects.get(key="paper-lantern")
        self.assertEqual((t.name, t.token_cost, t.is_active), ("Retro Radio", 9, False))

    def test_bad_entries_are_reported_not_saved(self):
        r = self.staff().post("/api/admin/templates/sync/", {"templates": [{**self.PACK, "key": "bad", "token_cost": 0, "accent": "red"}]}, format="json")
        self.assertEqual(r.data["created"], [])
        self.assertIn("accent", r.data["problems"]["bad"])
        self.assertFalse(CardTemplate.objects.filter(key="bad").exists())


@override_settings(WELCOME_TOKENS=0, MEDIA_ROOT="/tmp/dearly-test-media")
class AdminUsersTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.staff = User.objects.create_user("boss@x.com", "kadi-nzuri-2027", is_staff=True)
        cls.person = User.objects.create_user("amani@x.com", "kadi-nzuri-2027", display_name="Amani")

    def as_user(self, user):
        c = APIClient()
        c.force_authenticate(user)
        return c

    def test_only_staff_can_see_or_change_users(self):
        c = self.as_user(self.person)
        self.assertEqual(c.get("/api/admin/users/").status_code, 403)
        self.assertEqual(c.post(f"/api/admin/users/{self.person.id}/tokens/", {"action": "add", "amount": 5}, format="json").status_code, 403)

    def test_list_search_filter_and_online(self):
        from django.utils import timezone
        User.objects.filter(pk=self.person.pk).update(last_seen=timezone.now())
        c = self.as_user(self.staff)
        data = c.get("/api/admin/users/?filter=online").data
        self.assertEqual([u["email"] for u in data["results"]], ["amani@x.com"])
        self.assertTrue(data["results"][0]["online"])
        self.assertEqual(data["stats"]["total"], 2)
        self.assertEqual(c.get("/api/admin/users/?q=boss").data["count"], 1)
        self.assertEqual(c.get("/api/admin/users/?filter=tokens").data["count"], 0)

    def test_admin_can_give_take_back_and_clear_tokens(self):
        c = self.as_user(self.staff)
        url = f"/api/admin/users/{self.person.id}/tokens/"
        r = c.post(url, {"action": "add", "amount": 20}, format="json")
        self.assertEqual((r.status_code, r.data["tokens"]), (200, 20))
        self.assertEqual(len(r.data["expiring"]), 1)                      # given tokens expire like any others
        self.assertEqual(c.get("/api/admin/users/?filter=tokens").data["count"], 1)
        r = c.post(url, {"action": "remove", "amount": 5}, format="json")
        self.assertEqual(r.data["tokens"], 15)
        self.assertEqual(c.post(url, {"action": "remove", "amount": 99}, format="json").status_code, 400)
        self.assertEqual(c.post(url, {"action": "add", "amount": 0}, format="json").status_code, 400)
        self.assertEqual(c.post(url, {"action": "add", "amount": "lots"}, format="json").status_code, 400)
        self.assertEqual(c.post(url, {"action": "nope", "amount": 1}, format="json").status_code, 400)
        r = c.post(url, {"action": "clear"}, format="json")
        self.assertEqual(r.data["tokens"], 0)
        self.assertEqual(r.data["transactions"][0]["amount"], -15)

    def test_using_the_site_marks_a_person_as_seen(self):
        from rest_framework_simplejwt.tokens import RefreshToken
        token = str(RefreshToken.for_user(self.person).access_token)
        c = APIClient()
        c.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
        self.assertEqual(c.get("/api/auth/me/").status_code, 200)
        self.person.refresh_from_db()
        self.assertIsNotNone(self.person.last_seen)


class SupportEmailTests(TestCase):
    def test_admin_sets_the_support_email_and_visitors_see_it(self):
        staff = User.objects.create_user("boss@x.com", "kadi-nzuri-2027", is_staff=True)
        c = APIClient()
        self.assertEqual(c.get("/api/site/").data["support_email"], "")           # nothing until it is set
        self.assertEqual(c.patch("/api/admin/site/", {"support_email": "help@x.com"}, format="json").status_code, 401)
        c.force_authenticate(staff)
        self.assertEqual(c.patch("/api/admin/site/", {"support_email": "not an email"}, format="json").status_code, 400)
        self.assertEqual(c.patch("/api/admin/site/", {"support_email": " Help@GigglesMail.com "}, format="json").data["support_email"], "help@gigglesmail.com")
        self.assertEqual(APIClient().get("/api/site/").data["support_email"], "help@gigglesmail.com")
        self.assertEqual(c.patch("/api/admin/site/", {"support_email": ""}, format="json").data["support_email"], "")


class TermsTests(TestCase):
    def test_terms_show_a_starter_until_the_admin_edits_them(self):
        staff = User.objects.create_user("boss@x.com", "kadi-nzuri-2027", is_staff=True)
        anon = APIClient()
        starter = anon.get("/api/terms/").data
        self.assertIn("Terms and Conditions", starter["text"])
        self.assertIsNone(starter["updated_at"])
        self.assertNotIn("{{support_email}}", starter["text"])
        self.assertEqual(anon.get("/api/admin/terms/").status_code, 401)
        c = APIClient()
        c.force_authenticate(staff)
        self.assertTrue(c.get("/api/admin/terms/").data["is_starter"])
        self.assertEqual(c.patch("/api/admin/site/", {"support_email": "help@x.com"}, format="json").status_code, 200)
        res = c.put("/api/admin/terms/", {"text": "# Our terms\r\n\r\nBe kind. Write to {{support_email}}."}, format="json")
        self.assertFalse(res.data["is_starter"])
        self.assertIsNotNone(res.data["updated_at"])
        public = anon.get("/api/terms/").data
        self.assertEqual(public["text"], "# Our terms\n\nBe kind. Write to help@x.com.")   # the email is filled in for visitors
        self.assertIn("{{support_email}}", c.get("/api/admin/terms/").data["text"])         # but the editor keeps the placeholder
        back = c.put("/api/admin/terms/", {"text": ""}, format="json")                     # empty goes back to the starter
        self.assertTrue(back.data["is_starter"])
        self.assertEqual(c.put("/api/admin/terms/", {"text": "x" * 60001}, format="json").status_code, 400)
        non_staff = APIClient()
        non_staff.force_authenticate(User.objects.create_user("a@x.com", "kadi-nzuri-2027"))
        self.assertEqual(non_staff.put("/api/admin/terms/", {"text": "hi"}, format="json").status_code, 403)


@override_settings(WELCOME_TOKENS=0)
class SampleCardTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_dearly", stdout=io.StringIO())

    def test_admin_picks_the_landing_sample(self):
        staff = APIClient(); staff.force_authenticate(User.objects.create_user("s@x.com", "kadi-nzuri-2027", is_staff=True))
        self.assertEqual(APIClient().get("/api/site/").data["sample_card_key"], "velvet-rose")
        r = staff.patch("/api/admin/site/", {"sample_card_key": "tree-lights"}, format="json")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(APIClient().get("/api/site/").data["sample_card_key"], "tree-lights")
        self.assertEqual(staff.patch("/api/admin/site/", {"sample_card_key": "nope"}, format="json").status_code, 400)
        CardTemplate.objects.filter(key="tree-lights").update(is_active=False)      # a hidden design falls back safely
        self.assertEqual(APIClient().get("/api/site/").data["sample_card_key"], "velvet-rose")


@override_settings(WELCOME_TOKENS=20, MEDIA_ROOT="/tmp/dearly-test-media")
class DurationTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_dearly", stdout=io.StringIO())

    def setUp(self):
        from cards.models import CardDuration
        self.CardDuration = CardDuration
        self.user = User.objects.create_user("o@x.com", "kadi-nzuri-2027")
        self.owner = APIClient(); self.owner.force_authenticate(self.user)
        self.staff = APIClient(); self.staff.force_authenticate(User.objects.create_user("s@x.com", "kadi-nzuri-2027", is_staff=True))
        self.CardDuration.objects.all().delete()
        self.week = self.CardDuration.objects.create(days=7, token_cost=3)
        self.month = self.CardDuration.objects.create(days=30, token_cost=5)

    def card(self, **extra):
        body = {"template": "golden-hour", "title": "T", **extra}
        return self.owner.post("/api/cards/", body, format="json").data

    def test_labels_and_public_list(self):
        for days, label in ((1, "1 day"), (3, "3 days"), (7, "1 week"), (14, "2 weeks"), (30, "1 month"), (90, "3 months")):
            self.assertEqual(self.CardDuration(days=days).label, label)
        rows = APIClient().get("/api/durations/").data
        self.assertEqual([(r["label"], r["tokens"]) for r in rows], [("1 week", 3), ("1 month", 5)])

    def test_publish_charges_the_chosen_length_and_starts_the_clock(self):
        c = self.card(duration=self.month.id)
        start = self.owner.get("/api/wallet/").data["balance"]
        res = self.owner.post(f"/api/cards/{c['slug']}/publish/")
        self.assertEqual(res.status_code, 200, res.data)
        self.assertEqual(res.data["charged"], 2 + 5)       # design + one month
        self.assertEqual(self.owner.get("/api/wallet/").data["balance"], start - 7)
        from cards.models import Card
        card = Card.objects.get(slug=c["slug"])
        self.assertAlmostEqual((card.expires_at - card.published_at).days, 30, delta=0)
        # publishing again later never charges for time again
        self.owner.post(f"/api/cards/{c['slug']}/unpublish/")
        again = self.owner.post(f"/api/cards/{c['slug']}/publish/")
        self.assertEqual(again.data["charged"], 0)

    def test_expired_card_is_gone_and_renewing_brings_it_back(self):
        from datetime import timedelta
        from django.utils import timezone
        from cards.models import Card
        c = self.card()
        self.owner.post(f"/api/cards/{c['slug']}/publish/")
        self.assertEqual(APIClient().get(f"/api/public/cards/{c['slug']}/").status_code, 200)
        Card.objects.filter(slug=c["slug"]).update(expires_at=timezone.now() - timedelta(hours=1))
        gone = APIClient().get(f"/api/public/cards/{c['slug']}/")
        self.assertEqual(gone.status_code, 410)
        before = self.owner.get("/api/wallet/").data["balance"]
        res = self.owner.post(f"/api/cards/{c['slug']}/extend/", {"duration": self.week.id}, format="json")
        self.assertEqual(res.status_code, 200, res.data)
        self.assertEqual(self.owner.get("/api/wallet/").data["balance"], before - 3)
        self.assertEqual(APIClient().get(f"/api/public/cards/{c['slug']}/").status_code, 200)
        left = Card.objects.get(slug=c["slug"]).expires_at - timezone.now()
        self.assertTrue(timedelta(days=6) < left <= timedelta(days=7))

    def test_renewing_adds_to_the_time_left_and_needs_tokens(self):
        from cards.models import Card
        c = self.card()
        self.owner.post(f"/api/cards/{c['slug']}/publish/")
        first = Card.objects.get(slug=c["slug"]).expires_at
        self.owner.post(f"/api/cards/{c['slug']}/extend/", {"duration": self.month.id}, format="json")
        self.assertEqual((Card.objects.get(slug=c["slug"]).expires_at - first).days, 30)
        from wallet.services import get_wallet
        w = get_wallet(self.user); w.balance = 0; w.save()
        short = self.owner.post(f"/api/cards/{c['slug']}/extend/", {"duration": self.week.id}, format="json")
        self.assertEqual(short.status_code, 402)

    def test_cards_from_before_durations_never_expire(self):
        from cards.models import Card
        c = self.card()
        Card.objects.filter(slug=c["slug"]).update(status="published", published_at=timezone_now())
        self.assertEqual(APIClient().get(f"/api/public/cards/{c['slug']}/").status_code, 200)
        self.assertEqual(self.owner.post(f"/api/cards/{c['slug']}/extend/", {"duration": self.week.id}, format="json").status_code, 400)

    def test_admin_manages_lengths_and_the_rate(self):
        self.assertEqual(self.owner.get("/api/admin/durations/").status_code, 403)
        made = self.staff.post("/api/admin/durations/", {"days": 3, "token_cost": 1}, format="json")
        self.assertEqual(made.status_code, 201, made.data)
        self.assertEqual(made.data["label"], "3 days")
        self.assertEqual(self.staff.post("/api/admin/durations/", {"days": 3, "token_cost": 2}, format="json").status_code, 400)
        self.assertEqual(self.staff.patch(f"/api/admin/durations/{made.data['id']}/", {"token_cost": 2}, format="json").data["token_cost"], 2)
        self.assertEqual(self.staff.delete(f"/api/admin/durations/{made.data['id']}/").status_code, 204)
        self.assertEqual(self.staff.patch("/api/admin/site/", {"usd_kes_rate": "0"}, format="json").status_code, 400)
        self.assertEqual(self.staff.patch("/api/admin/site/", {"usd_kes_rate": "140.5"}, format="json").data["usd_kes_rate"], "140.50")

    def test_usd_price_uses_the_admin_rate(self):
        from wallet.models import TokenPackage
        from wallet import region
        pack = TokenPackage.objects.create(name="X", tokens=10, price=1400, price_usd=None)
        self.staff.patch("/api/admin/site/", {"usd_kes_rate": "140"}, format="json")
        self.assertEqual(str(region.usd_price(pack)), "10.00")


def timezone_now():
    from django.utils import timezone
    return timezone.now()


class PrivacyTests(TestCase):
    def test_privacy_is_editable_like_the_terms_and_independent_of_them(self):
        staff = User.objects.create_user("boss@x.com", "kadi-nzuri-2027", is_staff=True)
        anon = APIClient()
        starter = anon.get("/api/privacy/").data
        self.assertIn("Privacy Policy", starter["text"])
        self.assertIsNone(starter["updated_at"])
        self.assertNotIn("{{support_email}}", starter["text"])
        self.assertEqual(anon.get("/api/admin/privacy/").status_code, 401)
        c = APIClient()
        c.force_authenticate(staff)
        self.assertTrue(c.get("/api/admin/privacy/").data["is_starter"])
        c.patch("/api/admin/site/", {"support_email": "help@x.com"}, format="json")
        res = c.put("/api/admin/privacy/", {"text": "# Our privacy\r\n\r\nWrite to {{support_email}}."}, format="json")
        self.assertFalse(res.data["is_starter"])
        self.assertEqual(anon.get("/api/privacy/").data["text"], "# Our privacy\n\nWrite to help@x.com.")
        self.assertIn("Terms and Conditions", anon.get("/api/terms/").data["text"])       # the Terms are untouched
        self.assertTrue(c.put("/api/admin/privacy/", {"text": ""}, format="json").data["is_starter"])
        self.assertEqual(c.put("/api/admin/privacy/", {"text": "x" * 60001}, format="json").status_code, 400)
        non_staff = APIClient()
        non_staff.force_authenticate(User.objects.create_user("u@x.com", "kadi-nzuri-2027"))
        self.assertEqual(non_staff.put("/api/admin/privacy/", {"text": "hi"}, format="json").status_code, 403)
