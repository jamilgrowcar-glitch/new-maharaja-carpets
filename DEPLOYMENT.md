# Putting the website online

**Using Hostinger, or new to this?** Follow [HOSTINGER-GUIDE.md](HOSTINGER-GUIDE.md): one file to upload, and an installer does the rest.

This guide explains the same setup in detail, for one Linux server (VPS) running Ubuntu. Give it to whoever sets up your server.

**What has and hasn't been tried.** The install, database setup, build, start, backup and restore steps
(part 4, and the backup parts of 8) were run on a clean copy of the project on Windows with Node.js 26.8, and they worked.
The server-only parts (Ubuntu, nginx, the https certificate, systemd, a real domain) have **not** been tried,
because there is no server yet. Do a full trial run (part 7) before you tell customers about the site.

## 1. What you need first

| Item | Notes |
|---|---|
| A VPS | Ubuntu 24.04 or newer, at least 2 GB memory, 20 GB disk. It must have a permanent disk |
| A domain name | With its DNS "A" record pointing to the server |
| Razorpay account | **Test** keys first. Live keys after Razorpay approves your business |
| An email account with SMTP | For order emails and password resets. Use an address on your own domain |
| Business details | Address, state, GSTIN, phone, email, WhatsApp number |
| Policies | Privacy, terms, shipping, returns and cancellation, checked by a lawyer |

**Hosting that will not work:** ordinary shared PHP hosting, and Vercel, Netlify or similar. The site keeps its
database, product photos and customer files on its own disk, and those services wipe or do not offer one.

**Run only one copy** of the site at a time. The SQLite database is made for a single server, which suits a
shop of this size. MySQL is *not* ready: it has never been tested here and needs new migrations.

## 2. Prepare the server

