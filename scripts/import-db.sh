#!/bin/sh
# On the server, once: loads backups/etzin.sql into the database container. It replaces what is there.
# Use: sh scripts/import-db.sh
set -eu
cd "$(dirname "$0")/.."
test -f backups/etzin.sql || { echo "Copy etzin.sql to backups/ first."; exit 1; }
docker compose up -d db
until docker compose exec -T db pg_isready -U medusa -d etzin >/dev/null 2>&1; do sleep 2; done
docker compose stop backend storefront 2>/dev/null || true
docker compose exec -T db psql -q -v ON_ERROR_STOP=1 -U medusa -d etzin < backups/etzin.sql
# On a computer the shop's one-time setup scripts are recorded as .ts files, on the server as .js. Mark them done under both names so they never run twice.
docker compose exec -T db psql -q -U medusa -d etzin -c "delete from script_migrations where finished_at is null; insert into script_migrations (script_name, finished_at) select replace(script_name, '.ts', '.js'), finished_at from script_migrations s where script_name like '%.ts' and not exists (select 1 from script_migrations x where x.script_name = replace(s.script_name, '.ts', '.js'));"
echo "Database loaded. Start everything with: docker compose up -d --build"
