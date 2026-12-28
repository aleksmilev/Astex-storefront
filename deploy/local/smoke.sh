#!/usr/bin/env bash
# Smoke test against the prod-like stack. Usage: smoke.sh [domain]
# SMOKE_PRODUCT: text expected in SSR HTML (default: a seeded demo product name)
# SMOKE_IMAGE:   path of a seeded image under /storage/ (optional)
set -euo pipefail
D="${1:-astex.localhost}"
PRODUCT="${SMOKE_PRODUCT:-ThinkPad E16}"
C=(curl -fsSk --max-time 20 --resolve "$D:443:127.0.0.1" --resolve "admin.$D:443:127.0.0.1")

echo "== SSR storefront"; "${C[@]}" "https://$D/" | grep -q "$PRODUCT"
echo "== API health";     "${C[@]}" "https://$D/api/health" | grep -q '"status"'
echo "== Admin login";    "${C[@]}" "https://admin.$D/login" >/dev/null
echo "== Admin /up";      "${C[@]}" "https://admin.$D/up" >/dev/null
if [ -n "${SMOKE_IMAGE:-}" ]; then echo "== Storage image"; "${C[@]}" -o /dev/null "https://$D/storage/$SMOKE_IMAGE"; fi
echo "Smoke test OK"
