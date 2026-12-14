from django.core.management.base import BaseCommand
from apps.accounts.services import AuthService


class Command(BaseCommand):
    help = "Create the initial Super Admin account securely via CLI."

    def add_arguments(self, parser):
        parser.add_argument("--email", required=True)
        parser.add_argument("--password", required=True)
        parser.add_argument("--full-name", default="Platform Super Admin")

    def handle(self, *args, **options):
        user = AuthService.bootstrap_super_admin(
            email=options["email"],
            password=options["password"],
            full_name=options["full_name"],
        )
        self.stdout.write(self.style.SUCCESS(f"Super Admin created: {user.email} (id={user.id})"))
