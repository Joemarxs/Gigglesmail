from unittest import mock

from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from accounts.models import User

CLIENT = "123-abc.apps.googleusercontent.com"
VERIFY = "accounts.views.verify_google_token"


@override_settings(GOOGLE_CLIENT_ID=CLIENT, WELCOME_TOKENS=2)
class GoogleSignInTests(TestCase):
    def setUp(self):
        from django.core.cache import cache
        cache.clear()          # the sign-in throttle counts across tests

    def post(self, info=None, error=None, credential="tok"):
        with mock.patch(VERIFY, side_effect=error, return_value=info) as v:
            res = APIClient().post("/api/auth/google/", {"credential": credential}, format="json")
        return res, v

    def test_new_person_is_signed_up_with_welcome_tokens_and_no_password(self):
        res, v = self.post({"email": "Zuri@Gmail.com", "email_verified": True, "name": "Zuri K"})
        self.assertEqual(res.status_code, 201, res.data)
        self.assertEqual(v.call_args.args, ("tok", CLIENT))
        user = User.objects.get(email="zuri@gmail.com")
        self.assertFalse(user.has_usable_password())
        self.assertEqual((user.display_name, res.data["user"]["token_balance"], res.data["user"]["has_password"]), ("Zuri K", 2, False))
        self.assertIn("access", res.data)

    def test_existing_account_with_same_email_is_logged_in_not_duplicated(self):
        User.objects.create_user("joe@x.com", "kadi-nzuri-2027", display_name="Joe")
        res, _ = self.post({"email": "joe@x.com", "email_verified": True, "name": "Someone Else"})
        self.assertEqual(res.status_code, 200)
        self.assertEqual(User.objects.filter(email="joe@x.com").count(), 1)
        self.assertEqual(res.data["user"]["display_name"], "Joe")
        self.assertTrue(res.data["user"]["has_password"])

    def test_unverified_email_bad_token_and_suspended_are_refused(self):
        self.assertEqual(self.post({"email": "a@x.com", "email_verified": False})[0].status_code, 401)
        self.assertEqual(self.post(error=ValueError("bad"))[0].status_code, 401)
        self.assertFalse(User.objects.filter(email="a@x.com").exists())
        User.objects.create_user("s@x.com", "kadi-nzuri-2027", is_active=False)
        res, _ = self.post({"email": "s@x.com", "email_verified": True})
        self.assertEqual(res.status_code, 403)
        self.assertIn("suspended", res.data["detail"])

    @override_settings(GOOGLE_CLIENT_ID="")
    def test_not_set_up(self):
        self.assertEqual(self.post({"email": "a@x.com", "email_verified": True})[0].status_code, 503)

    def test_site_info_exposes_the_client_id_and_google_only_people_can_delete_by_typing_their_email(self):
        self.assertEqual(APIClient().get("/api/site/").data["google_client_id"], CLIENT)
        res, _ = self.post({"email": "g@x.com", "email_verified": True, "name": "G"})
        c = APIClient(); c.credentials(HTTP_AUTHORIZATION=f"Bearer {res.data['access']}")
        self.assertEqual(c.post("/api/auth/account/delete/", {"confirm_email": "nope@x.com"}, format="json").status_code, 400)
        self.assertEqual(c.post("/api/auth/account/delete/", {"confirm_email": "G@x.com"}, format="json").status_code, 204)
        self.assertFalse(User.objects.filter(email="g@x.com").exists())
