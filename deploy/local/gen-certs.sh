#!/usr/bin/env bash
# Self-signed certificate + empty placeholders for the prod-like local stack.
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p certs extra
: > cloudflare-realip.conf
[ -f certs/origin.pem ] && exit 0
openssl req -x509 -nodes -newkey rsa:2048 -days 825 \
  -keyout certs/origin.key -out certs/origin.pem \
  -subj "/CN=astex.localhost" \
  -addext "subjectAltName=DNS:astex.localhost,DNS:www.astex.localhost,DNS:admin.astex.localhost"
