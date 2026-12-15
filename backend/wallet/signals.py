from django.conf import settings
from django.db.models.signals import post_save
from django.dispatch import receiver

from .services import grant_welcome_tokens


@receiver(post_save, sender=settings.AUTH_USER_MODEL)
def create_wallet(sender, instance, created, **kwargs):
    if created:
        grant_welcome_tokens(instance)
