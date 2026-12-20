# Put the shop online with AWS Amplify

Supabase keeps the database and the photos, exactly as with Vercel. Amplify runs the website instead of Vercel.
Do the steps in order. Nothing here changes the Vercel site; it stays online until you move your domain.

**Keep secret:** the database password and the key that starts with `sb_secret_`. Never put them in a chat, an email or on GitHub.

## Step 1. Check the AWS Region

In AWS Settings, open your project, then **Additional info**, and read **Region**.
The database is in Mumbai. A project in Sydney works, but every page is slower for customers in India.
To get Mumbai you need an AWS account made with **Sign up for AWS (advanced)**, where you choose the Region.

## Step 2. Spending

Amplify's free plan has little computing time each month, so a real shop needs the paid plan.
If your project uses the paid plan, set a **spend limit** for it in AWS Settings first.

## Step 3. Connect GitHub

1. Open the project in the AWS console and go to **Amplify**.
2. Create a new app, choose **GitHub**, allow access, and pick the repository `new-maharaja-carpets`.
3. Choose the branch `amplify-setup` for a first try. Amplify reads its build settings from `amplify.jsonc`.

## Step 4. Settings (environment variables)

Add these in the app's environment variables before the first build. Mark the database address and the secret key as secrets.

| Name | Value |
|---|---|
| `DATABASE_URL` | Same as in `.env.online` (Supabase, Transaction pooler) |
| `SUPABASE_URL` | Same as in `.env.online` |
| `SUPABASE_SECRET_KEY` | Same as in `.env.online` |
| `NEXT_PUBLIC_SITE_URL` | The address Amplify gives the app, later your own domain, e.g. `https://www.yourshop.in` |
| `RAZORPAY_...`, `SMTP_...`, `BUSINESS_...` | Only when you want payments and emails, as in `.env.example` |
| `AMPLIFY_MIGRATE` | `true` only for the live shop's branch (`main`). Leave it out for try-outs |

The build stops with a clear message if one of the first four is missing.

## Step 5. Build and check

- Start the build and wait for the address Amplify shows.
- Open the shop, then `/admin`, and sign in.
- Upload a product photo and look at it in the shop.
- Make a test booking with a photo, and open it in admin.

## Step 6. Your own domain

In the app, open **Custom domains**, add your domain, and copy the records Amplify shows into GoDaddy's DNS page.
HTTPS is set up for you. If Amplify asks for a CNAME on the bare domain, GoDaddy can't hold it: move the domain's DNS to
Route 53 first, copying your email (MX) records. Then set `NEXT_PUBLIC_SITE_URL` to the new address and build again.
If online payments are on, change Razorpay's webhook to `https://YOUR-DOMAIN/api/webhooks/razorpay`.

## Afterwards

- Every push to the connected branch makes a new version online by itself.
- Backups work as before: `npm run online:backup` (see VERCEL-GUIDE.md).
- When the domain points at Amplify and everything works, turn off the Vercel project so only one shop is live.
