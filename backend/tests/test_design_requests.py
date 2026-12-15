import io
from unittest import mock

from django.core.management import call_command
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from accounts.models import User
from cards.models import CustomDesignRequest, SiteSettings

BODY = {"occasion": "Wedding invitation", "recipient_name": "Amani & Zawadi", "brief": "Soft green, <b>gold</b> lettering.",
        "needed_by": None, "budget": "$50", "contact": "@amani_designs"}


@override_settings(WELCOME_TOKENS=0, FRONTEND_URL="https://gigglesmail.com")
class DesignRequestTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_dearly", stdout=io.StringIO())

    def setUp(self):
        self.user = User.objects.create_user("c@x.com", "kadi-nzuri-2027", display_name="Wanjiru")
        self.client_ = APIClient()
        self.client_.force_authenticate(self.user)
        self.sent = []
        patches = [mock.patch("cards.notify._spawn", lambda fn: fn()),
                   mock.patch("cards.notify.send_email", lambda to, s, h, t: self.sent.append((to, s, h, t)) or True)]
        for p in patches:
            p.start(); self.addCleanup(p.stop)

    def test_request_is_saved_and_the_admin_is_emailed(self):
        s = SiteSettings.get(); s.support_email = "boss@gigglesmail.com"; s.save()
        res = self.client_.post("/api/design-requests/", BODY, format="json")
        self.assertEqual(res.status_code, 201, res.data)
        self.assertEqual(CustomDesignRequest.objects.get().contact, "@amani_designs")
        self.assertEqual(len(self.sent), 1)
        to, subject, html, text = self.sent[0]
        self.assertEqual(to, "boss@gigglesmail.com")
        self.assertIn("Wedding invitation", subject)
        self.assertIn("@amani_designs", text)
        self.assertIn("&lt;b&gt;gold", html)           # the customer's words are escaped in the email
        self.assertNotIn("<b>gold", html)
        self.assertIn("https://gigglesmail.com/admin", text)

    def test_no_support_email_means_no_mail_but_the_request_is_still_saved(self):
        SiteSettings.get()
        res = self.client_.post("/api/design-requests/", BODY, format="json")
        self.assertEqual(res.status_code, 201)
        self.assertEqual(self.sent, [])

    def test_contact_is_required_and_cleaned(self):
        bad = self.client_.post("/api/design-requests/", {**BODY, "contact": "  "}, format="json")
        self.assertEqual(bad.status_code, 400)
        ok = self.client_.post("/api/design-requests/", {**BODY, "contact": "  +254   712 345 678 "}, format="json")
        self.assertEqual(ok.data["contact"], "+254 712 345 678")

    def test_admin_sees_requests_and_updates_them_customer_cannot(self):
        self.client_.post("/api/design-requests/", BODY, format="json")
        rid = CustomDesignRequest.objects.get().pk
        self.assertEqual(self.client_.get("/api/admin/requests/").status_code, 403)
        staff = APIClient(); staff.force_authenticate(User.objects.create_user("s@x.com", "kadi-nzuri-2027", is_staff=True))
        rows = staff.get("/api/admin/requests/").data
        self.assertEqual(rows[0]["owner_email"], "c@x.com")
        self.assertEqual(rows[0]["contact"], "@amani_designs")
        res = staff.patch(f"/api/admin/requests/{rid}/", {"status": "quoted", "quote_amount": 4500, "admin_notes": "called", "contact": "hacked"}, format="json")
        self.assertEqual(res.status_code, 200)
        r = CustomDesignRequest.objects.get()
        self.assertEqual((r.status, r.quote_amount, r.admin_notes, r.contact), ("quoted", 4500, "called", "@amani_designs"))
        self.assertEqual(staff.patch(f"/api/admin/requests/{rid}/", {"status": "nonsense"}, format="json").status_code, 400)
        # the customer sees the status and quote but never the admin's private notes
        mine = self.client_.get("/api/design-requests/").data[0]
        self.assertEqual(mine["status"], "quoted"); self.assertNotIn("admin_notes", mine)
