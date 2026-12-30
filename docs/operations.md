# Astex operations

How to run, watch and repair the production stack. The infrastructure plan (`temp/infrastructure-implementation-plan.md`) explains why the server is set up this way; the deploy scripts live in `deploy/server/`. The launch checklist (`docs/launch-checklist.md`) is the one-off list for going live.

## Deploy and rollback

- Merge to `main` → CI builds images tagged with the short SHA → manual approval in the GitHub `production` environment → `deploy/server/bin/deploy.sh TAG` on the server.
- `deploy.sh` is healthcheck-gated: if the new containers are not healthy it rolls back to the previous tag by itself.
- **Manual rollback:** run the `deploy` workflow again with an older tag. Database migrations are not reversed, so keep migrations backwards compatible for one release.
- Server prerequisites, the backup cron and the Cloudflare firewall rules: see `README.md` (Deploys) and `deploy/server/bootstrap.sh`.

## First deploy only: seed the starting data

Production data is never reseeded after launch. On the very first deploy, after `deploy.sh`:

```bash
cd /opt/astex
docker compose run --rm --user www-data php php artisan db:seed --class=ProductionSeeder --force
```

Run it as `www-data`: the uploads volume is shared with php-fpm, and files created by root could not be replaced by the admin later. `ProductionSeeder` loads categories, attributes, the starting catalog and packs, info pages, home content and the first admin (from `ADMIN_SEED_EMAIL`, `ADMIN_SEED_NAME`, `ADMIN_SEED_PASSWORD` in `api.env`; checked before anything is written). It never creates customers, orders or inquiries, and it refuses to run if any product exists (the run then changes nothing). Remove `ADMIN_SEED_PASSWORD` from `api.env` afterwards.

## Monitoring

| What | Where | Notes |
|---|---|---|
| Uptime | UptimeRobot / Better Stack | `https://DOMAIN/` (expects a product name in the HTML), `https://DOMAIN/api/health`, `https://admin.DOMAIN/up`. Send the basic-auth header until launch. |
| Backup heartbeat | `HEARTBEAT_URL` in `/root/.astex-backup.env` | A missed night raises an alert. |
| Errors | Sentry | Two projects: Laravel (`SENTRY_LARAVEL_DSN` in `api.env`) and Angular (`SENTRY_DSN_WEB` in `/opt/astex/.env`). |
| Failed queue jobs | daily e-mail + `queue:failed` | See below. |

### Sentry

- Both DSNs are optional. Empty DSN = Sentry is off and nothing is sent (dev, CI and prodlike run that way).
- The release of every event is the image tag (`SENTRY_RELEASE=$TAG` in `deploy/compose.yaml`), so each deploy is a separate release.
- The environment name is `APP_ENV` for Laravel.
- Laravel sends no personal data (`send_default_pii=false`, SQL bindings off) and additionally masks `password`, `password_confirmation`, `current_password`, `token`, `authorization`, `cookie` and `secret` fields, the query string and cookies (`App\Support\Sentry\EventScrubber`). Production PHP runs with `zend.exception_ignore_args=On`, so stack traces carry no function arguments.
- Angular: the SSR server reads `SENTRY_DSN_WEB` at start and adds `<meta name="sentry-dsn">` to every HTML page. The browser loads the Sentry code (a separate chunk) only when that tag exists. No cookies, headers, bodies, query strings, user info or session replay are collected. SSR responses with status 500 and unhandled Express errors are reported too.
- Traces: Laravel samples 10 % (`SENTRY_TRACES_SAMPLE_RATE`); Angular does not trace.
- To change a DSN: edit the file, then `docker compose up -d` (the containers are recreated with the new env).

## Queue and failed jobs

```bash
docker compose exec php php artisan queue:failed          # list
docker compose exec php php artisan queue:retry all       # run them again after the cause is fixed
docker compose exec php php artisan queue:forget UUID     # drop one
docker compose logs --tail=100 queue
```

The scheduler e-mails `SHOP_NOTIFY_EMAIL` every day at 08:00 (Sofia) while failed jobs exist, and deletes failed jobs older than 30 days at 04:15.

## Scheduled tasks

All run in the `scheduler` container (`php artisan schedule:work`). List them with `docker compose exec scheduler php artisan schedule:list`. Times are Sofia time.

| Name | When | What |
|---|---|---|
| `catalog-cache-bump` | 00:00 | Promotions change at Sofia midnight, so cached catalog responses are retired. |
| `baskets-prune` | 03:30 | Guest baskets idle for more than 90 days. |
| `customer-reset-tokens-prune` | 03:45 | Expired password reset tokens. |
| `content-images-prune` | 04:00 | Images uploaded in the visual editor and never saved. |
| `failed-jobs-prune` | 04:15 | Failed jobs older than 30 days. |
| `failed-jobs-alert` | 08:00 | E-mail to the shop if any failed jobs exist. |

`tests/Feature/Ops/SchedulerTest.php` fails if one of them is removed.

## Cloudflare cache rules

The origin already sends the right `Cache-Control` headers; use "Respect existing headers" and add only these rules:

1. `admin.DOMAIN/*` and `DOMAIN/api/*` → **Bypass cache** (personal data, cookies).
2. Everything else → standard caching, respecting origin headers: HTML is `no-cache` (revalidated each time), hashed JS/CSS/fonts are `immutable` for a year, `/storage/` variants for 30 days, `/sitemap.xml` for an hour.
3. Do not turn on "Cache Everything" for HTML: personal pages and the cookie-based price mode (with/without VAT) would leak between visitors.
4. After a deploy no purge is needed (asset file names carry a hash). Purge `/sitemap.xml` only if it must update before its hour is up.

## Mail

Real mail goes through the transactional provider in `api.env` (`MAIL_*`, port 587). **Mailpit exists only in the local prod-like stack** (`deploy/compose.local.yaml`, added with the e2e suite) and never in production. SPF, DKIM and DMARC for the sender domain must be set up at the DNS provider before launch.

## Admin password

There is no "forgot password" for admins. On the server:

```bash
docker compose exec php php artisan astex:admin-password admin@example.bg
```

The command prompts for the new password (12+ characters) and writes an audit log entry. Existing admin sessions are ended by the password change. Rotate the password when someone leaves the team.

## Backups and the restore drill

`deploy/server/bin/backup.sh` runs nightly at 02:30 UTC: a `pg_dump -Fc`, the uploads volume, `.env`, `api.env` and `nginx/` go to restic (14 daily, 8 weekly, 6 monthly). Every 3 months, and once before launch, do a restore drill into a throw-away database:

```bash
cd /opt/astex
docker compose exec -T postgres createdb -U astex_admin astex_restore_test
restic dump latest /var/backups/astex/db-YYYY-MM-DD.dump \
  | docker compose exec -T postgres pg_restore -U astex_admin -d astex_restore_test --no-owner
docker compose exec -T postgres psql -U astex_admin -d astex_restore_test \
  -c "select (select count(*) from products) products, (select count(*) from orders) orders;"
docker compose exec -T postgres dropdb -U astex_admin astex_restore_test
```

Compare the counts with production, write down how long it took (that is the real recovery time) and record the result in `docs/launch-checklist.md`. Also check that `restic ls latest` lists the uploads volume path.

Full disaster recovery (new VPS): bootstrap the server, restore `.env`, `api.env` and certificates from restic, start `postgres`, `pg_restore`, restore the uploads volume, then deploy the last tag.
