#!/usr/bin/env bash
# Puts the Maharaja Carpets website on an Ubuntu server (Hostinger VPS), or updates it.
# Run as root:  bash maharaja-website/hostinger/install.sh
# It is safe to run again: the live database, photos, customer files and .env are never replaced.
set -Eeuo pipefail

BASE=/srv/maharaja
SITE=$BASE/site
DB=$SITE/prisma/live.db
SRC="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
export DEBIAN_FRONTEND=noninteractive NEEDRESTART_MODE=a

step() { printf '\n\033[1;32m== %s\033[0m\n' "$1"; }
stop() { printf '\n\033[1;31m%s\033[0m\n' "$1"; exit 1; }
trap 'printf "\n\033[1;31mIt stopped at line %s of install.sh. Copy the last 30 lines above and ask for help.\nYou can safely run the same command again.\033[0m\n" "$LINENO"' ERR
as_site() { HOME=$BASE runuser -u maharaja -- "$@"; }

[ "$(id -u)" = 0 ] || stop "Run this as root."
command -v apt-get >/dev/null || stop "This needs a server with Ubuntu."
[ "$SRC" != "$SITE" ] || stop "Run the copy from the file you uploaded, not the one in $SITE."

FIRST=yes
[ -f "$DB" ] && FIRST=no

step "Questions"
OLD=""
[ -f "$SITE/.env" ] && OLD="$(sed -n 's/^NEXT_PUBLIC_SITE_URL="https:\/\/\(.*\)"$/\1/p' "$SITE/.env" | head -n 1)"
while :; do
  read -rp "Your domain, for example maharajacarpets.in${OLD:+ [Enter = $OLD]}: " DOMAIN
  DOMAIN="${DOMAIN:-$OLD}"
  DOMAIN="$(printf '%s' "$DOMAIN" | tr 'A-Z' 'a-z' | sed -E 's#^https?://##; s#/.*$##; s#^www\.##; s#[[:space:]]##g')"
  [[ "$DOMAIN" =~ ^([a-z0-9-]+\.)+[a-z]{2,}$ ]] && break
  echo "That is not a domain name. Try again."
done
while :; do
  read -rp "Your email address (for the security certificate$([ $FIRST = yes ] && echo ' and your admin sign-in')): " EMAIL
  [[ "$EMAIL" =~ ^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$ ]] && break
  echo "That is not an email address. Try again."
