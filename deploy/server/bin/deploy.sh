#!/usr/bin/env bash
set -euo pipefail
cd /opt/astex
exec 9>.deploy.lock
flock -n 9 || { echo "Another deploy is running"; exit 1; }

NEW="${1:?usage: deploy.sh TAG}"
PREV=$(grep '^TAG=' .env | cut -d= -f2)
export TAG="$NEW"                       # shell variable wins over .env in Compose

docker compose pull --quiet
docker compose run --rm php php artisan migrate --force   # must stay backward compatible

if ! docker compose up -d --remove-orphans --wait --wait-timeout 180; then
  echo "New release unhealthy, rolling back containers to $PREV" >&2
  TAG="$PREV" docker compose up -d --remove-orphans --wait --wait-timeout 180
  exit 1                                # migrations are NOT rolled back
fi

sed -i "s/^TAG=.*/TAG=$NEW/" .env       # only now becomes the recorded release
echo "$PREV" > .previous-tag
docker image prune -af --filter "until=336h"   # keep 2 weeks, so rollback images are local
echo "Deployed $NEW (previous: $PREV)"
