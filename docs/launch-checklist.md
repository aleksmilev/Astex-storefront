# Astex launch checklist

How to get from "code complete" to "live". Tick items as they are done; the owner is who has to act. Operations are in `docs/operations.md`.

## 1. Business decisions (general plan §11)

| # | Decision | Owner | Blocks launch | Status |
|---|---|---|---|---|
| 1 | Real company data: legal name, ЕИК, ДДС №, address, phones, e-mails, bank details for proformas | Shop owner | **Yes** | Open |
| 2 | Legal texts (terms, privacy, cookies) reviewed by a lawyer; the cookie table confirmed (only strictly necessary storage, so no consent banner) | Shop owner + lawyer | **Yes** | Open |
| 3 | Online card payment, courier integration, invoicing/ERP: out of scope (bank transfer; proforma and shipment number typed in admin) | Shop owner | No | Decided by default |
| 4 | B2B extras (customer prices, credit terms, approvals): out of scope | Shop owner | No | Decided by default |
| 5 | Real catalog import: out of scope; the demo catalog is the starting catalog and admins edit by hand | Shop owner | No | Decided by default |
| 6 | Dual BGN/EUR display: not shown (the mandatory period ended 08.08.2026); needs the owner's confirmation | Shop owner | Confirm | Open |
| 7 | `SHOP_NOTIFY_EMAIL`, sender address/domain, mail provider on port 587 (SPF, DKIM, DMARC) | Shop owner + whoever runs DNS | **Yes** | Open |
| 8 | Laravel Boost (`api/CLAUDE.md`) | Developer | No | Installed (informational) |

## 2. Content

- [ ] Replace the company placeholders (`Астекс Технолоджис ЕООД`, ЕИК `000000000`, `+359 2 000 00 00`, `office@astex.example`, address) in the visual editor (`shared.*` groups: top bar, footer, contacts). The Organization JSON-LD takes them from there.
- [ ] Review all 12 info pages; the «Проект – предстои правна проверка.» note shows only while a legal page still has the seeded draft text, so it disappears when the lawyer's text is saved in admin (`content:update-legal-drafts` only refreshes drafts that were never edited).
- [ ] Set the real hero and pack images in the editor, and the real logo (`web/public/logo.svg` is a placeholder used in JSON-LD).
- [ ] Check the starting catalog (prices, stock, "по заявка") and delete or archive what the shop does not sell.

## 3. Configuration (`/opt/astex/api.env` and `/opt/astex/.env`)

Compared against every `env()` call in `api/config/*.php`; everything the shop must set is in `deploy/api.env.example`, the rest has safe defaults.

| Variable | File | Example | Who provides it |
|---|---|---|---|
| `APP_KEY` | api.env | `docker run --rm IMAGE php artisan key:generate --show` | Developer |
| `APP_URL` / `ADMIN_DOMAIN` | api.env | `https://admin.DOMAIN` / `admin.DOMAIN` | Developer |
| `FRONTEND_URL` | api.env | `https://DOMAIN` (sitemap, robots, mail links) | Developer |
| `SESSION_DOMAIN`, `SESSION_SECURE_COOKIE` | api.env | `.DOMAIN`, `true` | Developer |
| `SANCTUM_STATEFUL_DOMAINS` | api.env | `DOMAIN,admin.DOMAIN` (no port in production) | Developer |
| `MAIL_MAILER/HOST/PORT/USERNAME/PASSWORD`, `MAIL_FROM_ADDRESS`, `MAIL_FROM_NAME` | api.env | `smtp`, provider host, `587` | Shop owner (provider account) |
| `SHOP_NOTIFY_EMAIL` | api.env | `orders@DOMAIN` | Shop owner |
| `FILESYSTEM_DISK=public`, `QUEUE_CONNECTION=redis`, `CACHE_STORE=redis`, `SESSION_DRIVER=redis` | api.env | as listed | Developer |
| `SENTRY_LARAVEL_DSN`, `SENTRY_TRACES_SAMPLE_RATE` | api.env | DSN of the Laravel project, `0.1` | Developer |
| `SENTRY_DSN_WEB` | `.env` | DSN of the Angular project | Developer |
| `ADMIN_SEED_EMAIL`, `_NAME`, `_PASSWORD` | api.env | 12+ characters; remove the password after the first run | Shop owner |
| `DB_PASSWORD`, `PG_ADMIN_PASSWORD`, `TAG`, `DOMAIN`, `IMAGE_PREFIX` | .env | random, `openssl rand -base64 32` | Developer |
| `E2E_SEEDING`, `PUBLIC_FORMS_PER_*` | **must not be set** in production (local/CI only) | | |

