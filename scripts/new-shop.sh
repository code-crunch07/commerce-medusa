#!/bin/bash
# On the server, in the main shop's folder: sets up a jewellery or fashion demo shop as its own copy.
#   bash scripts/new-shop.sh jewellery
#   bash scripts/new-shop.sh fashion
# Optional: a shop name, website address and shop server address after that. Safe to run again: it carries on where it stopped.
set -Eeuo pipefail
cd "$(dirname "$0")/.."; main="$PWD"
stop() { echo; echo "Stopped: $1" >&2; exit 1; }
trap 'echo; echo "Stopped at the step above. Fix what it says and run the same command again."' ERR
value() { sed -n "s/^$2=//p" "$1" | tail -1 | tr -d '"'; }
# Changes one line of an .env file, or adds it. Everything else stays as it is.
put() { local f="$1" k="$2" v="$3" t; t="$(mktemp "$f.XXXXXX")"; chmod 600 "$t"; grep -v "^$k=" "$f" > "$t" || true; [ -z "$(tail -c1 "$t")" ] || echo >> "$t"; echo "$k=$v" >> "$t"; mv "$t" "$f"; }

[ -f .env ] || stop "run this in the main shop's folder, where .env is."
base="$(value .env SHOP_DOMAIN)"; base="${base#*.}"
case "${1:-}" in
  jewellery) id=jewels; name="${2:-Aarna Jewels}"; label=Jewellery; web=3070; api=3071 ;;
  fashion) id=fashion; name="${2:-Mogra Street}"; label=Fashion; web=3080; api=3081 ;;
  *) stop "say which shop: jewellery or fashion." ;;
esac
site="${3:-$id.$base}"; server="${4:-$id-api.$base}"
[[ "$site$server" =~ ^[a-zA-Z0-9.-]+$ ]] || stop "the addresses may only have letters, numbers, dots and dashes."
dir="/opt/shop-$id"; [ -w "$dir" ] || dir="$HOME/shop-$id"

if [ ! -f "$dir/.env" ]; then
  free="$(awk '/MemAvailable/{print int($2/1024)}' /proc/meminfo)"
  [ "$free" -ge 1500 ] || [ "${FORCE:-}" = 1 ] || stop "only $free MB of memory is free, and a new shop needs about 1500 MB while it is being built. Nothing was changed. To try anyway, put FORCE=1 before the command."
  [ "$(df -Pk "$HOME" | awk 'NR==2{print $4}')" -ge 6000000 ] || stop "less than 6 GB of disk space is free. Nothing was changed."
  for p in $web $api; do if ss -ltn | grep -q ":$p "; then stop "port $p is already used by another app."; fi; done
fi

echo "1/5 Getting the code into $dir"
[ -d "$dir/.git" ] || git clone --quiet "$(git remote get-url origin)" "$dir"
cd "$dir"
if [ ! -f .env ]; then
  echo "2/5 Writing its settings"
  ( umask 077; key() { openssl rand -hex 32; }; cat > .env.new <<S
COMPOSE_PROJECT_NAME=$id
SHOP_DOMAIN=$site
API_DOMAIN=$server
SHOP_PORT=$web
API_PORT=$api
POSTGRES_PASSWORD=$(key)
JWT_SECRET=$(key)
COOKIE_SECRET=$(key)
INTEGRATIONS_KEY=$(key)
AUTH_MFA_ENCRYPTION_KEY=
MEDUSA_PUBLISHABLE_KEY=later
PHOTOS_DIR=
DEMO_MODE=true
S
  ); mv .env.new .env
else echo "2/5 Keeping the settings it already has"; site="$(value .env SHOP_DOMAIN)"; server="$(value .env API_DOMAIN)"; web="$(value .env SHOP_PORT)"; api="$(value .env API_PORT)"
  [ "$(value .env DEMO_MODE)" = true ] || stop "$dir is a shop that sells, not a demo. It was left alone."
fi

echo "3/5 Building the shop server (about 3 minutes)"
docker compose up -d --build --wait backend </dev/null
if [ "$(value .env MEDUSA_PUBLISHABLE_KEY)" = later ]; then
  echo "4/5 Filling it with sample products"
  docker compose exec -T backend npx medusa exec "./src/scripts/setup-$1.js" "$name" </dev/null
  pk="$(docker compose exec -T db psql -U medusa -d etzin -Atc "select token from api_key where type='publishable' order by created_at limit 1" </dev/null)"
  [[ "$pk" == pk_* ]] || stop "the shop has no public key yet."
  put .env MEDUSA_PUBLISHABLE_KEY "$pk"
else
  echo "4/5 Bringing its sample products up to date"
  docker compose exec -T backend npx medusa exec "./src/scripts/setup-$1.js" "$name" </dev/null
fi

echo "5/5 Starting the website and the buttons between the demos"
# The buttons list the main demo and every demo shop that is set up, the same in each shop.
shops=""; also=""; demo="$(value "$main/.env" DEMO_DOMAIN)"; [ -z "$demo" ] || shops="Electronics=https://$demo"
found() { for d in "/opt/shop-$1" "$HOME/shop-$1"; do if [ -f "$d/.env" ] && [ "$(value "$d/.env" DEMO_MODE)" = true ]; then echo "$d"; return; fi; done; }
for x in "jewels Jewellery" "fashion Fashion"; do set -- $x; d="$(found "$1")"; [ -n "$d" ] || continue; shops="$shops${shops:+,}$2=https://$(value "$d/.env" SHOP_DOMAIN)"; also="$also${also:+ }$d"; done
put "$main/.env" ALSO_UPDATE "\"$also\""
put "$main/.env" DEMO_SHOPS "$shops"
for d in $also; do put "$d/.env" DEMO_SHOPS "$shops"; ( cd "$d"; if [ "$(value .env MEDUSA_PUBLISHABLE_KEY)" != later ]; then docker compose up -d --build </dev/null; fi ); done
[ -z "$demo" ] || ( cd "$main"; docker compose --profile demo up -d demo </dev/null )

cat <<S

Done: $label demo shop "$name", in $dir

Still to do by you:
1. DNS: add A records for $site and $server, pointing to this server.
2. CloudPanel: add two reverse proxies, each with a Let's Encrypt certificate:
     https://$site    to  http://127.0.0.1:$web
     https://$server    to  http://127.0.0.1:$api
3. Make your admin user (choose your own email and password):
     cd $dir && docker compose exec backend npx medusa user -e YOUR_EMAIL -p YOUR_PASSWORD
The website needs a few minutes for its first start.
S
