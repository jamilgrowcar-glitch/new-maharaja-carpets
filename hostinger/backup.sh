#!/usr/bin/env bash
# Runs every night. Makes a checked backup and keeps the newest 30.
set -euo pipefail
cd /srv/maharaja/site
npm run --silent backup
cd /srv/maharaja/backups
ls -1d 20??-??-??-??-??-?? | sort | head -n -30 | xargs -r rm -rf --