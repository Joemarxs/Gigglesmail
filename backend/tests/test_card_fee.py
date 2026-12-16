from unittest import mock

from django.test import TestCase
from rest_framework.test import APIClient

from accounts.models import User
from cards.models import Card, CardDuration, CardTemplate, SiteSettings
from wallet.models import Payment

INIT = {"authorization_url": "https://paystack.test/x", "access_code": "a"}


class CardFeeTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        CardDuration.objects.all().delete()
        SiteSettings.objects.update_or_create(pk=1, defaults={"free_cards_per_account": 0, "usd_kes_rate": 100, "card_fee_percent": 4})
        cls.user = User.objects.create_user("w@x.com", "kadi-nzuri-2027")
        cls.t = CardTemplate.objects.create(key="wed", name="Wed", tagline="t", price_kes=700)
        cls.card = Card.objects.create(owner=cls.user, template=cls.t, title="c")
        cls.admin = User.objects.create_user("a@x.com", "kadi-nzuri-2027", is_staff=True, is_superuser=True)

    def pay(self, method=None, country="KE"):
        c = APIClient(); c.force_authenticate(self.user)
        body = {"card": self.card.slug}
        if method:
            body["method"] = method
        with mock.patch("wallet.paystack.initialize_transaction", return_value=INIT) as init:
            res = c.post("/api/wallet/payments/initialize/", body, format="json", HTTP_CF_IPCOUNTRY=country)
        return res, init

    def test_card_adds_the_percent_rounded_up(self):
        res, init = self.pay("card")
        self.assertEqual(res.status_code, 201)
        self.assertEqual(init.call_args.kwargs["amount_subunit"], 72800)       # 700 + 4% = 728
        self.assertEqual(init.call_args.kwargs["channels"], ["card"])
        p = Payment.objects.get()
        self.assertEqual((p.amount, p.fee), (728, 28))

    def test_mpesa_has_no_fee(self):
        res, init = self.pay("mobile_money")
        self.assertEqual(init.call_args.kwargs["amount_subunit"], 70000)
        self.assertEqual(init.call_args.kwargs["channels"], ["mobile_money"])
        self.assertEqual(Payment.objects.get().fee, 0)

    def test_abroad_is_card_only_whatever_is_asked(self):
        res, init = self.pay("mobile_money", country="GB")
        self.assertEqual(init.call_args.kwargs["channels"], ["card"])
        self.assertEqual(Payment.objects.get().fee, 28)

    def test_zero_percent_means_no_fee(self):
        SiteSettings.objects.filter(pk=1).update(card_fee_percent=0)
        res, init = self.pay("card")
        self.assertEqual(init.call_args.kwargs["amount_subunit"], 70000)

    def test_checkout_info_reports_the_fee_and_methods(self):
        c = APIClient(); c.force_authenticate(self.user)
        co = c.get(f"/api/cards/{self.card.slug}/", HTTP_CF_IPCOUNTRY="KE").data["checkout"]
        self.assertEqual((co["card_fee_percent"], co["card_fee"], co["methods"]), (4.0, 28, ["mobile_money", "card"]))

    def test_admin_sets_the_percent_and_bad_values_are_refused(self):
        c = APIClient(); c.force_authenticate(self.admin)
        ok = c.patch("/api/admin/site/", {"card_fee_percent": "3.5"}, format="json")
        self.assertEqual(ok.status_code, 200)
        self.assertEqual(SiteSettings.get().card_fee_percent, __import__("decimal").Decimal("3.50"))
        self.assertEqual(c.patch("/api/admin/site/", {"card_fee_percent": "-1"}, format="json").status_code, 400)
        self.assertEqual(c.patch("/api/admin/site/", {"card_fee_percent": "abc"}, format="json").status_code, 400)

    def test_no_choice_sent_offers_both_without_a_fee(self):
        res, init = self.pay(None)
        self.assertEqual(init.call_args.kwargs["channels"], ["mobile_money", "card"])
        self.assertEqual(init.call_args.kwargs["amount_subunit"], 70000)

    def test_badge_hidden_once_the_card_is_paid_for(self):
        self.card.status = Card.Status.PUBLISHED; self.card.save()
        c = APIClient()
        self.assertTrue(c.get(f"/api/public/cards/{self.card.slug}/?count=0").data["show_branding"])
        Payment.objects.create(user=self.user, card=self.card, amount=700, status="success")
        self.assertFalse(c.get(f"/api/public/cards/{self.card.slug}/?count=0").data["show_branding"])
