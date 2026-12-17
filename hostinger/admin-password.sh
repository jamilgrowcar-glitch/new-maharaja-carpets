#!/usr/bin/env bash
# Gives a staff member a new password:  bash /srv/maharaja/site/hostinger/admin-password.sh
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "Run this as root."; exit 1; }
read -rp "Staff email address: " ADMIN_EMAIL
read -rsp "New password (12 characters or more, nothing shows while you type): " ADMIN_PASSWORD; echo
read -rsp "The same password again: " AGAIN; echo
[ "$ADMIN_PASSWORD" = "$AGAIN" ] || { echo "The passwords are not the same. Nothing was changed."; exit 1; }
export ADMIN_EMAIL ADMIN_PASSWORD RESET_ADMIN=1 HOME=/srv/maharaja
cd /srv/maharaja/site
runuser -u maharaja -- npx tsx prisma/create-admin.ts