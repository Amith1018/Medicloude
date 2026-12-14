#!/usr/bin/env bash
set -euo pipefail

for i in {1..10}; do
  if curl -fsS http://127.0.0.1/health | grep -q '"healthy"'; then
    echo "MediCloude health check passed"
    exit 0
  fi
  sleep 2
done

echo "MediCloude health check failed" >&2
exit 1