- [ ] Every row checked on the server (`docker compose config`, `docker compose exec php php artisan config:show mail`).
- [ ] A test mail reaches an external inbox (not spam) and the order mails link to `https://DOMAIN/...`.

## 4. Infrastructure

- [ ] DNS for `DOMAIN` and `admin.DOMAIN` on Cloudflare, proxy on, SSL/TLS mode **Full (strict)** with the origin certificate.
- [ ] Cloudflare cache rules from `docs/operations.md` (bypass `admin.*` and `/api/*`; no "Cache Everything" for HTML).
- [ ] Uptime monitors: `/` (product name in the HTML), `/api/health`, `admin.DOMAIN/up`; backup heartbeat.
- [ ] Nightly backup runs and the restic repository is offsite. **Restore drill on the server** (see below), result recorded here.
- [ ] Sentry projects exist, DSNs set, a test error from each side shows up without personal data.
- [ ] Basic-auth on the site is removed at go-live (the plan keeps it until launch).

### Restore drill

| Date | Where | What | Result |
|---|---|---|---|
| 2026-12-30 | Local prod-like stack (not the server) | `pg_dump -Fc` of the freshly seeded DB (140 KB) restored into `astex_restore_test`; counts compared | 34 products, 3 packs, 12 info pages, 1 admin in both; the whole dump and restore took 2 s. This only proves the commands; the restore time of the real server is still unknown. |
| _to do_ | Server | Restic restore of the latest dump and the uploads path, same count comparison | |

## 5. Data

- [ ] First deploy only: `cd /opt/astex && docker compose run --rm --user www-data php php artisan db:seed --class=ProductionSeeder --force`. Checked locally on an empty database (all volumes removed): 34 products, 3 packs, 12 info pages, 1 admin, 0 customers/orders; a second run is refused and changes nothing; the uploads are owned by `www-data`.
- [ ] Log in to the admin once, **rotate the admin password** (`/my-account` or `php artisan astex:admin-password EMAIL`), then remove `ADMIN_SEED_PASSWORD` from `api.env`.
- [ ] Never run `db:seed` or `E2eSeeder` on production again.

## 6. Quality gates

| Gate | Result / how to check |
|---|---|
| CI green on `main` with the e2e suite | **Open:** needs the first push (the user runs it) |
| e2e suite | 63 tests pass locally from a clean seed (`make e2e`) |
| `make test` (API) / web unit tests | 989 pass, 1 skipped / 669 pass |
| Lighthouse mobile, simulated throttling, prod-like (2026-12-30) | Home 87 (LCP 3.2 s, CLS 0), category 95 (LCP 2.2 s, CLS 0.03), product 92 (LCP 2.4 s, CLS 0.03). Accessibility, best practices and SEO are 100 on all three. |
| Lighthouse gap | Home LCP is above the 2.5 s target in Lighthouse's simulated slow-4G/4× CPU model (about 0.5 s in a real browser). The cause is the hero image, which has no responsive variants. Follow-up: image variants for content images (not started). Run Lighthouse again on the real domain behind Cloudflare. |
| axe | See the Accessibility section: 0 serious/critical on 13 pages and states |
| Google Rich Results Test | **Open (manual):** test one product, one category and the home page URL on the live domain |
| Editor endpoints | Guest: `/api/editor/registry` 401, `PUT /api/editor/content/...` 419 without a CSRF token (the 401/403 matrix is covered by API tests) |
| Login throttle | 5 failures then «Твърде много неуспешни опити» (e2e `11-accounts`) |
| CSRF | A login POST from a stateful origin without the token is 419 |
| `no-store` on personal APIs | `/api/me` answers `Cache-Control: no-store, private` |
| Cookies | `astex_session`: Secure, HttpOnly, SameSite=Lax, 2 h; `XSRF-TOKEN`: Secure, SameSite=Lax (readable by the SPA on purpose) |
| Security headers / TLS | **Open:** check once on the live domain (securityheaders.com, SSL Labs) |
| Composer audit | 4 advisories in `livewire`, `nette/php-generator`, `openspout` (not handled yet; decision needed, see questions) |

