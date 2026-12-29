#!/usr/bin/env bash
# Smoke test against the prod-like stack. Usage: smoke.sh [domain]
# SMOKE_PRODUCT: text expected in SSR HTML (default: the home hero title, present even on an unseeded database)
# SMOKE_IMAGE:   path of a seeded image under /storage/ (optional)
set -euo pipefail
D="${1:-astex.localhost}"
PRODUCT="${SMOKE_PRODUCT:-Техника за работа}"
P="${HTTPS_PORT:-8443}"
C=(curl -fsSk --max-time 20 --resolve "$D:$P:127.0.0.1" --resolve "admin.$D:$P:127.0.0.1")

# Read the whole response before matching: `curl | grep -q` fails with curl error 23 when grep exits early on a big page.
echo "== SSR storefront"; HTML="$("${C[@]}" "https://$D:$P/")"; grep -qF "$PRODUCT" <<<"$HTML"
echo "== API health";     HEALTH="$("${C[@]}" "https://$D:$P/api/health")"; grep -qF '"status"' <<<"$HEALTH"
echo "== Admin /up";      "${C[@]}" "https://admin.$D:$P/up" >/dev/null
if [ -n "${SMOKE_IMAGE:-}" ]; then echo "== Storage image"; "${C[@]}" -o /dev/null "https://$D:$P/storage/$SMOKE_IMAGE"; fi
echo "Smoke test OK"
