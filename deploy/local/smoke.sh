#!/usr/bin/env bash
# Smoke test against the prod-like stack. Usage: smoke.sh [domain]
# SMOKE_PRODUCT: text expected in SSR HTML (switch to a seeded product name once the catalog exists)
# SMOKE_IMAGE:   path of a seeded image under /storage/ (optional)
set -euo pipefail
D="${1:-astex.localhost}"
PRODUCT="${SMOKE_PRODUCT:-Начална страница}"
P="${HTTPS_PORT:-8443}"
C=(curl -fsSk --max-time 20 --resolve "$D:$P:127.0.0.1" --resolve "admin.$D:$P:127.0.0.1")

echo "== SSR storefront"; "${C[@]}" "https://$D:$P/" | grep -q "$PRODUCT"
echo "== API health";     "${C[@]}" "https://$D:$P/api/health" | grep -q '"status"'
echo "== Admin /up";      "${C[@]}" "https://admin.$D:$P/up" >/dev/null
if [ -n "${SMOKE_IMAGE:-}" ]; then echo "== Storage image"; "${C[@]}" -o /dev/null "https://$D:$P/storage/$SMOKE_IMAGE"; fi
echo "Smoke test OK"
