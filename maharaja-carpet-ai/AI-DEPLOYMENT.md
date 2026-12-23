# Putting the AI copy online (only after you approve the test report)

**Nothing has been deployed.** Do not do these steps until you have read `AI-TEST-REPORT.md` and agreed.

The AI copy must be a **separate website with a separate database**. It must never share anything with the live
site: not a database, not keys, not a Vercel project. If you paste the live site's database address by mistake, the
copy stops itself, but please don't rely on that.

## What you will need (and who pays)

| What | Why | Cost (check the providers' current prices) |
|---|---|---|
| A **new** Supabase project | The copy's own database and photos | Free to try. The paid plan has backups |
| A **new** Vercel project | Runs the copy | Hobby (free) is for non-commercial use only; a business site needs Pro |
| Claude API key (console.anthropic.com) | The AI assistants | Pay per use. Claude Opus 5.5 is billed per million tokens read and written. Set a monthly spend limit in the Console before you switch the AI on |
| Meta Business account + WhatsApp Business Platform number | WhatsApp automation | Meta charges per conversation or message by category for India. The number must **not** be in use in the normal WhatsApp app. Business verification can take days |
| WhatsApp message templates (e.g. booking reminder) | Messages more than 24 hours after the customer last wrote | Approved by Meta, usually within a day |

## Steps

### 1. Database
Follow **Step 1** of `VERCEL-GUIDE.md` to make a **new** Supabase project, for example “maharaja-carpet-ai”. Don't
reuse the live project.

### 2. Settings file
In this folder (`maharaja-carpet-ai`), copy `.env.online.example` to `.env.online`. Fill it with the **new** project's
values, then add the AI lines from `.env.example`:

- `ANTHROPIC_API_KEY`
- `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_APP_SECRET`
- `CRON_SECRET`: 32 or more random characters

Leave out any line you don't have yet; that part simply stays off.

### 3. Fill the database
Run `npm install`, then `npm run online:setup`, in this folder. This creates the tables, including the 11 AI tables,
and marks the database as the AI copy.

### 4. Vercel
1. In Vercel, **Add New > Project**, and pick the same GitHub repository.
2. Set **Root Directory** to `maharaja-carpet-ai`. This is what keeps it apart from the live site.
3. Import `.env.online` under Environment Variables, as in `VERCEL-GUIDE.md`. Set `NEXT_PUBLIC_SITE_URL` to the new
   project's address.
4. Deploy. The automation (`vercel.json`, a Vercel Schedule every 15 minutes) is set up by itself. If Vercel
   refuses the `schedules` part of `vercel.json`, the feature is not available on that account yet: tell the developer.

### 5. Staging first
For the first weeks, use the copy as staging. Give its address only to staff, and keep:

- **AI assistants on** only after you have set a spend limit in the Claude Console;
- **WhatsApp auto-replies off**, so every AI answer waits in Approvals and you can read what it would have said.

Try it with **Automation settings > Try it as a customer** before WhatsApp is connected.

Turn on **two-step sign-in** for the owner account (My account > Two-step sign-in) and for every admin, and keep the
recovery codes somewhere safe, away from the phone.

### 6. WhatsApp (when Meta has approved you)
In Meta for Developers > your app > WhatsApp > Configuration:

- **Callback URL**: `https://<copy address>/api/webhooks/whatsapp`
- **Verify token**: your `WHATSAPP_VERIFY_TOKEN`
- **Subscribe** to `messages`

Send a test message from your own phone. It should appear in **Chats**.

## Rollback

| Problem | What to do |
|---|---|
| A new version of the copy misbehaves | Vercel > the copy's project > Deployments > the previous one > **Instant Rollback** |
| The AI says wrong things | Automation settings: switch **AI assistants on** off. Nothing AI runs after that; leads, complaints and approvals keep working |
| Remove the AI tables completely | Make a backup (`npm run online:backup`), then run `prisma/rollback/20261218100000_ai_business_centre.down.sql` in the Supabase SQL editor of the **copy's** project, and delete that migration's row from `_prisma_migrations`. Shop data is untouched |
| Owner locked out (lost phone and recovery codes) | `npm run online:password` with the copy's `.env.online`: it sets a new password and turns two-step sign-in off |
| Remove two-step sign-in | Run `prisma/rollback/20261218120000_staff_two_step.down.sql` in the **copy's** Supabase SQL editor and delete that migration's row from `_prisma_migrations` |
| Data went wrong | `npm run online:restore -- backups/online-...` puts a backup back (it asks first) |

The live website is not affected by any of this.

## Keep safe

- The copy's keys are different from the live site's. Never copy one into the other.
- Make a backup every week: `npm run online:backup`.
- The Claude bill: check the Claude Console monthly. The owner dashboard shows token use, too.
