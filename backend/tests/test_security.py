import io

from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.test import SimpleTestCase, TestCase, override_settings
from rest_framework.test import APIClient

from accounts.models import User

PW = "kadi-nzuri-2027"


@override_settings(MEDIA_ROOT="/tmp/dearly-test-media")
class UploadSniffTests(TestCase):
    def setUp(self):
        from django.core.cache import cache
        cache.clear()
        self.c = APIClient(); self.c.force_authenticate(User.objects.create_user("u@x.com", PW))

    def up(self, name, data, kind="music", ctype="audio/mpeg"):
        return self.c.post("/api/media/", {"kind": kind, "file": SimpleUploadedFile(name, data, content_type=ctype)}, format="multipart")

    def test_audio_must_really_be_audio(self):
        self.assertEqual(self.up("song.mp3", b"<html><script>alert(1)</script></html>").status_code, 400)
        self.assertEqual(self.up("song.mp3", b"MZ\x90\x00 not audio").status_code, 400)
        for name, data in (("a.mp3", b"ID3\x03\x00rest"), ("b.mp3", b"\xff\xfbrest"), ("c.ogg", b"OggS\x00rest"),
                           ("d.wav", b"RIFF\x00\x00\x00\x00WAVErest"), ("e.m4a", b"\x00\x00\x00\x18ftypM4A rest")):
            self.assertEqual(self.up(name, data, ctype="audio/mpeg" if name.endswith("mp3") else {"c.ogg": "audio/ogg", "d.wav": "audio/wav", "e.m4a": "audio/mp4"}[name]).status_code, 201, name)


class SessionTests(TestCase):
    def setUp(self):
        from django.core.cache import cache
        cache.clear()
        self.user = User.objects.create_user("s@x.com", PW)

    def login(self):
        return APIClient().post("/api/auth/login/", {"email": "s@x.com", "password": PW}, format="json").data

    def refresh(self, token):
        return APIClient().post("/api/auth/refresh/", {"refresh": token}, format="json")

    def test_logout_cancels_the_refresh_token(self):
        t = self.login()
        self.assertEqual(self.refresh(t["refresh"]).status_code, 200)
        self.assertEqual(APIClient().post("/api/auth/logout/", {"refresh": t["refresh"]}, format="json").status_code, 204)
        self.assertEqual(self.refresh(t["refresh"]).status_code, 401)

    def test_changing_the_password_signs_out_other_devices_but_not_this_one(self):
        phone, laptop = self.login(), self.login()
        c = APIClient(); c.credentials(HTTP_AUTHORIZATION=f"Bearer {laptop['access']}")
        res = c.post("/api/auth/password/change/", {"current_password": PW, "new_password": "brand-new-pass-77"}, format="json")
        self.assertEqual(res.status_code, 200, res.data)
        self.assertEqual(self.refresh(phone["refresh"]).status_code, 401)
        self.assertEqual(self.refresh(laptop["refresh"]).status_code, 401)     # the old laptop token is cancelled too...
        self.assertEqual(self.refresh(res.data["refresh"]).status_code, 200)   # ...and the new one it was handed works

    def test_resetting_the_password_signs_everyone_out(self):
        from django.contrib.auth.tokens import default_token_generator
        from django.utils.encoding import force_bytes
        from django.utils.http import urlsafe_base64_encode
        t = self.login()
        self.user.refresh_from_db()      # logging in changed last_login, which is part of the reset token
        res = APIClient().post("/api/auth/password/reset/", {
            "uid": urlsafe_base64_encode(force_bytes(self.user.pk)), "token": default_token_generator.make_token(self.user),
            "new_password": "another-new-pass-88"}, format="json")
        self.assertEqual(res.status_code, 200, res.data)
        self.assertEqual(self.refresh(t["refresh"]).status_code, 401)


class ThrottleIdentityTests(SimpleTestCase):
    def test_visitor_is_told_apart_behind_cloudflare(self):
        from rest_framework.throttling import BaseThrottle
        from rest_framework.test import APIRequestFactory
        f = APIRequestFactory()
        ident = BaseThrottle().get_ident
        from django.test import override_settings
        with override_settings(BEHIND_CLOUDFLARE=True):
            self.assertEqual(ident(f.get("/", HTTP_CF_CONNECTING_IP="41.90.1.2", REMOTE_ADDR="172.70.0.1")), "41.90.1.2")
        # not proxied: the host's edge adds the real address last, so that is the one used
        self.assertEqual(ident(f.get("/", HTTP_X_FORWARDED_FOR="1.1.1.1, 8.8.8.8", REMOTE_ADDR="10.0.0.2")), "8.8.8.8")
        self.assertEqual(ident(f.get("/", REMOTE_ADDR="1.2.3.4")), "1.2.3.4")


class SettingsGuardTests(SimpleTestCase):
    def test_production_refuses_to_start_with_the_dev_secret_key(self):
        import os, subprocess, sys
        env = {**os.environ, "DEBUG": "false", "SECRET_KEY": "change-me-to-a-long-random-string"}
        out = subprocess.run([sys.executable, "-c", "import django,os;os.environ['DJANGO_SETTINGS_MODULE']='config.settings';django.setup()"],
                             env=env, capture_output=True, text=True, cwd=os.path.dirname(os.path.dirname(__file__)))
        self.assertNotEqual(out.returncode, 0)
        self.assertIn("SECRET_KEY", out.stderr)
        good = subprocess.run([sys.executable, "-c", "import django,os;os.environ['DJANGO_SETTINGS_MODULE']='config.settings';django.setup();from django.conf import settings as s;print(s.SESSION_COOKIE_SECURE, s.SECURE_HSTS_SECONDS>0, s.SECURE_SSL_REDIRECT)"],
                              env={**env, "SECRET_KEY": "x" * 60}, capture_output=True, text=True, cwd=os.path.dirname(os.path.dirname(__file__)))
        self.assertEqual(good.stdout.strip(), "True True True", good.stderr)
