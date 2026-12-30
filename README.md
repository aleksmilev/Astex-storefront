# Astex-storefront
Bulgarian B2B IT e-commerce platform.

The static demo in `demo/` includes a simulated admin panel (`demo/admin/portal.html`, see `demo/admin/README.txt`). It is a visual reference only and is not deployed.

## Layout
- `api/` Laravel (API + Filament admin), `web/` Angular SSR
- `docker/` Dockerfiles, nginx template, PHP config
- `deploy/` production Compose, env examples, server scripts, local prod-like helpers
- `compose.dev.yaml`, `Makefile` local development

## Local development
```
make setup        # first time: api/.env, composer install, app key
make up
make fresh        # migrate + seed demo catalog
make test         # runs against a separate astex_test database
```
Storefront http://localhost:4200, admin http://localhost:8000/admin, mail http://localhost:8025.

## Accounts
Customers sign in with a cookie session (Sanctum SPA mode, `customer` guard). Admins use a separate session on the admin host.
- `make fresh` creates a verified dev customer in `local` only: `demo@astex.local` / `password`. Customers are never seeded elsewhere.
- Verification and password-reset emails land in Mailpit (http://localhost:8025). The links point to `FRONTEND_URL` (`api/.env`): `/api/auth/verify-email/…` redirects to `/profil?verified=1|0`, and the reset link opens `/nova-parola?token=…&email=…`.
- Cookie and CORS settings that must match the storefront origin: `FRONTEND_URL`, `SESSION_DOMAIN`, `SANCTUM_STATEFUL_DOMAINS` (see the comments in `api/.env.example`).
- A password change or reset ends the customer's sessions on other devices (`EnsureCustomerPasswordUnchanged`). Account responses carry `Cache-Control: no-store`.
- Expired reset tokens are pruned daily (`auth:clear-resets customers`). Account deletion and data export are handled by staff on request.

## Orders
Guests and signed-in customers check out at `/porachka` (`POST /api/checkout`, idempotent). The confirmation to the customer and the notification to `SHOP_NOTIFY_EMAIL` are queued mails: read them in Mailpit (http://localhost:8025) while a queue worker is running.
- Staff process orders in the admin under «Поръчки» (default filter «Нова», the badge counts new ones): status, shipment number, proforma, payment and an internal note, with history, audit and an optional status email to the customer. «Печат» opens the printable order; «Експорт CSV» downloads the current filtered list (`;`-separated, UTF-8 with BOM, opens in Excel).
- `make fresh` also creates 12 sample orders in `local` only (4 «Нова», some linked to the dev customer), via `DevOrdersSeeder`. They are never seeded elsewhere.
- Customers see only their own orders under `/profil/porachki`; internal fields (admin note, proforma, idempotency key) never leave the API.

## Visual editor
Admins edit site texts and images on the storefront itself. The editor is a lazy chunk that only a signed-in admin loads; guests and customers get `{admin: null}` from `GET /api/editor/session` and never download it.
- **Dev:** log in at http://localhost:8000/admin, then open http://localhost:4200. The admin cookie is shared because both are `localhost`. A toolbar appears on top, with a pencil on every editable block (top bar, logo, footer, hero, home sections, info pages). Category and product pencils open the Filament edit screen.
- **Preview:** «Потребителски изглед» (or `?preview=1`) hides the editor so you see the site as customers do; the floating «Админ панел» link (or `?preview=0`) brings it back.
- **Edit:** a text/image group opens a dialog (demo validation, image upload with alt text, replace confirmation). «Върни по подразбиране» removes the group's overrides (shared phone and email are reset from «Горна лента»). Info pages open a section editor with a live preview cleaned like the server cleans it. Every save is audited and bumps the content cache.
- **Session:** the editor follows the admin session (2 h idle, 12 h total). When it ends the editor shows «Сесията ви е изтекла…» and unloads; the session is re-checked when the tab regains focus (at most once a minute).
- **Limits:** only registry texts/images and info page sections are editable (`api/config/content.php`); new fields or pages are developer work. No version history besides the audit log. Uploaded images that are never saved are pruned daily (`content:prune-images`).
- **Production:** needs `SESSION_DOMAIN=.example.bg` and both hosts in `SANCTUM_STATEFUL_DOMAINS` (`deploy/api.env.example`). Hook conventions for templates: `web/src/app/features/editor/README.md`.

## Prod-like run (production images, production Compose, self-signed TLS)
```
make prodlike && make smoke    # https://astex.localhost:8443, https://admin.astex.localhost:8443
```
`deploy/local/ensure-env.sh` (called by `make prodlike`) creates the git-ignored `deploy/local/api.env` with random local secrets. The stack also starts Mailpit (http://127.0.0.1:8026, local only).

## End-to-end tests (Playwright, `e2e/`)
```
make e2e                              # resets the data (E2eSeeder), then runs every spec in the Playwright Docker image
make e2e ARGS="specs/05-cart.spec.ts"  # one spec; `CI=1 make e2e` = 2 workers, 1 retry like CI
```
Needs a running `make prodlike`. `E2eSeeder` wipes all tables, so it only runs with `E2E_SEEDING=true` and a `*.localhost` `APP_URL` (both set only in `deploy/local/api.env`). After changing storefront code rebuild both images (`ssr` and `nginx`, the latter holds the static files), then recreate the containers. The report is in `e2e/playwright-report/`.

## Deploys
Merge to `main` → CI → images pushed to GHCR (tag = short SHA) → manual approval in the `production` environment → `deploy/server/bin/deploy.sh TAG` on the server (healthcheck-gated, automatic container rollback).
Redeploy/rollback: run the `deploy` workflow with an existing tag.

**Never press Rebuild at the host, and never run `docker compose down -v` on the server** (deletes the database and uploads).

Server prerequisites: run `deploy/server/bootstrap.sh` as root. It installs the scripts, the nightly backup cron, the Cloudflare real-IP config and a firewall rule that lets only Cloudflare reach ports 80/443. Before the first deploy, `/opt/astex` also needs `.env`, `api.env` and `nginx/certs/origin.{pem,key}`; `deploy.sh` refuses to run without them.

Required GitHub setup: `production` environment with reviewers, secrets `DEPLOY_SSH_KEY`, `DEPLOY_HOST`, `DEPLOY_KNOWN_HOSTS`, variable `DOMAIN`.
