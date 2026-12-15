from unittest import mock

from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from accounts.models import AdminEmail, User
from cards.models import SiteSettings


@override_settings(WELCOME_TOKENS=0, FRONTEND_URL="https://gigglesmail.com")
class AdminEmailTests(TestCase):
    def setUp(self):
        self.staff = User.objects.create_user("boss@x.com", "kadi-nzuri-2027", is_staff=True, display_name="Boss Person")
        self.a = User.objects.create_user("a@x.com", "kadi-nzuri-2027", display_name="Amani Kamau")
        self.b = User.objects.create_user("b@x.com", "kadi-nzuri-2027")
        self.gone = User.objects.create_user("gone@x.com", "kadi-nzuri-2027", is_active=False)
        s = SiteSettings.get(); s.support_email = "help@gigglesmail.com"; s.save()
        self.c = APIClient(); self.c.force_authenticate(self.staff)
        self.sent = []
        for p in (mock.patch("accounts.broadcast._spawn", lambda fn: fn()), mock.patch("accounts.broadcast.PAUSE", 0),
                  mock.patch("accounts.broadcast.deliver", lambda to, s, h, t, reply_to="": self.sent.append((to, s, h, t, reply_to)) or "")):
            p.start(); self.addCleanup(p.stop)

    def post(self, **kw):
        return self.c.post("/api/admin/emails/", {"subject": "Hello {name}", "message": "Hi {name},\n\nSee https://gigglesmail.com/designs <b>now</b>", **kw}, format="json")

    def test_everyone_gets_their_own_personal_copy_but_not_suspended_accounts(self):
        res = self.post(audience="all")
        self.assertEqual(res.status_code, 201, res.data)
        self.assertEqual(sorted(s[0] for s in self.sent), ["a@x.com", "b@x.com", "boss@x.com"])
        by = {s[0]: s for s in self.sent}
        self.assertEqual(by["a@x.com"][1], "Hello Amani")
        self.assertEqual(by["b@x.com"][1], "Hello there")
        self.assertEqual(by["a@x.com"][4], "help@gigglesmail.com")                     # replies go to the support address
        self.assertIn('<a href="https://gigglesmail.com/designs"', by["a@x.com"][2])  # links work
        self.assertIn("&lt;b&gt;now", by["a@x.com"][2]); self.assertNotIn("<b>now", by["a@x.com"][2])
        rec = AdminEmail.objects.get()
        self.assertEqual((rec.recipient_count, rec.sent_count, rec.failed_count, rec.finished), (3, 3, 0, True))

    def test_chosen_people_only(self):
        res = self.post(audience="selected", user_ids=[self.b.pk, self.gone.pk])
        self.assertEqual(res.status_code, 201)
        self.assertEqual([s[0] for s in self.sent], ["b@x.com"])

    def test_test_send_goes_to_the_admin_only(self):
        self.post(audience="test")
        self.assertEqual([s[0] for s in self.sent], ["boss@x.com"])

    def test_failures_are_counted(self):
        with mock.patch("accounts.broadcast.deliver", lambda *a, **k: "Brevo refused it (400): Sender not valid"):
            self.post(audience="selected", user_ids=[self.a.pk])
        rec = AdminEmail.objects.get()
        self.assertEqual((rec.sent_count, rec.failed_count), (0, 1))
        self.assertIn("Sender not valid", rec.last_error)
        self.assertIn("Sender not valid", self.c.get("/api/admin/emails/").data[0]["last_error"])

    def test_bad_requests_and_permissions(self):
        self.assertEqual(self.post(audience="selected", user_ids=[]).status_code, 400)
        self.assertEqual(self.post(audience="selected", user_ids=["x"]).status_code, 400)
        self.assertEqual(self.post(audience="nobody").status_code, 400)
        self.assertEqual(self.c.post("/api/admin/emails/", {"subject": "", "message": "x", "audience": "all"}, format="json").status_code, 400)
        self.assertEqual(self.sent, [])
        user = APIClient(); user.force_authenticate(self.a)
        self.assertEqual(user.post("/api/admin/emails/", {"subject": "s", "message": "m", "audience": "all"}, format="json").status_code, 403)
        self.assertEqual(APIClient().get("/api/admin/emails/").status_code, 401)
        self.assertEqual(self.sent, [])

    def test_history_lists_what_was_sent(self):
        self.post(audience="test")
        rows = self.c.get("/api/admin/emails/").data
        self.assertEqual(rows[0]["sent_by"], "boss@x.com"); self.assertEqual(rows[0]["sent_count"], 1)


