from datetime import datetime, timedelta
from django.conf import settings
from django.utils import timezone


def _slot_start(day, slot):
    hour, minute = (int(part) for part in slot.split("-")[0].split(":"))
    return timezone.make_aware(datetime(day.year, day.month, day.day, hour, minute))


def available_slots(now=None):
    """[{"date": date, "slots": ["08:00-10:00", ...]}, ...] minus windows that start too soon."""
    now = timezone.localtime(now or timezone.now())
    earliest = now + timedelta(hours=settings.DELIVERY_LEAD_HOURS)
    options = []
    for offset in range(settings.DELIVERY_DAYS_AHEAD):
        day = (now + timedelta(days=offset)).date()
        slots = [s for s in settings.DELIVERY_SLOTS if _slot_start(day, s) >= earliest]
        if slots:
            options.append({"date": day, "slots": slots})
    return options


def is_slot_available(day, slot, now=None):
    return any(o["date"] == day and slot in o["slots"] for o in available_slots(now))