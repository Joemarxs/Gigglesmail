from django.core.management.base import BaseCommand

from wallet import paystack
from wallet.models import Payment
from wallet.services import settle_payment


class Command(BaseCommand):
    help = "Ask Paystack about every payment still marked pending and put the paid cards live. Safe to run any time."

    def handle(self, *args, **options):
        done = 0
        for p in Payment.objects.filter(status=Payment.Status.PENDING, credited=False):
            try:
                settle_payment(p.reference, paystack.verify_transaction(p.reference))
            except Exception as exc:  # keep going: one bad reference must not stop the rest
                self.stderr.write(f"{p.reference}: {exc}")
                continue
            p.refresh_from_db()
            if p.credited:
                done += 1
                self.stdout.write(f"{p.reference}: card is live")
        self.stdout.write(f"{done} card(s) put live.")
