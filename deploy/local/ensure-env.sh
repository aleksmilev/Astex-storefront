#!/usr/bin/env bash
# Creates deploy/local/api.env for the prod-like stack (laptop and CI) if it does not exist yet.
# Everything in it is local: a random APP_KEY and admin password, no real credentials.
set -euo pipefail
cd "$(dirname "$0")"
[ -f api.env ] && exit 0

key="base64:$(openssl rand -base64 32)"
pass="$(openssl rand -hex 12)"
cat > api.env <<ENV
APP_NAME=Astex
APP_ENV=production
APP_DEBUG=false
APP_KEY=$key
APP_URL=https://astex.localhost
ADMIN_DOMAIN=admin.astex.localhost
DB_CONNECTION=pgsql
DB_HOST=postgres
DB_PORT=5432
DB_DATABASE=astex
DB_USERNAME=astex
REDIS_HOST=redis
CACHE_STORE=redis
SESSION_DRIVER=redis
QUEUE_CONNECTION=redis
FILESYSTEM_DISK=public
SESSION_SECURE_COOKIE=true
SANCTUM_STATEFUL_DOMAINS=astex.localhost:8443,admin.astex.localhost:8443
LOG_CHANNEL=stderr
MAIL_MAILER=smtp
MAIL_HOST=mailpit
MAIL_PORT=1025
MAIL_FROM_ADDRESS=no-reply@astex.localhost
SHOP_NOTIFY_EMAIL=shop@astex.localhost
ADMIN_PATH=
SESSION_DOMAIN=.astex.localhost
ADMIN_SEED_EMAIL=admin@astex.localhost
ADMIN_SEED_NAME=Prodlike Admin
ADMIN_SEED_PASSWORD=$pass
FRONTEND_URL=https://astex.localhost:8443
E2E_SEEDING=true
PUBLIC_FORMS_PER_MINUTE=100
PUBLIC_FORMS_PER_DAY=1000
ENV
echo "Created deploy/local/api.env"
