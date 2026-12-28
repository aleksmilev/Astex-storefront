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

## Prod-like run (production images, production Compose, self-signed TLS)
```
make prodlike && make smoke    # https://astex.localhost:8443, https://admin.astex.localhost:8443
```

## Deploys
Merge to `main` → CI → images pushed to GHCR (tag = short SHA) → manual approval in the `production` environment → `deploy/server/bin/deploy.sh TAG` on the server (healthcheck-gated, automatic container rollback).
Redeploy/rollback: run the `deploy` workflow with an existing tag.

**Never press Rebuild at the host, and never run `docker compose down -v` on the server** (deletes the database and uploads).

Server prerequisites: run `deploy/server/bootstrap.sh` as root. It installs the scripts, the nightly backup cron, the Cloudflare real-IP config and a firewall rule that lets only Cloudflare reach ports 80/443. Before the first deploy, `/opt/astex` also needs `.env`, `api.env` and `nginx/certs/origin.{pem,key}`; `deploy.sh` refuses to run without them.

Required GitHub setup: `production` environment with reviewers, secrets `DEPLOY_SSH_KEY`, `DEPLOY_HOST`, `DEPLOY_KNOWN_HOSTS`, variable `DOMAIN`.
