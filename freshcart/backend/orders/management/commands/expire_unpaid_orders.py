from django.conf import settings
from django.core.management.base import BaseCommand

from orders.services import expire_unpaid_orders


class Command(BaseCommand):
    help = (
        "Cancel online-payment orders that were never paid and release their stock. "
        "Schedule this every 5-10 minutes (cron, systemd timer, or your host's scheduler)."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--minutes", type=int, default=settings.UNPAID_ORDER_EXPIRY_MINUTES,
            help="Age after which an unpaid online order is cancelled.",
        )

    def handle(self, *args, **options):
        count = expire_unpaid_orders(options["minutes"])
        self.stdout.write(self.style.SUCCESS(f"Cancelled {count} unpaid order(s)."))
