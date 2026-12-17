# Putting your website online with Hostinger

A guide for beginners. Do the steps in order. The waiting (DNS) can take up to 24 hours.

**What you upload:** one file, [hostinger/upload/maharaja-website.tar.gz](hostinger/upload/maharaja-website.tar.gz).
It holds your website, products, photos, texts and settings. Your test orders, test customers, quotations made on this
computer and passwords are **not** in it. Don't give the file to others: it is your whole website.

**What has been tried:** the file was unpacked, installed, built and used on a Windows computer, and that worked.
The installer itself has not run on a real Hostinger server yet. If it stops, it says where, and you can run it again.

## Step 1. Buy a VPS, not "Web Hosting"

On Hostinger choose **VPS hosting**, plan **KVM 1** (4 GB memory) to start with. KVM 2 is faster; you can move up later.

Don't buy *Web*, *Business* or *Cloud* hosting for this website. Hostinger replaces the website's folder there at every
update, and your orders, customers and photos are kept in that folder.

You also need a **domain name**, for example `maharajacarpets.in`. You can buy it at Hostinger too.

## Step 2. Set up the VPS

Hostinger asks a few questions after you pay:

1. **Location**: India, if it is offered.
2. **Operating system**: **Plain OS**, then **Ubuntu 24.04**. No control panel.
3. **Root password**: choose a strong one and write it down. This is the key to your server.

When it is ready, open **VPS > Manage**. Write down the **IP address**. It looks like `123.45.67.89`.

(Wrong operating system? *VPS > Manage > OS & Panel > Operating System*. This erases everything on the server.)

## Step 3. Point your domain to the VPS

1. In Hostinger open **Domain portfolio**, click **Manage** next to your domain, then **DNS / Nameservers**.
2. Delete the existing **A**, **AAAA** and **CNAME** records named `@` or `www`. Leave the others, such as **MX** and
   **TXT**: those are for email. If this domain already has a website, that website goes offline now.
3. Add two records:

| Type | Name | Points to |
|---|---|---|
| A | `@` | your VPS IP address |
| A | `www` | your VPS IP address |

Domain bought somewhere else? Make the same two records in the DNS settings there.

## Step 4. Upload the file

On your own computer, open **PowerShell** (Start menu, type `powershell`). Paste this, but replace `YOUR-IP` first:

```powershell
scp "C:\YOUR-PROJECT-FOLDER\hostinger\upload\maharaja-website.tar.gz" root@YOUR-IP:/root/
```

- Asked *Are you sure you want to continue connecting?* Type `yes`.
- Asked for a password? Type the **root password**. Nothing shows while you type; that is normal.

Rather use a program with windows? Use **FileZilla**: host = your IP address, user `root`, the root password, port `22`.
Put the file in the folder `/root`.

## Step 5. Install the website

1. In Hostinger: **VPS > Manage > Web Console**. A black window opens. Allow pop-ups if the browser asks.
2. Paste this line and press Enter:

```bash
cd /root && tar -xzf maharaja-website.tar.gz && bash maharaja-website/hostinger/install.sh
```

3. Answer the questions: your domain, your email address, and a **new admin password** of 12 characters or more.
   Write it down. Don't use the one from your computer.
4. Wait 10 to 20 minutes and keep the window open. At the end it says **READY** with your website's address.

It does everything else by itself: the programs, database, https certificate, firewall, automatic start after a restart,
and a backup every night.

**"does not point to this server yet"?** The domain is not ready. Wait, then run the same line again. You can check at
`https://dnschecker.org` whether your domain shows your VPS IP address.

## Step 6. Sign in and check

Open `https://your-domain/admin` and sign in with the email address and password from step 5. Then, in this order:

1. **Settings**: address, state, phone, WhatsApp number, email, GSTIN.
2. **Products**: the 36 products are examples with made-up prices. Add your own, then use *Remove all demo products*.
   Also look at *Brands* and *Coupons*, and remove what you don't want. The coupon `WWW` is switched on.
3. **Website content > Policies**: privacy, returns, shipping and terms.
4. **Quotation Management > Company Quotation Settings**: GSTIN, bank details, terms.
5. **Website design**: choose the look you want. You can change it at any time.
6. On your phone: open the website, make an account, book a service, ask for a quotation.

## Step 7. Email and online payment

Without these the website works, but it sends no emails and can't take online payments. In the Web Console:

```bash
nano /srv/maharaja/site/.env
```

Fill in between the quotes, for example with an email address from Hostinger:

```ini
SMTP_HOST="smtp.hostinger.com"
SMTP_PORT="465"
SMTP_USER="orders@your-domain.in"
SMTP_PASSWORD="the password of that mailbox"
SMTP_FROM="Maharaja Carpets <orders@your-domain.in>"
```

The Razorpay keys go in the same file. Start with the **test** keys; [DEPLOYMENT.md](DEPLOYMENT.md) parts 7 and 8 explain
the trial and the change to live keys. Save with **Ctrl+O**, **Enter**, **Ctrl+X**, then restart:

```bash
systemctl restart maharaja
```

## Step 8. Open for customers

When everything is right: *Admin > SEO*, tick **Allow search engines to list this website**. It is off until then, so
Google doesn't show an unfinished website.

## Later

**Update the website** after changes on your computer. Make a new file, upload it (step 4) and run the line of step 5
again. Your online orders, customers, products and photos stay as they are; a backup is made first. The website is
offline for some minutes. Products and settings you change **online** stay online: they don't come back to your computer.

```powershell
npm run package:hostinger
```

| I want to | In the Web Console |
|---|---|
| See if it is running | `systemctl status maharaja` |
| Restart it | `systemctl restart maharaja` |
| See errors | `journalctl -u maharaja -n 50 --no-pager` |
| Set a new admin password | `bash /srv/maharaja/site/hostinger/admin-password.sh` |
| Back up now | `bash /srv/maharaja/site/hostinger/backup.sh` |

**Copy a backup to your computer now and then.** The nightly ones are on the server, and are lost if the server is:

```powershell
scp -r root@YOUR-IP:/srv/maharaja/backups "$HOME\Documents\website-backups"
```

They hold your customers' details, so keep them private. How to put a backup back is in [DEPLOYMENT.md](DEPLOYMENT.md).

**Never share** the root password, the admin password or the `.env` file, in chat or by email.
