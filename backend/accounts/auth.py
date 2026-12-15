from datetime import timedelta

from django.utils import timezone
from rest_framework_simplejwt.authentication import JWTAuthentication

SEEN_EVERY = timedelta(minutes=2)


class SeenJWTAuthentication(JWTAuthentication):
    """Normal JWT sign-in that also notes when the person was last active (at most once every two minutes)."""

    def authenticate(self, request):
        result = super().authenticate(request)
        if result:
            user = result[0]
            now = timezone.now()
            if not user.last_seen or now - user.last_seen > SEEN_EVERY:
                type(user).objects.filter(pk=user.pk).update(last_seen=now)
                user.last_seen = now
        return result
