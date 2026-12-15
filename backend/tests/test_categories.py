from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from accounts.models import User
from cards.models import CardTemplate, Category


@override_settings(WELCOME_TOKENS=0)
class CategoryTests(TestCase):
    def setUp(self):
        CardTemplate.objects.all().delete()      # a fresh database already holds the starter designs
    def staff(self):
        c = APIClient()
        c.force_authenticate(User.objects.create_user("s@x.com", "kadi-nzuri-2027", is_staff=True))
        return c

    def test_starter_categories_come_with_the_database(self):
        slugs = list(Category.objects.values_list("slug", flat=True))
        self.assertEqual(slugs[:3], ["birthday", "love", "flowers"])
        self.assertEqual(len(slugs), 10)

    def test_staff_only(self):
        u = APIClient()
        u.force_authenticate(User.objects.create_user("u@x.com", "kadi-nzuri-2027"))
        self.assertEqual(u.get("/api/admin/categories/").status_code, 403)
        self.assertEqual(u.post("/api/admin/categories/", {"name": "Pets"}, format="json").status_code, 403)
        self.assertEqual(APIClient().get("/api/admin/categories/").status_code, 401)

    def test_add_rename_and_unique_names(self):
        c = self.staff()
        r = c.post("/api/admin/categories/", {"name": "  Baby   Shower "}, format="json")
        self.assertEqual(r.status_code, 201)
        self.assertEqual((r.data["name"], r.data["slug"]), ("Baby Shower", "baby-shower"))
        self.assertEqual(c.post("/api/admin/categories/", {"name": "baby shower"}, format="json").status_code, 400)
        self.assertEqual(c.post("/api/admin/categories/", {"name": "   "}, format="json").status_code, 400)
        r2 = c.patch(f"/api/admin/categories/{r.data['id']}/", {"name": "Baby showers", "slug": "hack"}, format="json")
        self.assertEqual((r2.data["name"], r2.data["slug"]), ("Baby showers", "baby-shower"))   # the slug never changes

    def test_new_ones_go_to_the_end_and_can_be_reordered(self):
        c = self.staff()
        new = c.post("/api/admin/categories/", {"name": "Pets"}, format="json").data
        self.assertEqual(c.get("/api/admin/categories/").data[-1]["slug"], "pets")
        ids = [x["id"] for x in c.get("/api/admin/categories/").data]
        rows = c.post("/api/admin/categories/order/", {"ids": [new["id"]] + [i for i in ids if i != new["id"]]}, format="json").data
        self.assertEqual(rows[0]["slug"], "pets")
        self.assertEqual(c.post("/api/admin/categories/order/", {"ids": "x"}, format="json").status_code, 400)

    def test_public_buttons_only_show_categories_that_have_shown_designs(self):
        CardTemplate.objects.create(key="a", name="A", tagline="t", category="birthday", token_cost=2)
        CardTemplate.objects.create(key="b", name="B", tagline="t", category="love", token_cost=2, is_active=False)
        CardTemplate.objects.create(key="c", name="C", tagline="t", category="wedding", token_cost=2)
        Category.objects.filter(slug="wedding").update(is_active=False)
        names = [x["slug"] for x in APIClient().get("/api/categories/").data]
        self.assertEqual(names, ["birthday"])          # love has only a hidden design, wedding is switched off

    def test_a_card_can_be_moved_to_a_category_that_exists(self):
        CardTemplate.objects.create(key="a", name="A", tagline="t", category="birthday", token_cost=2)
        c = self.staff()
        self.assertEqual(c.patch("/api/admin/templates/a/", {"category": "love"}, format="json").data["category"], "love")
        bad = c.patch("/api/admin/templates/a/", {"category": "nope"}, format="json")
        self.assertEqual(bad.status_code, 400)
        self.assertEqual(c.patch("/api/admin/templates/a/", {"category": ""}, format="json").data["category"], "")

    def test_template_list_carries_the_category_name(self):
        CardTemplate.objects.create(key="a", name="A", tagline="t", category="love", token_cost=2)
        self.assertEqual(APIClient().get("/api/templates/").data[0]["category_name"], "Love")

    def test_deleting_a_category_keeps_its_cards_uncategorised(self):
        CardTemplate.objects.create(key="a", name="A", tagline="t", category="flowers", token_cost=2)
        c = self.staff()
        pk = Category.objects.get(slug="flowers").pk
        self.assertEqual(c.delete(f"/api/admin/categories/{pk}/").data["uncategorised"], 1)
        self.assertEqual(CardTemplate.objects.get(key="a").category, "")
        self.assertEqual(APIClient().get("/api/templates/").data[0]["category_name"], "")

    def test_sync_leaves_a_card_uncategorised_when_its_category_does_not_exist(self):
        pack = {"key": "p1", "name": "P", "category": "ghost", "token_cost": 3, "accent": "#B5692E", "paper": "#E9E6E0", "tagline": "x"}
        r = self.staff().post("/api/admin/templates/sync/", {"templates": [pack, {**pack, "key": "p2", "category": "love"}]}, format="json")
        self.assertEqual(r.data["created"], ["p1", "p2"])
        self.assertEqual(CardTemplate.objects.get(key="p1").category, "")
        self.assertEqual(CardTemplate.objects.get(key="p2").category, "love")


