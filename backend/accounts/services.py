import logging

from django.db import transaction

log = logging.getLogger("accounts")


def revoke_sessions(user):
    """Cancel every refresh token this person has, so every signed-in device has to log in again (within 30 minutes)."""
    from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken, OutstandingToken
    for token in OutstandingToken.objects.filter(user=user):
        BlacklistedToken.objects.get_or_create(token=token)


@transaction.atomic
def delete_user(user):
    """Remove an account for good: their cards, uploaded files, wallet and favourites.
    Payment records stay (without the link to the account) because they are financial records."""
    for asset in list(user.media.all()):
        try:
            asset.file.delete(save=False)      # also removes it from R2 when that is the storage
        except Exception as exc:               # a missing file must not stop the deletion
            log.warning("Could not remove file %s: %s", asset.file.name, exc)
    user.delete()
