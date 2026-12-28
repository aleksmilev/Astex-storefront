#!/usr/bin/env bash
set -euo pipefail
# Set RESTIC_REPOSITORY and HEARTBEAT_URL in /root/.astex-backup.env
source /root/.astex-backup.env
export RESTIC_REPOSITORY
export RESTIC_PASSWORD_FILE=/root/.restic-pass
cd /opt/astex
DUMP=/var/backups/astex/db-$(date +%F).dump
UPLOADS=$(docker volume inspect astex_uploads -f '{{ .Mountpoint }}')

docker compose exec -T postgres pg_dump -U astex_admin -Fc astex > "$DUMP"
restic backup /var/backups/astex "$UPLOADS" /opt/astex/.env /opt/astex/api.env /opt/astex/nginx
restic forget --keep-daily 14 --keep-weekly 8 --keep-monthly 6 --prune
find /var/backups/astex -name 'db-*.dump' -mtime +3 -delete
curl -fsS -m 10 "$HEARTBEAT_URL" > /dev/null
