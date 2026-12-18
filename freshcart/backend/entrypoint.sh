#!/bin/sh
set -e

python manage.py migrate --noinput

# Create the first admin from environment variables (skipped if it already exists).
if [ -n "$DJANGO_SUPERUSER_EMAIL" ] && [ -n "$DJANGO_SUPERUSER_PASSWORD" ]; then
  python manage.py createsuperuser --noinput --name "${DJANGO_SUPERUSER_NAME:-Admin}" 2>/dev/null \
    && echo "Created admin $DJANGO_SUPERUSER_EMAIL" || echo "Admin already exists, skipping."
fi

exec "$@"
