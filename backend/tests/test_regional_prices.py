from decimal import Decimal
from unittest import mock

from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from accounts.models import User
from wallet.models import Payment, TokenPackage


@override_settings(USD_KES_RATE=100)
class RegionalPriceTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.user = User.objects.create_user("zuri@x.com", "kadi-nzuri-2027")
        cls.pack = TokenPackage.objects.create(name="Starter", tokens=5, price=250, price_usd=Decimal("1.99"))
        cls.plain = TokenPackage.objects.create(name="Plain", tokens=15, price=500, sort_order=2)  # no USD set

    def get(self, path, **headers):
        c = APIClient()
        return c.get(path, **headers)

    def test_kenya_sees_kes(self):
        row = self.get("/api/wallet/packages/", HTTP_CF_IPCOUNTRY="KE").data[0]
        self.assertEqual((row["display_price"], row["display_currency"]), (250, "KES"))
        self.assertEqual((row["price"], row["currency"]), (250, "KES"))

    def test_abroad_sees_usd_but_charge_stays_kes(self):
        row = self.get("/api/wallet/packages/", HTTP_CF_IPCOUNTRY="GB").data[0]
        self.assertEqual((row["display_price"], row["display_currency"]), (1.99, "USD"))
        self.assertEqual((row["price"], row["currency"]), (250, "KES"))

    def test_missing_usd_price_is_worked_out_from_the_rate(self):
        row = next(r for r in self.get("/api/wallet/packages/", HTTP_CF_IPCOUNTRY="US").data if r["name"] == "Plain")
        self.assertEqual((row["display_price"], row["display_currency"]), (5.0, "USD"))

    def test_timezone_is_the_fallback_when_the_host_sends_no_country(self):
        self.assertEqual(self.get("/api/wallet/region/", HTTP_X_TIMEZONE="Africa/Nairobi").data["currency"], "KES")
        self.assertEqual(self.get("/api/wallet/region/", HTTP_X_TIMEZONE="Europe/London").data["currency"], "USD")
        self.assertEqual(self.get("/api/wallet/region/").data["currency"], "USD")
        # a real country header beats the time zone
        self.assertEqual(self.get("/api/wallet/region/", HTTP_CF_IPCOUNTRY="KE", HTTP_X_TIMEZONE="Europe/London").data["currency"], "KES")

    def test_foreign_buyer_is_charged_in_kes_and_we_remember_what_they_saw(self):
        c = APIClient()
        c.force_authenticate(self.user)
        with mock.patch("wallet.paystack.initialize_transaction",
                        return_value={"authorization_url": "https://paystack.test/x", "access_code": "a"}) as init:
            res = c.post("/api/wallet/payments/initialize/", {"package_id": self.pack.id}, format="json", HTTP_CF_IPCOUNTRY="DE")
        self.assertEqual(res.status_code, 201)
        self.assertEqual(init.call_args.kwargs["currency"], "KES")
        self.assertEqual(init.call_args.kwargs["amount_subunit"], 25000)
        p = Payment.objects.get()
        self.assertEqual((p.amount, p.currency, p.shown_amount, p.shown_currency, p.country), (250, "KES", Decimal("1.99"), "USD", "DE"))

    def test_kenyan_buyer_records_no_conversion(self):
        c = APIClient()
        c.force_authenticate(self.user)
        with mock.patch("wallet.paystack.initialize_transaction", return_value={"authorization_url": "https://paystack.test/x"}):
            c.post("/api/wallet/payments/initialize/", {"package_id": self.pack.id}, format="json", HTTP_CF_IPCOUNTRY="KE")
        p = Payment.objects.get()
        self.assertEqual((p.shown_currency, p.shown_amount, p.country), ("", None, "KE"))

    def test_admin_can_set_the_usd_price_of_a_bundle(self):
        staff = User.objects.create_user("boss@x.com", "kadi-nzuri-2027", is_staff=True)
        c = APIClient()
        c.force_authenticate(staff)
        res = c.patch(f"/api/admin/bundles/{self.plain.id}/", {"price_usd": "4.50"}, format="json")
        self.assertEqual(res.status_code, 200, res.data)
        self.assertEqual(res.data["price_usd"], "4.50")
        row = next(r for r in self.get("/api/wallet/packages/", HTTP_CF_IPCOUNTRY="US").data if r["name"] == "Plain")
        self.assertEqual(row["display_price"], 4.5)


class PaymentChannelTests(TestCase):
    """M-Pesa and mobile money only for Kenya; everyone else gets card payments."""

    @classmethod
    def setUpTestData(cls):
        cls.user = User.objects.create_user("c@x.com", "kadi-nzuri-2027")
        cls.pack = TokenPackage.objects.create(name="Starter", tokens=5, price=250)

    def channels_for(self, **headers):
        c = APIClient()
        c.force_authenticate(self.user)
        with mock.patch("wallet.paystack.initialize_transaction", return_value={"authorization_url": "https://p.test/x", "access_code": "a"}) as init:
            c.post("/api/wallet/payments/initialize/", {"package_id": self.pack.id}, format="json", **headers)
        return init.call_args.kwargs["channels"]

    def test_kenya_gets_mobile_money_and_card(self):
        self.assertEqual(self.channels_for(HTTP_CF_IPCOUNTRY="KE"), ["mobile_money", "card"])

    def test_everywhere_else_gets_card_only(self):
        self.assertEqual(self.channels_for(HTTP_CF_IPCOUNTRY="GB"), ["card"])
        self.assertEqual(self.channels_for(HTTP_X_TIMEZONE="Europe/Paris"), ["card"])
        self.assertEqual(self.channels_for(), ["card"])      # unknown country is treated like abroad, as the prices are
