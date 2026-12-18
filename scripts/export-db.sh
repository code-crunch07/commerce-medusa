#!/bin/sh
# On your computer: saves the Etzin database to backups/etzin.sql, with local addresses changed to your domains.
# Use: sh scripts/export-db.sh etzin.in api.etzin.in
set -eu
SHOP=${1:?Give the shop domain, for example etzin.in}; API=${2:?Give the API domain, for example api.etzin.in}
cd "$(dirname "$0")/.."
URL=$(grep '^DATABASE_URL=' apps/backend/.env | cut -d= -f2-)
mkdir -p backups && umask 077
pg_dump --no-owner --no-privileges --clean --if-exists "$URL" | sed -e "s#http://localhost:9000#https://$API#g" -e "s#http://localhost:8000#https://$SHOP#g" > backups/etzin.sql
echo "Saved backups/etzin.sql ($(du -h backups/etzin.sql | cut -f1)). It holds customer and admin data: copy it to the server with scp, never to Git."
