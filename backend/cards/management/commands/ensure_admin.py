"""Makes an existing account an admin. Used on hosts with no shell (Render's free plan).

Sign up on the site first (email or Google), then set ADMIN_EMAIL to that address and deploy. No password is stored anywhere."""
import os

from django.core.management.base import BaseCommand

from accounts.models import User


class Command(BaseCommand):
    help = "Give staff and superuser rights to the account whose email is in ADMIN_EMAIL (or --email)."

    def add_arguments(self, parser):
        parser.add_argument("--email", default=os.environ.get("ADMIN_EMAIL", ""))

    def handle(self, *args, email="", **options):
        email = (email or "").strip().lower()
        if not email:
            self.stdout.write("ADMIN_EMAIL is not set, so no admin was changed.")
            return
        user = User.objects.filter(email=email).first()
        if not user:
            self.stdout.write(f"No account for {email} yet. Sign up on the site with it, then deploy again.")
            return
        if user.is_staff and user.is_superuser:
            self.stdout.write(f"{email} is already an admin.")
            return
        user.is_staff = user.is_superuser = True
        user.save(update_fields=["is_staff", "is_superuser"])
        self.stdout.write(f"{email} is now an admin.")
