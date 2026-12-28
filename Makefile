DEV    = docker compose -f compose.dev.yaml
PROD   = docker compose -f deploy/compose.yaml -f deploy/compose.local.yaml --env-file deploy/local/.env
export TAG ?= local

.PHONY: setup up down logs sh-api migrate seed fresh test prodlike prodlike-down smoke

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
	$(PROD) build php ssr
	$(PROD) build nginx
	$(PROD) up -d postgres redis --wait
	$(PROD) run --rm php php artisan migrate --force
	$(PROD) up -d --wait
prodlike-down: ; $(PROD) down        # never add -v on the server; here it is only local data
smoke:     ; ./deploy/local/smoke.sh