class DeliverReasonTests(TestCase):
    """The reason a send failed is readable, so the admin can fix it."""

    @override_settings(BREVO_API_KEY="", BREVO_SENDER_EMAIL="")
    def test_not_set_up(self):
        from accounts.email import deliver
        self.assertIn("not set up", deliver("a@x.com", "s", "h", "t"))

    @override_settings(BREVO_API_KEY="k", BREVO_SENDER_EMAIL="hello@gigglesmail.com")
    def test_brevo_refusal_shows_brevos_message(self):
        from accounts.email import deliver
        res = mock.Mock(ok=False, status_code=400, text="x"); res.json.return_value = {"message": "Sender is not valid"}
        with mock.patch("accounts.email.requests.post", return_value=res):
            self.assertEqual(deliver("a@x.com", "s", "h", "t"), "Brevo refused it (400): Sender is not valid")
        with mock.patch("accounts.email.requests.post", return_value=mock.Mock(ok=True)):
            self.assertEqual(deliver("a@x.com", "s", "h", "t"), "")


class SenderTests(TestCase):
    """Passwords go out from the accounts sender, everything else from the support sender."""

    def _sender(self, kind=None, **settings_kw):
        from accounts.email import deliver
        with override_settings(BREVO_API_KEY="k", **settings_kw), mock.patch("accounts.email.requests.post") as post:
            post.return_value = mock.Mock(ok=True)
            deliver("a@x.com", "s", "h", "t", **({"kind": kind} if kind else {}))
            return post.call_args.kwargs["json"]["sender"]

    TWO = dict(BREVO_SENDER_EMAIL="support@gigglesmail.com", BREVO_SENDER_NAME="Giggles Mail",
               BREVO_ACCOUNTS_EMAIL="accounts@gigglesmail.com", BREVO_ACCOUNTS_NAME="Giggles Mail Accounts")

    def test_support_is_the_default(self):
        self.assertEqual(self._sender(**self.TWO), {"name": "Giggles Mail", "email": "support@gigglesmail.com"})

    def test_accounts_sender_used_for_accounts_mail(self):
        self.assertEqual(self._sender("accounts", **self.TWO), {"name": "Giggles Mail Accounts", "email": "accounts@gigglesmail.com"})

    def test_accounts_falls_back_to_support_when_not_set(self):
        s = self._sender("accounts", BREVO_SENDER_EMAIL="support@gigglesmail.com", BREVO_SENDER_NAME="Giggles Mail",
                         BREVO_ACCOUNTS_EMAIL="", BREVO_ACCOUNTS_NAME="")
        self.assertEqual(s, {"name": "Giggles Mail", "email": "support@gigglesmail.com"})

    def test_password_reset_uses_accounts_sender(self):
        from accounts.email import send_password_reset
        user = mock.Mock(email="u@x.com", display_name="U")
        with mock.patch("accounts.email.send_email", return_value=True) as send:
            send_password_reset(user, "https://gigglesmail.com/reset/x")
        self.assertEqual(send.call_args.kwargs["kind"], "accounts")



@override_settings(FRONTEND_URL="https://gigglesmail.com")
class BrandedTemplateTests(TestCase):
    """Every email carries the logo (a full web address, as email apps need) and stays safe against HTML in names/messages."""

    def test_broadcast_has_logo_footer_and_escapes_message(self):
        from accounts.broadcast import render
        user = mock.Mock(display_name="Ann Lee")
        subject, html, text = render("Hi {name}", "Hello {name}\n\n<script>x</script> https://gigglesmail.com", user, "s@x.com")
        self.assertIn("https://gigglesmail.com/brand/email-logo.png", html)
        self.assertIn('alt="Giggles mail"', html)
        self.assertIn("Hello Ann", html)
        self.assertNotIn("<script>", html)
        self.assertIn("&lt;script&gt;", html)
        self.assertIn("because you have a Giggles mail account", text)

    def test_password_reset_has_logo_and_button(self):
        from accounts.email import send_password_reset
        user = mock.Mock(email="u@x.com", display_name="<b>U</b>")
        with mock.patch("accounts.email.send_email", return_value=True) as send:
            send_password_reset(user, "https://gigglesmail.com/reset/a?b=1&c=2")
        html = send.call_args.args[2]
        self.assertIn("email-logo.png", html)
        self.assertIn("Choose a new password", html)
        self.assertNotIn("<b>U</b>", html)
        self.assertIn("&amp;c=2", html)
