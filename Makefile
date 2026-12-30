DEV    = docker compose -f compose.dev.yaml
PROD   = docker compose -f deploy/compose.yaml -f deploy/compose.local.yaml --env-file deploy/local/.env
export TAG ?= local

.PHONY: setup up down logs sh-api migrate seed fresh test prodlike prodlike-down smoke e2e

# First run after cloning: env file, PHP dependencies, app key (files stay owned by you, not root)
ASUSER = --user "$$(id -u):$$(id -g)" -e COMPOSER_HOME=/tmp/composer
setup:
	[ -f api/.env ] || cp api/.env.example api/.env
	$(DEV) build api
	$(DEV) run --rm --no-deps $(ASUSER) api composer install
	grep -q '^APP_KEY=base64:' api/.env || $(DEV) run --rm --no-deps $(ASUSER) api php artisan key:generate

up:        ; $(DEV) up -d --build
down:      ; $(DEV) down
logs:      ; $(DEV) logs -f
sh-api:    ; $(DEV) exec api sh
migrate:   ; $(DEV) exec api php artisan migrate
seed:      ; $(DEV) exec api php artisan db:seed
fresh:     ; $(DEV) exec api php artisan migrate:fresh --seed

# Tests use their own database (phpunit.xml forces astex_test), never the dev data
test:
	$(DEV) exec -T postgres psql -U astex_admin -d astex -tAc "SELECT 1 FROM pg_database WHERE datname='astex_test'" | grep -q 1 \
	  || $(DEV) exec -T postgres createdb -U astex_admin -O astex astex_test
	$(DEV) exec api php artisan test

# Production images + production Compose on this machine (https://astex.localhost:8443)
prodlike:
	./deploy/local/gen-certs.sh
	./deploy/local/ensure-env.sh
	$(PROD) build php ssr
	$(PROD) build nginx
	$(PROD) up -d postgres redis --wait
	$(PROD) run --rm php php artisan migrate --force
	$(PROD) up -d --wait
prodlike-down: ; $(PROD) down        # never add -v on the server; here it is only local data
smoke:     ; ./deploy/local/smoke.sh

# Playwright suite against the prod-like stack. Seeds the e2e data first, then runs the tests in the official
# Playwright image (no Node on the host). Extra arguments: make e2e ARGS="specs/search.spec.ts --headed"
E2E_IMAGE = mcr.microsoft.com/playwright:v1.59.1-noble
e2e:
	$(PROD) exec -T php php artisan db:seed --class=E2eSeeder --force
	docker run --rm --network host --ipc=host --user "$$(id -u):$$(id -g)" -e HOME=/tmp -e CI \
	  -v "$(CURDIR)/e2e:/e2e" -w /e2e $(E2E_IMAGE) \
	  sh -c "npm ci --no-audit --no-fund && npx playwright test $(ARGS)"
