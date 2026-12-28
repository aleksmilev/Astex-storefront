DEV    = docker compose -f compose.dev.yaml
PROD   = docker compose -f deploy/compose.yaml -f deploy/compose.local.yaml --env-file deploy/local/.env
export TAG ?= local

.PHONY: up down logs sh-api migrate seed fresh test prodlike prodlike-down smoke

up:        ; $(DEV) up -d --build
down:      ; $(DEV) down
logs:      ; $(DEV) logs -f
sh-api:    ; $(DEV) exec api bash
migrate:   ; $(DEV) exec api php artisan migrate
seed:      ; $(DEV) exec api php artisan db:seed
fresh:     ; $(DEV) exec api php artisan migrate:fresh --seed
test:      ; $(DEV) exec api php artisan test

# Production images + production Compose on this machine (https://astex.localhost)
prodlike:
	./deploy/local/gen-certs.sh
	$(PROD) build php ssr
	$(PROD) build nginx
	$(PROD) up -d postgres redis --wait
	$(PROD) run --rm php php artisan migrate --force --seed
	$(PROD) up -d --wait
prodlike-down: ; $(PROD) down        # never add -v on the server; here it is only local data
smoke:     ; ./deploy/local/smoke.sh
