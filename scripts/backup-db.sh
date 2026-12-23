#!/bin/bash
# On the server: a dated copy of the database in backups/, keeping the last 14. Run it daily from cron.
[ -n "${BASH_VERSION:-}" ] || exec bash "$0" "$@"
set -euo pipefail
cd "$(dirname "$0")/.."
umask 077; mkdir -p backups
file="backups/etzin-$(date +%F).sql.gz"
# Written beside the old copy first, so a failed backup never replaces a good one.
trap 'rm -f "$file.new"' EXIT
docker compose exec -T db pg_dump -U medusa -d etzin </dev/null | gzip > "$file.new"
mv -f "$file.new" "$file"
ls -1t backups/etzin-*.sql.gz | tail -n +15 | xargs -r rm --
