#!/bin/bash
# On the server: updates this shop, then the other shops listed in ALSO_UPDATE in .env. GitHub runs it after every push.
# The last line says "Deploy finished" or "Deploy stopped at: ...", which GitHub looks for.
set -Eeuo pipefail
cd "$(dirname "$0")/.."
step="start"
say() { step="$1"; echo "Step: $1"; }
trap 'echo "Deploy stopped at: $step"; exit 1' ERR
value() { sed -n "s/^$1=//p" .env | tail -1 | tr -d '"'; }

# Only one update at a time: a second one waits up to 20 minutes for the first.
exec 9>"${TMPDIR:-/tmp}/etzin-deploy-$(id -u).lock"
say "waiting for another update to finish"; flock -w 1200 9

say "checking free disk space"
if [ "$(df -Pk . | awk 'NR==2{print $4}')" -lt 3000000 ]; then
  docker image prune -f >/dev/null; docker builder prune -f --filter until=48h >/dev/null
  [ "$(df -Pk . | awk 'NR==2{print $4}')" -ge 1500000 ] || { echo "Less than 1.5 GB of disk space is free."; false; }
fi
say "backing up the database"; bash scripts/backup-db.sh </dev/null
say "building and starting this shop"; docker compose up -d --build --remove-orphans </dev/null 2>&1 | tail -40

for dir in $(value ALSO_UPDATE); do
  say "updating $dir"
  ( cd "$dir" && git fetch --quiet origin main && git reset --quiet --hard origin/main && docker compose up -d --build --remove-orphans </dev/null 2>&1 | tail -40 )
done
docker image prune -f >/dev/null || true
echo "Deploy finished"
