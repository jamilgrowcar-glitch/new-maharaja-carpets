# Put the shop online with Supabase and Vercel

Supabase keeps the database and the photos. Vercel runs the website. Do the steps in order.

**Costs.** Both have a free plan for trying things out. Vercel's free "Hobby" plan is for personal, non-commercial use,
so a real shop needs its paid plan. A free Supabase project pauses after a quiet week and has no automatic backups.
Check today's prices on both websites.

**Keep secret:** the database password and the key that starts with `sb_secret_`. Never put them in a chat, an email or on GitHub.

## Step 1. Supabase

1. Make a free account on supabase.com and create a **new project**. Choose the region **Mumbai** if it is offered.
2. Choose a long database password with **only letters and numbers**, and save it somewhere safe.
3. Turn off **Enable Data API** (Integrations > Data API). The shop doesn't use it, and off is safer.

## Step 2. The settings file

In this folder, copy `.env.online.example`, name the copy `.env.online`, and open it in Notepad. Fill in three lines:

| Line | Where to find it in Supabase |
|---|---|
| `DATABASE_URL` | Click **Connect** at the top, choose **Transaction pooler**, copy the address. Put your own password in place of `[YOUR-PASSWORD]` |
| `SUPABASE_URL` | In the same **Connect** window, the project URL (`https://....supabase.co`) |
| `SUPABASE_SECRET_KEY` | **Settings > API Keys**, the **secret** key (starts with `sb_secret_`) |

Git is told to ignore `.env.online`, so it does not go to GitHub.

## Step 3. Copy the shop to Supabase

Open a terminal in this folder and run these, one after the other:

```
npm install
```

```
npm run online:setup
```

It makes the tables, makes a private store for files, and copies products, services, texts, settings and pictures from the folder
`new maharaja` next to this one. It asks for the email address and a **new** password for your online admin sign-in. Customers, orders,
bookings and quotations are not copied. Your shop on this computer is only read, never changed.

## Step 4. Vercel

1. On vercel.com choose **Continue with GitHub**, then **Add New > Project**, and import the repository `new-maharaja-carpets`.
2. Before you click Deploy, open **Environment Variables** and choose **Import .env**. Pick your `.env.online` file. Mark the
   database address and the secret key as secret if Vercel asks.
3. Click **Deploy** and wait for the address ending in `.vercel.app`.

## Step 5. Check it

- Open the shop, then the address with `/admin` at the end, and sign in with the new password from step 3.
- Upload a product photo and look at it in the shop.
- Make a test booking with a photo, and open it in admin.
- Google is kept out until you allow it in **Admin > SEO**.

Online payments and emails stay off until you add the `RAZORPAY_...` and `SMTP_...` lines from `.env.example` in Vercel.
With your own domain, also add `NEXT_PUBLIC_SITE_URL` (for example `https://www.yourshop.in`) and deploy again.

## Afterwards

| Command | What it does |
|---|---|
| `npm run online:backup` | Saves the online database and all files in `backups`. Do this every week |
| `npm run online:restore -- backups/online-...` | Puts a backup back. It replaces everything online, and asks first |
| `npm run online:password` | A new password for a staff member who can't sign in |

- Every push to the `main` branch on GitHub makes a new version online by itself.
- Uploads are limited to about 4 MB per form, because Vercel accepts no more. Photos are made smaller automatically.
- Extra lock: in Supabase's Database settings, under **SSL Configuration**, switch on **Enforce SSL**. To check the certificate too,
  download it there and put its text in `DATABASE_CA_CERT`.
