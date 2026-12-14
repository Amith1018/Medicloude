#!/usr/bin/env bash
set -euo pipefail

systemctl enable medicloude-gunicorn
systemctl restart medicloude-gunicorn
nginx -t
systemctl enable nginx
systemctl restart nginx
