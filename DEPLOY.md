# Putting Etzin online (Hostinger VPS, Docker, CloudPanel)

The shop runs as three Docker containers: the database, the shop server (with the admin at `/app`) and the website.
Both apps listen only on the server itself. CloudPanel puts them on your domains with HTTPS.

| Address | What it is | Container port |
|---|---|---|
| `https://etzin.in` (and `www`) | the website | 8000 |
| `https://api.etzin.in` | the shop server, admin at `https://api.etzin.in/app` | 9000 |

## 1. Point the domains at the VPS
At your domain registrar, add `A` records for `etzin.in`, `www.etzin.in` and `api.etzin.in` with your VPS IP address.

## 2. Install Docker on the VPS (once)
```bash
curl -fsSL https://get.docker.com | sh
```

## 3. Get the code
```bash
git clone https://github.com/code-crunch07/commerce-medusa.git
cd commerce-medusa
cp .env.example .env
nano .env
```
Fill in `.env` as the comments say. `INTEGRATIONS_KEY` must be copied exactly from `apps/backend/.env` on your computer, or the keys saved under Integrations have to be typed again.

## 4. Move the database (once)
On your computer, in this folder:
```bash
sh scripts/export-db.sh etzin.in api.etzin.in
scp backups/etzin.sql root@YOUR_VPS_IP:commerce-medusa/backups/
```
On the VPS:
```bash
mkdir -p backups   # before the scp above, if needed
sh scripts/import-db.sh
docker compose up -d --build
```
The first start takes a few minutes, because the website is built when it starts. Check with `docker compose ps` and `docker compose logs -f`.

## 5. Add the sites in CloudPanel
For each of the two domains: **Sites > Add Site > Create a Reverse Proxy**.
- `etzin.in`, reverse proxy URL `http://127.0.0.1:8000`. Add `www.etzin.in` as an alias.
- `api.etzin.in`, reverse proxy URL `http://127.0.0.1:9000`.

Then for each site, open **SSL/TLS > Actions > New Let's Encrypt Certificate**.

For `api.etzin.in`, open **Vhost** and add inside the `location /` block, so photos up to 10 MB can be uploaded:
```
client_max_body_size 10m;
```

## 6. After it is online
- In the admin, under Integrations, switch from Razorpay test keys to live keys, and add the webhook `https://api.etzin.in/hooks/payment/razorpay_razorpay`.
- Update the Google login and MSG91 settings with the new addresses if you use them.
- Daily backup: `crontab -e` and add `0 3 * * * cd /root/commerce-medusa && sh scripts/backup-db.sh`.

## Automatic updates (CI/CD)
Every push to `main` on GitHub checks the code, then logs in to the VPS, takes a database backup and rebuilds the containers.
Add these in GitHub under **Settings > Secrets and variables > Actions**:

| Secret | Value |
|---|---|
| `VPS_HOST` | the VPS IP address |
| `VPS_USER` | the user that owns the folder, for example `root` |
| `VPS_SSH_KEY` | a private SSH key made only for this. Put its public half in that user's `~/.ssh/authorized_keys` |
| `VPS_PATH` | the project folder, for example `/root/commerce-medusa` |

Make the key on the VPS with `ssh-keygen -t ed25519 -f ~/.ssh/github_deploy -N ""`, add `~/.ssh/github_deploy.pub` to `~/.ssh/authorized_keys`, and paste the content of `~/.ssh/github_deploy` into `VPS_SSH_KEY`.
If the repository is private, the VPS also needs read access to it, for example a GitHub deploy key.
