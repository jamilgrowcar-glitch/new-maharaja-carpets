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

## Steps (no commands to type)

Never put a password or key in a chat, an email or on GitHub. They go only into Vercel's settings page.

### 1. Database (Supabase)
1. On supabase.com make a **new project**, for example "maharaja-ai-trial". Region **Mumbai** if offered.
2. Choose a long database password with **only letters and numbers** and save it somewhere safe.
3. Switch **Enable Data API** off. The site doesn't use it.

Never reuse the live site's project. If its address is pasted by mistake, the copy stops itself.

### 2. The code
The folder `maharaja-carpet-ai` must be on the repository's `main` branch (merge the pull request, after your approval),
or the new Vercel project's Production Branch must be set to the branch that holds it.

### 3. Website (Vercel)
1. **Create New > Project**, and import the same GitHub repository. Name it, for example, "maharaja-ai-trial".
2. Set **Root Directory** to `maharaja-carpet-ai`. This is what keeps it apart from the live site.
3. Add these **Environment Variables**, for all environments:

| Name | Value |
|---|---|
| `DATABASE_URL` | Supabase > **Connect** > **Transaction pooler**, with your password in place of `[YOUR-PASSWORD]` |
| `SUPABASE_URL` | The project URL (`https://....supabase.co`) |
| `SUPABASE_SECRET_KEY` | Supabase > Settings > API Keys, the **secret** key |
| `SITE_LOCK_PASSWORD` | The trial password you give to staff: 16 or more characters |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Your first admin sign-in (12 or more characters) |
| `CRON_SECRET` | 32 or more random letters and numbers |

4. **Deploy.** The first time, it makes the tables, the private file store, categories, services, demo products and your
   admin sign-in by itself (`scripts/first-setup.mjs`). It does this only while there is no staff account.
5. Open the address. The browser asks for the trial password (any user name). Then go to `/admin` and sign in. You must
   choose a new password straight away. Afterwards delete `ADMIN_PASSWORD` in Vercel.

The automation (`vercel.json`, a Vercel Schedule every 15 minutes) is set up by itself. If Vercel refuses the `schedules`
part, the feature is not available on that account yet: tell the developer.

**The lock.** Without `SITE_LOCK_PASSWORD` the site stays shut online; it never opens by accident. Opening it to everyone
is a separate decision: remove `SITE_LOCK_PASSWORD`, set `SITE_PUBLIC` to `yes`, and deploy again.

*With the shop's own data on a computer, `npm run online:setup` (see `VERCEL-GUIDE.md`) can be used before the first deploy
instead, to copy the real products.*

### 4. Later, when you want them
`ANTHROPIC_API_KEY` for the assistants (at most 300 runs in 24 hours; `AI_RUNS_PER_DAY` changes that), and the
`WHATSAPP_...` lines from `.env.example`. A line that is missing simply leaves that part off.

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
