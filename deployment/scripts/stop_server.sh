#!/usr/bin/env bash
set -euo pipefail

if systemctl is-active --quiet medicloude-gunicorn; then
  systemctl stop medicloude-gunicorn
fi
