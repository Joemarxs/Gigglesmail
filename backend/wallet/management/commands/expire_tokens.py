from django.core.management.base import BaseCommand

from wallet.services import expire_all_due


class Command(BaseCommand):
    help = "Take expired tokens off everyone's wallet. Optional (wallets also catch up when opened); run daily from cron if you like."

    def handle(self, *args, **opts):
        self.stdout.write(f"Expired tokens for {expire_all_due()} wallet(s).")