## 7. Go-live steps

1. [ ] Everything above that blocks is done (decisions 1, 2, 7; config; DNS).
2. [ ] Deploy the tag with `deploy.yml` (approval in the `production` environment).
3. [ ] Run the ProductionSeeder once (section 5), rotate the admin password.
4. [ ] `deploy/local/smoke.sh`-style checks against the live domain (`/`, `/api/health`, `admin.DOMAIN/up`, `/sitemap.xml`, `/robots.txt`).
5. [ ] Place one real order end to end with a real e-mail address: both mails arrive, the order is visible in admin, the status change shows for the customer.
6. [ ] Submit `https://DOMAIN/sitemap.xml` in Google Search Console and check the coverage report after a few days.
7. [ ] Remove the temporary basic-auth. Watch Sentry, the failed-jobs alert and the uptime monitors for 48 hours.

## 8. Rollback

- Run the `deploy` workflow with the previous image tag (`deploy.sh` also rolls back by itself when the health checks fail).
- Migrations are not reversed, so every migration must stay backwards compatible for one release.
- Data problems: restore from restic (`docs/operations.md`, "Backups and the restore drill").

## Accessibility

### Automated: axe-core (`e2e/specs/15-accessibility.spec.ts`)

Run on the prod-like stack with WCAG 2.0/2.1 A and AA rules. Serious and critical violations fail the test; moderate and minor ones are printed in the log (none were reported at the last run).

| Page or state | Result |
|---|---|
| Home, category, product, quote, login, register, info | 0 serious/critical |
| Cart and checkout (with a product in the cart), profile | 0 serious/critical |
| Category with the filter panel open (mobile width) | 0 serious/critical |
| Mega menu open | 0 serious/critical |
| Visual editor dialog open | 0 serious/critical |

Found by axe and fixed in 16.7/16.9:

| Finding | Fix |
|---|---|
| `label-content-name-mismatch`: header logo, cart/favorites links with a count badge, account link | The logo has no `aria-label` (its name is its visible text). The badge number is drawn by CSS (`data-count`), so the link name «Количка (n)» contains the visible «Количка». The account link is named «Профил: <име>». |
| `nested-interactive`: the image upload zone in the editor was a `role=button` with a button inside | The zone is only a drop target now; «Избери файл» is its single control. |

Contrast: the lime tag text stays dark on lime and passes the `color-contrast` rule on every page above.

### Automated keyboard walkthrough (`e2e/specs/16-keyboard.spec.ts`)

Run with the keyboard only (Tab, Enter, Space, Esc) in Chromium.

| Control | Result |
|---|---|
| Skip link «Към основното съдържание» | First Tab stop; Enter puts focus on `main#main-content`; the next Tab stays in the content. Pass. |
| Mega menu | Enter opens (`aria-expanded=true`); Esc closes and focus returns to «Категории». Pass. |
| Header popover (cart) | Enter opens; Esc closes and focus returns to the cart link. Pass. |
| VAT switch | Space toggles; `aria-pressed` follows on both buttons. Pass. |
| Filters and chips | Space checks a filter (URL updates); Enter on the chip removes it. Pass. |
| Quantity stepper (product page) | Enter changes the quantity and the total; focus stays on the button; minus is disabled at 1. Pass. |
| Editor dialog | Focus stays in the modal dialog over 25 Tab presses; Esc closes it and returns focus to the pencil. Pass. |
| Focus indicator | All 25 first Tab stops on the home page show an outline or a ring (the search field shows it on its form). Pass. |
| Announcements | The add-to-cart toast is a `role=status` region; empty checkout fields get `aria-invalid` and a described error plus a `role=alert`. Pass. |

No application fix was needed for the keyboard checks.

### Still manual (needs a person)

- [ ] Screen-reader spot check with NVDA (Windows) or Orca (Linux): add to cart (toast announced), filter chips, checkout errors. The automated checks above prove the right roles and attributes exist; they cannot prove how a reader speaks them.
- [ ] Keyboard pass in Safari and Firefox (the automated run is Chromium only).
- [ ] The wording of the checkout and form error messages, reviewed by a Bulgarian speaker.