@override_settings(WELCOME_TOKENS=0)
class SeedCategoryTests(TestCase):
    def test_reseeding_never_brings_back_a_deleted_category(self):
        from django.core.management import call_command
        Category.objects.filter(slug="birthday").delete()
        CardTemplate.objects.filter(key="birthday-cake").delete()
        call_command("seed_dearly", missing_only=True, verbosity=0)
        call_command("seed_dearly", missing_only=True, verbosity=0)       # twice: the starter list is not used up by the first run
        self.assertFalse(Category.objects.filter(slug="birthday").exists())
        self.assertEqual(CardTemplate.objects.get(key="birthday-cake").category, "")
        self.assertEqual(CardTemplate.objects.get(key="velvet-rose").category, "love")


class MapCardsMigrationTests(TestCase):
    def test_mapping_fills_only_blank_or_missing(self):
        import importlib
        mig = importlib.import_module("cards.migrations.0016_map_cards_to_categories")
        from django.apps import apps as real_apps
        CardTemplate.objects.all().delete()
        Category.objects.all().delete()
        Category.objects.create(name="Playful", slug="playful")
        Category.objects.create(name="Love", slug="love")
        base = dict(name="x", token_cost=1, accent="#112233")
        CardTemplate.objects.create(key="gift-box", category="surprise", **base)   # gone category -> fill
        CardTemplate.objects.create(key="scratch-keep", category="", **base)      # blank -> fill
        CardTemplate.objects.create(key="music-box", category="playful", **base)  # admin choice stays
        CardTemplate.objects.create(key="golden-hour", category="", **base)       # target missing -> unchanged
        mig.forward(real_apps, None)
        got = dict(CardTemplate.objects.values_list("key", "category"))
        self.assertEqual(got["gift-box"], "playful")
        self.assertEqual(got["scratch-keep"], "playful")
        self.assertEqual(got["music-box"], "playful")
        self.assertEqual(got["golden-hour"], "")


class MultiCategoryTests(TestCase):
    def setUp(self):
        CardTemplate.objects.all().delete()
        Category.objects.all().delete()
        self.birthday = Category.objects.create(name="Birthday", slug="birthday", sort_order=1)
        self.love = Category.objects.create(name="Love", slug="love", sort_order=2)
        self.card = CardTemplate.objects.create(key="both", name="Both", token_cost=1, accent="#112233", category="birthday", extra_categories=["love", "birthday", "love"])
        staff = User.objects.create_user("s@x.com", "kadi-nzuri-2027", is_staff=True)
        self.staff = APIClient(); self.staff.force_authenticate(staff)

    def test_card_counts_and_public_list_under_every_category(self):
        self.assertEqual(self.card.category_slugs, ["birthday", "love"])
        cats = {c["slug"]: c["count"] for c in APIClient().get("/api/categories/").data}
        self.assertEqual(cats, {"birthday": 1, "love": 1})
        data = APIClient().get("/api/templates/").data
        row = (data["results"] if isinstance(data, dict) else data)[0]
        self.assertEqual(row["categories"], ["birthday", "love"])

    def test_admin_sets_extras_and_rejects_unknown(self):
        ok = self.staff.patch("/api/admin/templates/both/", {"extra_categories": ["love"]}, format="json")
        self.assertEqual(ok.status_code, 200)
        self.assertEqual(ok.data["extra_categories"], ["love"])
        bad = self.staff.patch("/api/admin/templates/both/", {"extra_categories": ["nope"]}, format="json")
        self.assertEqual(bad.status_code, 400)

    def test_deleting_the_main_category_promotes_the_next(self):
        self.staff.delete(f"/api/admin/categories/{self.birthday.id}/")
        self.card.refresh_from_db()
        self.assertEqual(self.card.category, "love")
        self.assertEqual(self.card.category_slugs, ["love"])
