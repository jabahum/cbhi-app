#!/usr/bin/env bash
# Official Postgres entrypoint runs this only when initializing an empty volume.
set -euo pipefail
: "${CBHI_DATABASE_PASSWORD:?Set the application database password}"
psql --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" --set ON_ERROR_STOP=1 \
  --set app_password="$CBHI_DATABASE_PASSWORD" --set database="$POSTGRES_DB" <<'SQL'
CREATE ROLE cbhi LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION PASSWORD :'app_password';
ALTER DATABASE :"database" OWNER TO cbhi;
GRANT USAGE, CREATE ON SCHEMA public TO cbhi;
SQL
