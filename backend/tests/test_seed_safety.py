import io
from unittest import mock

from django.core.management import call_command
from django.test import TestCase

from cards.apps import seed_if_empty
from cards.models import MusicTrack
from wallet.models import TokenPackage


def seed(**kw):
    call_command("seed_dearly", stdout=io.StringIO(), **kw)


class SeedSafetyTests(TestCase):
    """Running migrate on every deploy must not undo what the admin changed, and must never fail the deploy."""

    def test_brand_new_database_gets_all_starter_bundles(self):
        seed(missing_only=True)
        self.assertEqual(TokenPackage.objects.count(), 3)

    def test_renamed_or_deleted_bundles_do_not_come_back(self):
        seed(missing_only=True)
        TokenPackage.objects.filter(name="Starter").delete()
        TokenPackage.objects.filter(name="Party pack").update(name="Big pack")
        seed(missing_only=True)
        self.assertEqual(sorted(TokenPackage.objects.values_list("name", flat=True)), ["Big pack", "Sweet spot"])

    def test_deleted_starter_track_does_not_come_back(self):
        seed(missing_only=True)
        n = MusicTrack.objects.count()
        if n:
            MusicTrack.objects.filter(title="Jingle Bells").delete()
            seed(missing_only=True)
            self.assertEqual(MusicTrack.objects.count(), n - 1)

    def test_a_seeding_problem_never_stops_migrate(self):
        with mock.patch("cards.apps.call_command", side_effect=RuntimeError("R2 unreachable")):
            with self.assertLogs("cards", level="ERROR"):
                seed_if_empty(sender=None)     # must not raise


class R2DomainTests(TestCase):
    """The media address works whether or not it was typed with https:// (a double scheme would break every image link)."""

    def _url(self, value):
        import importlib, os, sys
        env = dict(os.environ, DEBUG="false", SECRET_KEY="x" * 60, USE_R2="true", R2_ACCOUNT_ID="a", R2_BUCKET_NAME="b",
                   R2_ACCESS_KEY_ID="k", R2_SECRET_ACCESS_KEY="s", R2_PUBLIC_DOMAIN=value, ALLOWED_HOSTS="x",
                   FRONTEND_URL="https://x.com", BACKEND_PUBLIC_URL="https://api.x.com", CORS_ALLOWED_ORIGINS="https://x.com",
                   CSRF_TRUSTED_ORIGINS="https://x.com")
        with mock.patch.dict(os.environ, env, clear=True):
            sys.modules.pop("config._r2probe", None)
            spec = importlib.util.spec_from_file_location("config._r2probe", importlib.import_module("config.settings").__file__)
            mod = importlib.util.module_from_spec(spec)
            spec.loader.exec_module(mod)
        from storages.backends.s3 import S3Storage
        return S3Storage(**mod.STORAGES["default"]["OPTIONS"]).url("card/a.jpg")

    def test_with_and_without_https(self):
        for value in ("https://media.gigglesmail.com", "media.gigglesmail.com", "https://media.gigglesmail.com/"):
            self.assertEqual(self._url(value), "https://media.gigglesmail.com/card/a.jpg", value)


class VisitorIdentityTests(TestCase):
    """Rate limits must not be dodgeable by typing fake address headers."""

    def _ident(self, **meta):
        from rest_framework.request import Request
        from rest_framework.test import APIRequestFactory
        from rest_framework.throttling import BaseThrottle
        req = Request(APIRequestFactory().get("/", **meta))
        return BaseThrottle().get_ident(req)

    def test_fake_forwarded_entries_are_ignored(self):
        # Render's edge appends the real address last; whatever the visitor typed first is not trusted
        self.assertEqual(self._ident(HTTP_X_FORWARDED_FOR="1.1.1.1, 2.2.2.2, 9.9.9.9"), "9.9.9.9")

    def test_fake_cloudflare_header_is_ignored_unless_behind_cloudflare(self):
        self.assertEqual(self._ident(HTTP_CF_CONNECTING_IP="6.6.6.6", HTTP_X_FORWARDED_FOR="9.9.9.9"), "9.9.9.9")

    def test_cloudflare_header_used_when_proxied(self):
        from django.test import override_settings
        with override_settings(BEHIND_CLOUDFLARE=True):
            self.assertEqual(self._ident(HTTP_CF_CONNECTING_IP="5.5.5.5", HTTP_X_FORWARDED_FOR="9.9.9.9"), "5.5.5.5")

    def test_falls_back_to_socket_address(self):
        self.assertEqual(self._ident(REMOTE_ADDR="7.7.7.7"), "7.7.7.7")


class EnvTypoToleranceTests(TestCase):
    """A Render form is easy to mistype: https:// or a trailing slash must not lock every request out with a 400."""

    def _settings(self, **env):
        import importlib, os, sys
        base = dict(os.environ, DEBUG="false", SECRET_KEY="x" * 60, USE_R2="false", FRONTEND_URL="https://x.com",
                    BACKEND_PUBLIC_URL="https://api.x.com", **env)
        with mock.patch.dict(os.environ, base, clear=True):
            spec = importlib.util.spec_from_file_location("config._typoprobe", importlib.import_module("config.settings").__file__)
            mod = importlib.util.module_from_spec(spec)
            spec.loader.exec_module(mod)
        return mod

    def test_hosts_and_origins_are_cleaned(self):
        m = self._settings(ALLOWED_HOSTS=" https://api.gigglesmail.com/ , other.com", CORS_ALLOWED_ORIGINS="https://gigglesmail.com/",
                           CSRF_TRUSTED_ORIGINS="https://gigglesmail.com/,https://api.gigglesmail.com/")
        self.assertEqual(m.ALLOWED_HOSTS[:2], ["api.gigglesmail.com", "other.com"])
        self.assertEqual(m.CORS_ALLOWED_ORIGINS, ["https://gigglesmail.com"])
        self.assertEqual(m.CSRF_TRUSTED_ORIGINS, ["https://gigglesmail.com", "https://api.gigglesmail.com"])
