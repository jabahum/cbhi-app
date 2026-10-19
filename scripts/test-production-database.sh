#!/usr/bin/env bash
# Real PostgreSQL test with a unique volume; never uses production data.
set -euo pipefail
repository=$(cd "$(dirname "$0")/.." && pwd)
fixture=$(mktemp -d)
project="cbhi-db-test-${RANDOM}-$$"
compose() {
  docker compose --project-name "$project" --env-file "$fixture/env" \
    -f "$repository/compose.production.yaml" -f "$fixture/override.yaml" "$@"
}
cleanup() {
  result=$?
  if [ "$result" != 0 ]; then compose logs database || true; fi
  compose down --volumes >/dev/null 2>&1 || true
  rm -rf "$fixture"
}
trap cleanup EXIT
cat > "$fixture/env" <<'ENV'
IMAGE_TAG=fixture
POSTGRES_DB=cbhi
POSTGRES_PORT=0
POSTGRES_PASSWORD=fixture_admin_password_only
CBHI_DATABASE_PASSWORD=fixture_app_password_only
JWT_SECRET=fixture_jwt_secret_at_least_32_characters
ENV
printf 'volumes:\n  production_postgres_data:\n    name: %s-data\n' "$project" > "$fixture/override.yaml"
compose up -d --wait database
sql() { compose exec -T database psql -U cbhi -d cbhi -At -v ON_ERROR_STOP=1 -c "$1"; }
test "$(sql "SELECT rolsuper FROM pg_roles WHERE rolname='cbhi'")" = f
test "$(sql "SELECT pg_get_userbyid(datdba) FROM pg_database WHERE datname='cbhi'")" = cbhi
compose exec -T database sh -c 'PGPASSWORD="$CBHI_DATABASE_PASSWORD" psql -h 127.0.0.1 -U cbhi -d "$POSTGRES_DB" -At -v ON_ERROR_STOP=1 -c "SELECT current_user"' | grep -qx cbhi
sql 'CREATE TABLE persistence_fixture(id integer PRIMARY KEY); INSERT INTO persistence_fixture VALUES (42);'
compose exec -T database pg_dump -U cbhi -d cbhi -Fc > "$fixture/backup.dump"
compose exec -T database createdb -U postgres -O cbhi restored
compose exec -T database pg_restore -U cbhi -d restored --no-owner --exit-on-error < "$fixture/backup.dump"
test "$(compose exec -T database psql -U cbhi -d restored -At -c 'SELECT id FROM persistence_fixture')" = 42
compose down
compose up -d --wait database
test "$(sql 'SELECT id FROM persistence_fixture')" = 42
docker port "$(compose ps -q database)" 5432/tcp | grep -Eq '^0\.0\.0\.0:[0-9]+$'
echo 'Production database authentication, non-superuser access, persistence, dump/restore, and published port tests passed.'
