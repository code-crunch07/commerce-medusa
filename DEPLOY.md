# Putting Etzin online (Hostinger VPS, Docker, CloudPanel)

Etzin runs as three containers next to your other apps: `etzin-db` (its own database), `etzin-api` (the shop server, with the admin at `/app`) and `etzin-web` (the website).
Both apps listen only on the server itself. CloudPanel puts them on your domains with HTTPS. The database has no open port, so it never clashes with the other Postgres containers.

| Address | What it is | Port on the server |
|---|---|---|
| `https://etzin.in` (and `www`) | the website | 3060 |
| `https://api.etzin.in` | the shop server, admin at `https://api.etzin.in/app` | 3061 |

The ports can be changed in `.env` (`SHOP_PORT`, `API_PORT`) if another app ever needs them. Check what is taken with `docker ps`.

## 1. Point the domains at the VPS
At your domain registrar, add `A` records for `etzin.in`, `www.etzin.in` and `api.etzin.in` with your VPS IP address.

## 2. Get the code (as the `deploy` user)
```bash
sudo mkdir -p /opt/commerce-medusa && sudo chown deploy:deploy /opt/commerce-medusa
git clone https://github.com/code-crunch07/commerce-medusa.git /opt/commerce-medusa
cd /opt/commerce-medusa
cp .env.example .env
nano .env
```
Fill in `.env` as the comments say. `INTEGRATIONS_KEY` must be copied exactly from `apps/backend/.env` on your computer, or the keys saved under Integrations have to be typed again.

## 3. Move the database (once)
On your computer, in the project folder:
```bash
sh scripts/export-db.sh etzin.in api.etzin.in
scp backups/etzin.sql deploy@YOUR_VPS_IP:/opt/commerce-medusa/backups/
```
Make the `backups` folder on the VPS first if `scp` complains: `mkdir -p /opt/commerce-medusa/backups`.

Product photos are inside the code, so they arrive with `git clone`. Photos uploaded later in the admin are kept in a Docker volume.

On the VPS:
```bash
cd /opt/commerce-medusa
sh scripts/import-db.sh
docker compose up -d --build
```
The first start takes about 5 to 10 minutes: the images are built, then the website builds itself once the shop server is up. Follow it with `docker compose logs -f`, and check with `docker compose ps`. Your other containers are not touched.

### Keeping photos in a CloudPanel folder (optional)
To see and back up every photo in CloudPanel's File Manager, keep them in the site's folder instead of a Docker volume. Before the first `docker compose up`:
```bash
mkdir -p /home/webrik-shop/htdocs/shop.webrik.in/photos
cp -r /opt/commerce-medusa/apps/backend/static/. /home/webrik-shop/htdocs/shop.webrik.in/photos/
```
Then set `PHOTOS_DIR=/home/webrik-shop/htdocs/shop.webrik.in/photos` in `.env`. The `cp` step matters: the folder replaces the photos built into the image, so without it product pictures go missing.

## 4. Add the sites in CloudPanel
For each domain: **Sites > Add Site > Create a Reverse Proxy**.
- `etzin.in`, reverse proxy URL `http://127.0.0.1:3060`. Add `www.etzin.in` as an alias.
- `api.etzin.in`, reverse proxy URL `http://127.0.0.1:3061`.

Then for each site, open **SSL/TLS > Actions > New Let's Encrypt Certificate**.

For `api.etzin.in`, open **Vhost** and add inside the `location /` block, so photos up to 10 MB can be uploaded:
```
client_max_body_size 10m;
```

## 5. After it is online
- In the admin, under Integrations, switch Razorpay to live keys, and add the webhook `https://api.etzin.in/hooks/payment/razorpay_razorpay`.
- Switch off **Hide from search engines** under Integrations when you are ready for Google.
- Update the Google login settings with the new addresses if you use it.
- Add the shop to Uptime Kuma (you already run it): watch `https://etzin.in` and `https://api.etzin.in/health`.
- Daily backup: `crontab -e` and add `0 3 * * * cd /opt/commerce-medusa && sh scripts/backup-db.sh`.

## Demo website for clients (optional)
Shows your products with a **Try designs** panel, where clients change colours, fonts and layouts. Each visitor sees only their own changes. Checkout is switched off and search engines are kept away. It uses about as much memory as the website, so check `free -h` first.

1. Add an `A` record for the demo address, for example `demo.webrik.in`.
2. In `.env` on the VPS add `COMPOSE_PROFILES=demo` and `DEMO_DOMAIN=demo.webrik.in`.
3. Run `docker compose up -d --build`.
4. In CloudPanel add a reverse proxy for the demo address to `http://127.0.0.1:3062`, with a Let's Encrypt certificate.

**Giving a client the design they chose:** they press **Copy this design** on the demo and send you the link. In the admin of their shop open **Design**, paste the link, check the preview and press **Save design**. The website changes in about a minute. The link also carries which homepage sections show and their order; saving updates the **Homepage** page to match. If a saved design is on this shop, the demo starts from it too.

**What clients can try:** besides colours, fonts and layouts there are 7 header styles, 4 menu bar styles, 3 drop-down menu styles, 9 slider styles (with 3 ways to change slides, and dots), 9 product card styles, 9 footer styles, 6 product page layouts, 3 layouts for the description, 4 heading fonts and 5 text fonts. The same choices are on the **Design** page of the admin.

