import logging

from django.apps import AppConfig
from django.core.management import call_command
from django.db.models.signals import post_migrate


def seed_if_empty(sender, **kwargs):
    """Every migrate: add starter designs that are missing, and the starter bundles and music only on a brand-new database
    (never overwrites or brings back what an admin renamed or deleted). A problem here, such as the music upload to R2,
    must never stop a deploy, so it is logged and skipped."""
    try:
        call_command("seed_dearly", missing_only=True, verbosity=0)
    except Exception:   # noqa: BLE001 - deliberately broad: seeding is a convenience, never a reason to fail migrate
        logging.getLogger("cards").exception("Starter data could not be added; the deploy continues. Run `python manage.py seed_dearly --missing-only` once storage is set up.")


class CardsConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "cards"

    def ready(self):
        post_migrate.connect(seed_if_empty, sender=self)
