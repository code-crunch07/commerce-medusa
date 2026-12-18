#!/bin/sh
# On the server: a dated copy of the database in backups/, keeping the last 14. Run it daily from cron.
set -eu
cd "$(dirname "$0")/.."
mkdir -p backups && umask 077
docker compose exec -T db pg_dump -U medusa -d etzin | gzip > "backups/etzin-$(date +%F).sql.gz"
ls -1t backups/etzin-*.sql.gz | tail -n +15 | xargs -r rm --
