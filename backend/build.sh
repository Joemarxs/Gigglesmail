#!/usr/bin/env bash
# Render build step: install, collect static files, update the database, (optionally) promote ADMIN_EMAIL to admin.
set -o errexit
pip install --upgrade pip
pip install -r requirements.txt
python manage.py collectstatic --noinput
python manage.py migrate --noinput
python manage.py ensure_admin