Install [Node.js](https://nodejs.org) 26 (the version the site was tested with), nginx and certbot. Then make a
user and a folder for the site:

```bash
sudo adduser --system --group --home /srv/maharaja maharaja
```

Copy the project into `/srv/maharaja/site`, **without** these, which belong to your own computer:

- `node_modules`, `.next`, `backups`, `.claude`
- `.env` (you make a new one below)
- `prisma/dev.db` (your test data)
- `storage` and `public/uploads`, unless you are moving real data across

## 3. Settings file

In `/srv/maharaja/site`, copy `.env.example` to `.env` and fill it in:

```ini
DATABASE_URL="file:./prisma/live.db"
NEXT_PUBLIC_SITE_URL="https://www.your-domain.in"

RAZORPAY_KEY_ID="rzp_test_..."
RAZORPAY_KEY_SECRET="..."
RAZORPAY_WEBHOOK_SECRET="a long random text you make up"
ALLOW_LIVE_PAYMENTS="false"

SMTP_HOST="..."
SMTP_PORT="587"
SMTP_USER="..."
SMTP_PASSWORD="..."
SMTP_FROM="Maharaja Carpets <orders@your-domain.in>"

ADMIN_EMAIL="you@your-domain.in"
ADMIN_PASSWORD="a new long password, not the one from your computer"
BACKUP_DIR="/srv/maharaja/backups"
```

Make sure only the site's user can read it:

```bash
sudo chown -R maharaja:maharaja /srv/maharaja && sudo chmod 600 /srv/maharaja/site/.env
```

Never email this file, put it in chat, or upload it to GitHub.

## 4. Install, create the database, build

Run these as the `maharaja` user, in `/srv/maharaja/site`, in this order:

```bash
npm ci
npx prisma migrate deploy
npm run db:seed
npm run build
```

- Use plain `npm ci`. Do not add `--omit=dev`: the database and build steps need those parts.
- `db:seed` adds the categories, services and your first admin account. A new database starts with no test
  orders, so real invoice numbers start from 1.
- **Never** run `npm run db:reset` on the server: it erases the database. Don't run `npm run db:demo` either.
- `NEXT_PUBLIC_SITE_URL` is built into the site. If you change it, run `npm run build` again and restart.

## 5. Keep it running

Create `/etc/systemd/system/maharaja.service`:

```ini
[Unit]
Description=Maharaja Carpets website
After=network.target

[Service]
User=maharaja
WorkingDirectory=/srv/maharaja/site
Environment=NODE_ENV=production
ExecStart=/usr/bin/node node_modules/next/dist/bin/next start -H 127.0.0.1 -p 3000
Restart=always

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl enable --now maharaja
```

`-H 127.0.0.1` matters: it stops people reaching the site except through nginx.

## 6. Web address and https

Create `/etc/nginx/sites-available/maharaja`, then link it into `sites-enabled`:

```nginx
server {
    listen 80;
    server_name www.your-domain.in your-domain.in;

    client_max_body_size 30m;   # product photos and customer drawings

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-For $remote_addr;
    }
}
```

Two lines that must stay as they are:

- `X-Forwarded-For $remote_addr` replaces whatever the visitor sent. The limit on wrong passwords relies on it.
- `Host $host` and `X-Forwarded-Host $host`: without them, the site refuses its own forms.

```bash
sudo nginx -t && sudo systemctl reload nginx && sudo certbot --nginx -d www.your-domain.in -d your-domain.in
```

**https is required, not optional.** Sign-in cookies are only sent over https, so over plain http nobody can
stay signed in. Choose one address (with or without `www`), use it in `NEXT_PUBLIC_SITE_URL`, and send the
other one to it.

Open only ports 22, 80 and 443 in the server's firewall.

## 7. Trial run with Razorpay test keys

1. In *Admin > SEO*, untick **Allow search engines to list this website**.
2. In *Admin > Settings*, fill in the business details. **State** decides CGST + SGST or IGST; **GSTIN** decides
   whether invoices are tax invoices.
3. In Razorpay (Test Mode), add a webhook to `https://www.your-domain.in/api/webhooks/razorpay` with the events
   `payment.captured`, `payment.failed` and `order.paid`, and the secret from `.env`.
4. On a real phone and on a computer, do each of these once:
   - [ ] Buy a product with a Razorpay **test card** and with **test UPI**. The order must show as paid.
   - [ ] Pay, then close the browser before it returns. The order must still become paid.
   - [ ] Let a payment fail. The order must stay unpaid.
   - [ ] Receive the order email and a password-reset email. Check the spam folder too.
   - [ ] Open the invoice PDF and check it with your accountant, including GST rates and HSN codes.
   - [ ] Book a service with a photo. Confirm, move and cancel it.
   - [ ] Request a quotation, send it from admin, approve it and pay it.
   - [ ] Sign in to admin, change your password, and add each staff member with their own account.

Test payments are marked TEST, use `TEST/…` invoice numbers and are left out of the sales reports.

## 8. Opening day

1. Add your real products, with prices, stock and photos you are allowed to use. If demo products were added,
   remove them with *Admin > Products > Remove all demo products*.
2. Fill in *Website content > Policies* with your reviewed policies.
3. Set your real time slots and working days, and your quotation terms.
4. In `.env`, put in the live Razorpay keys (`rzp_live_…`) and set `ALLOW_LIVE_PAYMENTS="true"`. Add the webhook
   again in Razorpay **Live Mode** with its own secret. Restart: `sudo systemctl restart maharaja`.
5. Make one small real purchase yourself, check it, and refund it in the Razorpay dashboard.
6. In *Admin > SEO*, tick **Allow search engines to list this website**. Submit
   `https://www.your-domain.in/sitemap.xml` in Google Search Console.
7. Start daily backups.

### Backups

```bash
npm run backup
```

This makes a checked copy of the database, product photos and customers' files in a new dated folder. It is
safe while the site is running. To run it every night at 2 am, add this with `sudo crontab -u maharaja -e`:

```
0 2 * * * cd /srv/maharaja/site && /usr/bin/npm run backup >> /srv/maharaja/backup.log 2>&1
```

Copy the backups to **another** place (another server or cloud storage): a backup on the same disk is lost with
it. They contain customers' details, so keep them private. The command never deletes old backups, so clear out
old ones yourself.

### Restoring a backup

1. Stop the site: `sudo systemctl stop maharaja`
2. Rename `prisma/live.db` to keep it. Copy the backup's `database.db` to `prisma/live.db`.
3. Copy the backup's `uploads` to `public/uploads`, and `storage` to `storage`.
4. Start the site: `sudo systemctl start maharaja`

Practise this once before opening day.

## 9. Updating the site later

1. `npm run backup`
2. Copy the new files in. Leave `.env`, `prisma/live.db`, `storage` and `public/uploads` alone.
3. Run:

```bash
npm ci && npx prisma migrate deploy && npm run build && sudo systemctl restart maharaja
```

If something is wrong, put the previous files back, restore the backup and build again.

## 10. If something goes wrong

| What you see | Likely cause |
|---|---|
| "Online payment is not set up yet" | Razorpay keys are missing from `.env`, or live keys without `ALLOW_LIVE_PAYMENTS="true"`. Restart after changing |
| Nobody can stay signed in | The site is opened over http, not https |
| Forms give an error when sent | nginx is not passing `Host` and `X-Forwarded-Host` |
| Photo upload fails (error 413) | `client_max_body_size` is missing |
| Paid in Razorpay but not in admin | Webhook address or secret is wrong. Check the webhook's delivery list in Razorpay |
| No emails | Check the `SMTP_*` values. Errors are in the log |
| Links in emails go to the wrong address | `NEXT_PUBLIC_SITE_URL` was changed without building again |

To see the log: `sudo journalctl -u maharaja -n 100`
