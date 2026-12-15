import io

from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from accounts.models import User
from cards.models import Card, CardTemplate, MusicTrack
from wallet.models import Payment
from wallet.services import settle_payment


@override_settings(MEDIA_ROOT="/tmp/dearly-test-media")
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
        for url in ("/api/admin/templates/", "/api/admin/tracks/", "/api/admin/site/"):
            self.assertEqual(c.get(url).status_code, 403, url)
        self.assertEqual(APIClient().get("/api/admin/site/").status_code, 401)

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

    def test_a_designs_price_is_set_in_shillings(self):
        staff, _ = self.login(True)
        key = CardTemplate.objects.first().key
        res = staff.patch(f"/api/admin/templates/{key}/", {"price_kes": 320, "price_usd": "2.50"}, format="json")
        self.assertEqual((res.status_code, res.data["price_kes"]), (200, 320), res.data)
        ke = next(t for t in APIClient().get("/api/templates/", HTTP_CF_IPCOUNTRY="KE").data if t["key"] == key)
        self.assertEqual((ke["display_price"], ke["display_currency"], ke["price"]), (320, "KES", 320))
        uk = next(t for t in APIClient().get("/api/templates/", HTTP_CF_IPCOUNTRY="GB").data if t["key"] == key)
        self.assertEqual((uk["display_price"], uk["display_currency"], uk["price"], uk["currency"]), (2.5, "USD", 320, "KES"))
        self.assertEqual(staff.patch(f"/api/admin/templates/{key}/", {"price_kes": -5}, format="json").status_code, 400)

    def test_card_lifetime_and_free_cards_can_be_changed(self):
        staff, _ = self.login(True)
        user_c, _ = self.login(False)
        self.assertEqual(user_c.get("/api/admin/site/").status_code, 403)
        data = staff.get("/api/admin/site/").data
        self.assertEqual((data["card_lifetime_days"], data["free_cards_per_account"]), (365, 1))
        res = staff.patch("/api/admin/site/", {"card_lifetime_days": 180, "free_cards_per_account": 2}, format="json")
        self.assertEqual((res.data["card_lifetime_days"], res.data["free_cards_per_account"]), (180, 2))
        self.assertEqual(staff.patch("/api/admin/site/", {"card_lifetime_days": -1}, format="json").status_code, 400)
        self.assertEqual(staff.patch("/api/admin/site/", {"free_cards_per_account": 500}, format="json").status_code, 400)

    def test_paying_for_a_card_sells_it_once(self):
        _, user = self.login(False)
        card = Card.objects.create(owner=user, template=CardTemplate.objects.get(key="velvet-rose"), title="c")
        pay = Payment.objects.create(user=user, card=card, label="Velvet Rose", amount=150, currency="KES")
        settle_payment(pay.reference, {"status": "success", "amount": 15000, "currency": "KES"})
        card.refresh_from_db()
        self.assertEqual(card.status, "published")
        self.assertTrue(card.is_paid())


class TemplateSyncTests(TestCase):
    PACK = {"key": "paper-lantern", "name": "Paper Lantern", "category": "love", "price": 150, "accent": "#B5692E",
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
        CardTemplate.objects.filter(key="paper-lantern").update(name="Retro Radio", price_kes=900, is_active=False)
        r = c.post("/api/admin/templates/sync/", {"templates": [self.PACK]}, format="json")
        self.assertEqual((r.data["created"], r.data["existing"]), ([], ["paper-lantern"]))
        t = CardTemplate.objects.get(key="paper-lantern")
        self.assertEqual((t.name, t.price_kes, t.is_active), ("Retro Radio", 900, False))

    def test_bad_entries_are_reported_not_saved(self):
        r = self.staff().post("/api/admin/templates/sync/", {"templates": [{**self.PACK, "key": "bad", "price": 0, "accent": "red"}]}, format="json")
        self.assertEqual(r.data["created"], [])
        self.assertIn("accent", r.data["problems"]["bad"])
        self.assertFalse(CardTemplate.objects.filter(key="bad").exists())


@override_settings(MEDIA_ROOT="/tmp/dearly-test-media")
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

    def test_list_search_filter_and_online(self):
        from django.utils import timezone
        User.objects.filter(pk=self.person.pk).update(last_seen=timezone.now())
        c = self.as_user(self.staff)
        data = c.get("/api/admin/users/?filter=online").data
        self.assertEqual([u["email"] for u in data["results"]], ["amani@x.com"])
        self.assertTrue(data["results"][0]["online"])
        self.assertEqual(data["stats"]["total"], 2)
        self.assertEqual(c.get("/api/admin/users/?q=boss").data["count"], 1)
        self.assertEqual(c.get("/api/admin/users/?filter=paying").data["count"], 0)

    def test_paying_customers_are_counted_and_filterable(self):
        from cards.models import Card, CardTemplate
        c = self.as_user(self.staff)
        tpl = CardTemplate.objects.create(key="k", name="K", tagline="t", price_kes=100)
        card = Card.objects.create(owner=self.person, template=tpl, title="x")
        Payment.objects.create(user=self.person, card=card, label="K", amount=100, status="success")
        self.assertEqual(c.get("/api/admin/users/?filter=paying").data["count"], 1)
        self.assertEqual(c.get("/api/admin/users/?filter=notpaying").data["count"], 1)
        row = next(u for u in c.get("/api/admin/users/").data["results"] if u["email"] == "amani@x.com")
        self.assertEqual((row["cards"], row["paid"]), (1, 1))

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


@override_settings(MEDIA_ROOT="/tmp/dearly-test-media")
class ExchangeRateTests(TestCase):
    def setUp(self):
        self.staff = APIClient(); self.staff.force_authenticate(User.objects.create_user("s@x.com", "kadi-nzuri-2027", is_staff=True))

    def test_the_rate_is_validated(self):
        self.assertEqual(self.staff.patch("/api/admin/site/", {"usd_kes_rate": "0"}, format="json").status_code, 400)
        self.assertEqual(self.staff.patch("/api/admin/site/", {"usd_kes_rate": "140.5"}, format="json").data["usd_kes_rate"], "140.50")

    def test_usd_price_uses_the_admin_rate(self):
        from cards.models import CardTemplate
        from wallet import region
        t = CardTemplate.objects.create(key="x", name="X", tagline="t", price_kes=1400, price_usd=None)
        self.staff.patch("/api/admin/site/", {"usd_kes_rate": "140"}, format="json")
        self.assertEqual(str(region.usd_price(t)), "10.00")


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