done
if [ $FIRST = yes ]; then
  while :; do
    read -rsp "Choose a NEW admin password, 12 characters or more (nothing shows while you type): " PASSWORD; echo
    read -rsp "The same password again: " AGAIN; echo
    [ ${#PASSWORD} -ge 12 ] || { echo "Too short."; continue; }
    [ "$PASSWORD" = "$AGAIN" ] || { echo "The two are not the same."; continue; }
    break
  done
fi
echo "The free https certificate comes from Let's Encrypt. Their terms: https://letsencrypt.org/repository/"
read -rp "Type yes to accept them: " TERMS
[ "$TERMS" = yes ] || stop "Nothing was installed."

step "1 of 8  Server programs (a few minutes)"
APT="apt-get -y -o DPkg::Lock::Timeout=600"
$APT update
$APT install curl ca-certificates rsync nginx certbot python3-certbot-nginx build-essential python3 ufw cron bind9-dnsutils iproute2
if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" != 26 ]; then
  curl -fsSL https://deb.nodesource.com/setup_26.x -o /tmp/node-setup.sh
  bash /tmp/node-setup.sh
  $APT install nodejs
fi
echo "Node.js $(node -v)"
timedatectl set-timezone Asia/Kolkata || true
# Small servers need some extra room to build the website.
if [ "$(awk '/MemTotal|SwapTotal/ {s += $2} END {print int(s / 1024)}' /proc/meminfo)" -lt 5000 ] && [ ! -f /swapfile ]; then
  fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile >/dev/null && swapon /swapfile
  echo "/swapfile none swap sw 0 0" >> /etc/fstab
fi

step "2 of 8  Website files"
id maharaja >/dev/null 2>&1 || adduser --system --group --home "$BASE" --shell /usr/sbin/nologin maharaja
mkdir -p "$SITE" "$BASE/backups"
chown maharaja:maharaja "$BASE" "$SITE" "$BASE/backups"
chmod 750 "$BASE"; chmod 700 "$BASE/backups"
if [ $FIRST = no ]; then
  echo "The website is already here: this is an update. Backing up first."
  if ! (cd "$SITE" && as_site npm run --silent backup); then
    # The normal backup needs the website's own parts. Without them: stop the site and copy the files.
    systemctl stop maharaja || true
    PLAIN="$BASE/backups/plain-$(date +%Y%m%d-%H%M%S)"
    mkdir -p "$PLAIN"; cp -a "$SITE"/prisma/live.db* "$SITE/storage" "$SITE/public/uploads" "$PLAIN/"
  fi
  systemctl stop maharaja || true
fi
rsync -a --delete --exclude=/.env --exclude=/node_modules --exclude=/.next --exclude=/storage --exclude=/public/uploads \
  --exclude='/prisma/*.db*' --exclude=/hostinger/starter "$SRC/" "$SITE/"
mkdir -p "$SITE/public/uploads" "$SITE/storage"

if [ ! -f "$SITE/.env" ]; then
  cat > "$SITE/.env" <<EOF
DATABASE_URL="file:./prisma/live.db"
NEXT_PUBLIC_SITE_URL="https://$DOMAIN"
BACKUP_DIR="$BASE/backups"

# Online payment (Razorpay). Start with the test keys.
RAZORPAY_KEY_ID=""
RAZORPAY_KEY_SECRET=""
RAZORPAY_WEBHOOK_SECRET=""
ALLOW_LIVE_PAYMENTS="false"

# Email
SMTP_HOST=""
SMTP_PORT="587"
SMTP_USER=""
SMTP_PASSWORD=""
SMTP_FROM=""
EOF
else
  sed -i "s#^NEXT_PUBLIC_SITE_URL=.*#NEXT_PUBLIC_SITE_URL=\"https://$DOMAIN\"#" "$SITE/.env"
fi
if [ $FIRST = yes ]; then
  # The database comes last and under its real name only when complete, so a stopped first run starts over cleanly.
  cp -r "$SRC/hostinger/starter/uploads/." "$SITE/public/uploads/" 2>/dev/null || true
  cp -r "$SRC/hostinger/starter/storage/." "$SITE/storage/" 2>/dev/null || true
fi
chown -R maharaja:maharaja "$SITE"
chmod 600 "$SITE/.env"

step "3 of 8  Website parts (a few minutes)"
cd "$SITE"
as_site npm ci --no-audit --no-fund

step "4 of 8  Database"
if [ $FIRST = yes ]; then
  install -o maharaja -g maharaja -m 600 "$SRC/hostinger/starter/database.db" "$SITE/prisma/new.db"
  DATABASE_URL="file:./prisma/new.db" as_site npx prisma migrate deploy
  export ADMIN_EMAIL="$EMAIL" ADMIN_PASSWORD="$PASSWORD"
  DATABASE_URL="file:./prisma/new.db" as_site npx tsx prisma/create-admin.ts
  unset ADMIN_EMAIL ADMIN_PASSWORD PASSWORD AGAIN
  mv "$SITE/prisma/new.db" "$DB"
else
  as_site npx prisma migrate deploy
fi

step "5 of 8  Building the website (a few minutes)"
as_site npm run build

step "6 of 8  Starting it"
cat > /etc/systemd/system/maharaja.service <<EOF
[Unit]
Description=Maharaja Carpets website
After=network.target

[Service]
User=maharaja
WorkingDirectory=$SITE
Environment=NODE_ENV=production
Environment=TZ=Asia/Kolkata
ExecStart=$(command -v node) node_modules/next/dist/bin/next start -H 127.0.0.1 -p 3000
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload
systemctl enable maharaja
systemctl restart maharaja
UP=no
for _ in $(seq 1 30); do
  if curl -fsS -o /dev/null http://127.0.0.1:3000/; then UP=yes; break; fi
  sleep 2
done
[ $UP = yes ] || { journalctl -u maharaja -n 30 --no-pager; stop "The website does not start. The reason is in the lines above."; }
echo "The website is running."
printf '0 2 * * * maharaja bash %s/hostinger/backup.sh >> %s/backup.log 2>&1\n' "$SITE" "$BASE" > /etc/cron.d/maharaja-backup

step "7 of 8  Firewall and web address"
ufw allow 22/tcp >/dev/null; ufw allow 80/tcp >/dev/null; ufw allow 443/tcp >/dev/null
ufw --force enable

IP="$(ip -4 route get 1.1.1.1 | sed -n 's/.* src \([0-9.]*\).*/\1/p')"
points() { dig +short A "$1" @1.1.1.1 | grep -qxF "$IP"; }
NAMES="$DOMAIN"
points "www.$DOMAIN" && NAMES="$DOMAIN www.$DOMAIN"

proxy() {
  cat <<'EOF'
    client_max_body_size 30m;
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_read_timeout 120s;
    }
EOF
}
CONF=/etc/nginx/sites-available/maharaja
use_conf() { ln -sf "$CONF" /etc/nginx/sites-enabled/maharaja; rm -f /etc/nginx/sites-enabled/default; nginx -t; systemctl reload-or-restart nginx; }
CERT=/etc/letsencrypt/live/maharaja
if [ ! -f "$CERT/fullchain.pem" ] || ! grep -q "server_name $DOMAIN " "$CONF" 2>/dev/null; then
  { echo "server {"; echo "    listen 80;"; echo "    listen [::]:80;"; echo "    server_name $DOMAIN www.$DOMAIN;"; proxy; echo "}"; } > "$CONF"
  use_conf
fi

step "8 of 8  https"
if ! points "$DOMAIN"; then
  trap - ERR
  stop "The website is installed, but $DOMAIN does not point to this server yet.
In your domain's DNS settings, make an A record: name @, value $IP (and the same for www).
Wait until it works (minutes, sometimes up to 24 hours) and run the same command again."
fi
ARGS=(); for n in $NAMES; do ARGS+=(-d "$n"); done
certbot certonly --nginx --non-interactive --agree-tos -m "$EMAIL" --cert-name maharaja --keep-until-expiring --expand \
  --renew-with-new-domains --deploy-hook "systemctl reload nginx" "${ARGS[@]}"
{
  echo "server {"; echo "    listen 80;"; echo "    listen [::]:80;"; echo "    server_name $DOMAIN www.$DOMAIN;"
  echo "    return 301 https://$DOMAIN\$request_uri;"; echo "}"
  ssl() { echo "    listen 443 ssl http2;"; echo "    listen [::]:443 ssl http2;"; echo "    ssl_certificate $CERT/fullchain.pem;"; echo "    ssl_certificate_key $CERT/privkey.pem;"; echo "    ssl_protocols TLSv1.2 TLSv1.3;"; }
  if [ "$NAMES" != "$DOMAIN" ]; then
    echo "server {"; ssl; echo "    server_name www.$DOMAIN;"; echo "    return 301 https://$DOMAIN\$request_uri;"; echo "}"
  fi
  echo "server {"; ssl; echo "    server_name $DOMAIN;"; proxy; echo "}"
} > "$CONF"
use_conf
sleep 2
curl -fsS -o /dev/null "https://$DOMAIN/" || stop "https does not answer yet. Wait a minute and open https://$DOMAIN in your browser."

printf '\n\033[1;32mREADY.\033[0m\n  Website: https://%s\n  Admin:   https://%s/admin\n' "$DOMAIN" "$DOMAIN"
[ "$NAMES" != "$DOMAIN" ] || echo "  Note: www.$DOMAIN does not point to this server yet. Add an A record for www, then run the same command again."