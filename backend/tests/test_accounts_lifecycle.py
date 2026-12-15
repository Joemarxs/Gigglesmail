import re
from unittest import mock

from django.core import mail as djmail  # noqa: F401
from django.core.cache import cache
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from accounts.models import User
from cards.models import Card, CardTemplate
from wallet.models import Payment

PW = "kadi-nzuri-2027"


class AccountLifecycleTests(TestCase):
    def setUp(self):
        cache.clear()
        self.user = User.objects.create_user("amani@x.com", PW, display_name="Amani")
        self.staff = User.objects.create_user("boss@x.com", PW, is_staff=True)
        self.boss2 = User.objects.create_user("boss2@x.com", PW, is_staff=True)
        self.root = User.objects.create_superuser("root@x.com", PW)

    def as_user(self, u):
        c = APIClient()
        c.force_authenticate(u)
        return c

    # --- the person's own account ---
    def test_change_password(self):
        c = self.as_user(self.user)
        self.assertEqual(c.post("/api/auth/password/change/", {"current_password": "nope", "new_password": "fresh-pass-9"}, format="json").status_code, 400)
        self.assertEqual(c.post("/api/auth/password/change/", {"current_password": PW, "new_password": "12345678"}, format="json").status_code, 400)
        self.assertEqual(c.post("/api/auth/password/change/", {"current_password": PW, "new_password": "fresh-pass-9"}, format="json").status_code, 200)
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password("fresh-pass-9"))

    def test_delete_own_account_needs_the_password_and_removes_everything(self):
        c = self.as_user(self.user)
        self.assertEqual(c.post("/api/auth/account/delete/", {"password": "wrong"}, format="json").status_code, 400)
        self.assertTrue(User.objects.filter(pk=self.user.pk).exists())
        Payment.objects.create(user=self.user, label="Velvet Rose", amount=150)
        self.assertEqual(c.post("/api/auth/account/delete/", {"password": PW}, format="json").status_code, 204)
        self.assertFalse(User.objects.filter(pk=self.user.pk).exists())
        p = Payment.objects.get()            # the payment record is kept
        self.assertIsNone(p.user)
        self.assertEqual(p.user_email, "amani@x.com")

    def test_staff_cannot_delete_themselves_here(self):
        res = self.as_user(self.staff).post("/api/auth/account/delete/", {"password": PW}, format="json")
        self.assertEqual(res.status_code, 400)
        self.assertTrue(User.objects.filter(pk=self.staff.pk).exists())

    # --- forgot / reset ---
    def test_forgot_and_reset_password(self):
        sent = {}
        with mock.patch("accounts.email.send_email", side_effect=lambda to, subject, html, text, **k: sent.update(to=to, text=text, kind=k.get('kind')) or True):
            c = APIClient()
            known = c.post("/api/auth/password/forgot/", {"email": "Amani@x.com"}, format="json")
            unknown = c.post("/api/auth/password/forgot/", {"email": "nobody@x.com"}, format="json")
        self.assertEqual(known.status_code, 200)
        self.assertEqual(known.data, unknown.data)         # same answer either way
        self.assertEqual(sent["to"], "amani@x.com")        # and only one email went out
        m = re.search(r"uid=([^&\s]+)&token=([^\s]+)", sent["text"])
        uid, token = m.groups()
        c = APIClient()
        self.assertEqual(c.post("/api/auth/password/reset/", {"uid": uid, "token": "bad-token", "new_password": "fresh-pass-9"}, format="json").status_code, 400)
        self.assertEqual(c.post("/api/auth/password/reset/", {"uid": uid, "token": token, "new_password": "fresh-pass-9"}, format="json").status_code, 200)
        self.assertEqual(c.post("/api/auth/login/", {"email": "amani@x.com", "password": "fresh-pass-9"}, format="json").status_code, 200)
        # the link only works once
        self.assertEqual(c.post("/api/auth/password/reset/", {"uid": uid, "token": token, "new_password": "another-pass-7"}, format="json").status_code, 400)

    def test_no_reset_email_for_suspended_accounts(self):
        User.objects.filter(pk=self.user.pk).update(is_active=False)
        with mock.patch("accounts.email.send_email") as send:
            APIClient().post("/api/auth/password/forgot/", {"email": "amani@x.com"}, format="json")
        send.assert_not_called()

    def test_brevo_is_called_with_the_key(self):
        with override_settings(BREVO_API_KEY="k", BREVO_SENDER_EMAIL="hi@gigglesmail.test"), \
                mock.patch("accounts.email.requests.post") as post:
            post.return_value.ok = True
            APIClient().post("/api/auth/password/forgot/", {"email": "amani@x.com"}, format="json")
        args, kwargs = post.call_args
        self.assertEqual(args[0], "https://api.brevo.com/v3/smtp/email")
        self.assertEqual(kwargs["headers"]["api-key"], "k")
        self.assertEqual(kwargs["json"]["to"], [{"email": "amani@x.com"}])
        self.assertEqual(kwargs["json"]["sender"]["email"], "hi@gigglesmail.test")

    # --- admin: suspend and delete ---
    def test_suspended_user_cannot_log_in_and_is_told_why(self):
        c = self.as_user(self.staff)
        r = c.post(f"/api/admin/users/{self.user.id}/suspend/", {"suspended": True}, format="json")
        self.assertEqual(r.status_code, 200)
        self.assertFalse(r.data["is_active"])
        res = APIClient().post("/api/auth/login/", {"email": "amani@x.com", "password": PW}, format="json")
        self.assertEqual(res.status_code, 401)
        self.assertIn("suspended", res.data["detail"])
        wrong = APIClient().post("/api/auth/login/", {"email": "amani@x.com", "password": "wrong"}, format="json")
        self.assertNotIn("suspended", str(wrong.data))   # a wrong password learns nothing
        c.post(f"/api/admin/users/{self.user.id}/suspend/", {"suspended": False}, format="json")
        self.assertEqual(APIClient().post("/api/auth/login/", {"email": "amani@x.com", "password": PW}, format="json").status_code, 200)

    def test_suspending_cuts_off_a_session_that_is_already_open(self):
        from rest_framework_simplejwt.tokens import RefreshToken
        token = str(RefreshToken.for_user(self.user).access_token)
        c = APIClient()
        c.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
        self.assertEqual(c.get("/api/auth/me/").status_code, 200)
        self.as_user(self.staff).post(f"/api/admin/users/{self.user.id}/suspend/", {"suspended": True}, format="json")
        self.assertEqual(c.get("/api/auth/me/").status_code, 401)

    def test_admin_deletes_a_user_but_not_themselves_or_other_admins(self):
        c = self.as_user(self.staff)
        self.assertEqual(c.delete(f"/api/admin/users/{self.staff.id}/").status_code, 400)
        self.assertEqual(c.delete(f"/api/admin/users/{self.boss2.id}/").status_code, 403)
        self.assertEqual(c.post(f"/api/admin/users/{self.boss2.id}/suspend/", {"suspended": True}, format="json").status_code, 403)
        self.assertEqual(c.delete(f"/api/admin/users/{self.user.id}/").status_code, 204)
        self.assertFalse(User.objects.filter(pk=self.user.pk).exists())
        self.assertEqual(self.as_user(self.root).delete(f"/api/admin/users/{self.boss2.id}/").status_code, 204)

    def test_non_staff_cannot_suspend_or_delete(self):
        c = self.as_user(self.user)
        self.assertEqual(c.delete(f"/api/admin/users/{self.staff.id}/").status_code, 403)
        self.assertEqual(c.post(f"/api/admin/users/{self.staff.id}/suspend/", {}, format="json").status_code, 403)

    def test_suspended_filter_and_count(self):
        User.objects.filter(pk=self.user.pk).update(is_active=False)
        data = self.as_user(self.staff).get("/api/admin/users/?filter=suspended").data
        self.assertEqual([u["email"] for u in data["results"]], ["amani@x.com"])
        self.assertEqual(data["stats"]["suspended"], 1)