**Buttons to change between Electronics, Jewellery and Fashion:** each one is its own shop, so set up the jewellery and fashion shops first. The one command in the next part also adds these buttons. By hand it is:
1. In `.env` of **all three** folders add the same line, with your own addresses:
```
DEMO_SHOPS=Electronics=https://demo.webrik.in,Jewellery=https://jewels.webrik.in,Fashion=https://fashion.webrik.in
```
2. In `.env` of the jewellery and fashion folders **only**, also add `DEMO_MODE=true`. Their websites then show the **Try designs** panel and have no checkout. Never add it to the Etzin folder or to a shop that sells.
3. In each folder run `docker compose up -d --build`.

The buttons appear above the header and in the panel. What a client changed in the design goes along to the next shop. Buttons show only when at least two shops are listed.

The demo shares the shop server with the real shop: messages, sign-ups and accounts made there arrive in your real admin.

## A jewellery or fashion shop (a new shop, or a sample to show buyers)
Each shop is its own copy: its own folder, database, addresses and admin. The Etzin shop is not touched. Each shop needs about as much memory as the Etzin shop uses: compare `docker stats --no-stream` with `free -h` first.

**The quick way, for the demo shops.** As `deploy` on the VPS, one after the other:
```bash
sudo mkdir -p /opt/shop-jewels /opt/shop-fashion && sudo chown deploy:deploy /opt/shop-jewels /opt/shop-fashion
cd /opt/commerce-medusa && git pull
bash scripts/new-shop.sh jewellery
bash scripts/new-shop.sh fashion
```
Each one makes the settings with new secrets, builds the shop, fills it with sample products and adds the buttons between the demos. It stops before changing anything if memory or disk space is short. If it stops halfway, fix what it says and run the same command again. At the end it prints what is left for you: the DNS records, the two CloudPanel proxies and your admin user. Pushes to `main` then update these shops too (`ALSO_UPDATE` in the Etzin `.env`).

**By hand, for a buyer's shop that sells** (no demo panel, and it is not updated by your pushes):

1. Add `A` records for its two addresses, for example `jewels.webrik.in` and `jewels-api.webrik.in`.
2. Get a second copy of the code, in its own folder:
```bash
sudo mkdir -p /opt/shop-jewels && sudo chown deploy:deploy /opt/shop-jewels
git clone https://github.com/code-crunch07/commerce-medusa.git /opt/shop-jewels
cd /opt/shop-jewels
cp .env.example .env
nano .env
```
3. In this `.env`: set `COMPOSE_PROJECT_NAME=jewels`, the two addresses, ports nobody uses (for example `SHOP_PORT=3070` and `API_PORT=3071`), and **new** random values for every secret, `INTEGRATIONS_KEY` included. Put `MEDUSA_PUBLISHABLE_KEY=later` for now. Leave `PHOTOS_DIR` empty.
4. Start the shop server and fill it with the sample shop. Change the name in quotes:
```bash
docker compose up -d --build backend
docker compose exec backend npx medusa exec ./src/scripts/setup-jewellery.js "Aarna Jewels"
```
   For a clothes shop, use this second line instead (and `fashion` in place of `jewels` in the steps above, with its own addresses and ports):
```bash
docker compose exec backend npx medusa exec ./src/scripts/setup-fashion.js "Mogra Street"
```
   The last line it prints is the public key. Put it in `.env` as `MEDUSA_PUBLISHABLE_KEY`.
5. Start the website, and make the first admin user:
```bash
docker compose up -d --build
docker compose exec backend npx medusa user -e YOUR_EMAIL -p A_STRONG_PASSWORD
```
6. In CloudPanel add the two reverse proxies and certificates, as in step 4 above, with these ports.

The setup stops by itself if the shop already has other products, so it can never overwrite a shop in use.

**Before a buyer sells anything**, change these in the admin:
- **Contact and offer**: phone, WhatsApp, email and address are samples. The shop name and type are on the same page.
- **Products**: names, prices, weights and photos are samples. For jewellery, metal, purity and stones are in **Jewellery details** on each product. Fill in **Hallmark or certificate** only for pieces that have one. For clothes, fabric, fit, care, country of origin and the size chart are in **Clothing details**. The sample measurements are examples: replace them with your own.
- **GST**: 3% for jewellery and 5% for clothes are filled in as samples. The rate for clothes can depend on the price of the item. The buyer's accountant must confirm it.
- **Help pages** (returns, shipping, privacy, terms): they start from the Etzin texts with the shop's name. Each buyer must have them checked for their own business.
- **Hide from search engines** is on, under Integrations. Switch it off when the shop is ready.

To update this shop later: `cd /opt/shop-jewels && git pull && docker compose up -d --build`. The automatic updates below reach the Etzin folder and the folders in `ALSO_UPDATE`.

## Automatic updates (CI/CD)
Every push to `main` on GitHub checks the code, then logs in to the VPS, takes a database backup, rebuilds the Etzin containers and then the shops named in `ALSO_UPDATE`. Two updates never run at the same time. If one stops, the run's page on GitHub says at which step and shows the last messages from the server.
Add these in GitHub under **Settings > Secrets and variables > Actions**:

| Secret | Value |
|---|---|
| `VPS_HOST` | the VPS IP address |
| `VPS_USER` | `deploy` |
| `VPS_SSH_KEY` | a private SSH key made only for this (see below) |
| `VPS_PATH` | `/opt/commerce-medusa` |

Make the key on the VPS as `deploy`:
```bash
ssh-keygen -t ed25519 -f ~/.ssh/github_deploy -N ""
cat ~/.ssh/github_deploy.pub >> ~/.ssh/authorized_keys
cat ~/.ssh/github_deploy
```
Paste the last output into `VPS_SSH_KEY`. If the repository is private, the VPS also needs read access to it, for example a GitHub deploy key.
