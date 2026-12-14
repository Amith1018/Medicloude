#!/usr/bin/env bash
set -euo pipefail

mkdir -p /opt/medicloude/backend /var/log/medicloude

cd /opt/medicloude/backend
python3 -m venv .venv
source .venv/bin/activate
pip install --upgrade pip
pip install -r requirements.txt

if [ -f /opt/medicloude/backend/.env ]; then
  set -a
  # shellcheck disable=SC1091
  source /opt/medicloude/backend/.env
  set +a
fi

python manage.py collectstatic --noinput
python manage.py check

if [ -f /opt/medicloude/backend/.env ] || [ -n "${AWS_SECRETS_MANAGER_SECRET_ID:-}" ]; then
  python manage.py migrate --noinput
fi

chown -R www-data:www-data /opt/medicloude /var/log/medicloude
systemctl daemon-reload
