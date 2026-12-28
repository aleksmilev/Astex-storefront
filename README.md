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
cp api/.env.example api/.env
make up
make fresh        # migrate + seed demo catalog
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

Required GitHub setup: `production` environment with reviewers, secrets `DEPLOY_SSH_KEY`, `DEPLOY_HOST`, `DEPLOY_KNOWN_HOSTS`, variable `DOMAIN`.
