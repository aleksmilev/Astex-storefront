#!/bin/bash
set -euo pipefail
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<-EOSQL
  CREATE ROLE astex LOGIN PASSWORD '${APP_DB_PASSWORD}';
  ALTER DATABASE astex OWNER TO astex;
  ALTER SCHEMA public OWNER TO astex;
  CREATE EXTENSION IF NOT EXISTS pg_trgm;
  CREATE EXTENSION IF NOT EXISTS unaccent;
EOSQL
