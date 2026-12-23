# Maharaja Carpet AI: what was added

This folder is a **copy** of the live Maharaja Carpet website (see `COPY-VERIFICATION.md`). Everything the live site
does still works here, unchanged. On top of it there is a new admin section, **AI Business Centre**. The live website
and its database were not touched.

## What you get in the admin

| Screen | What it does | Who sees it (default roles) |
|---|---|---|
| Owner dashboard | Waiting approvals, new leads, follow-ups due, chats waiting, lead stages, where leads come from, AI use | Super Admin, Administrator, Sales Manager |
| Approvals | Everything the AI prepared that needs the owner: approve or reject, with a note | Decide: Super Admin only. View: dashboard roles |
| Leads (CRM) | Every enquiry in one list: website quote requests and bookings are added by themselves, WhatsApp chats too, phone and walk-ins by hand. Search, filters, stages, assignment, notes, AI score | Sales and Service roles |
| Follow-ups | Calls and messages due, planned by staff or by the automation for quiet leads | Sales and Service roles |
| Chats | WhatsApp conversations: read, reply, take over from the assistant, give back, close | Sales and Service roles (reply: Sales) |
| AI assistants | Chat with 9 staff assistants: sales, quotation, bookings, follow-ups, marketing, inventory, reporting, management, lead scoring | Super Admin, Administrator, Sales Manager, Sales Staff |
| Complaints | Numbered complaints (CMP-100001…), severity, who handles it, what was done | Service Manager, Sales Manager, Administrator |
| Automation settings | AI on/off, WhatsApp auto-replies on/off, languages, reminders, connections, a test chat, “run now”, AI run log | Super Admin only |
| Notifications (bell) | New leads, approvals, handed-over chats, complaints, due follow-ups | Everyone, their own |

Employees, inventory, payments, bookings, quotations and reports **already existed** in the website and were not
rebuilt. The AI assistants read them instead.

## The 10 AI agents

One customer-facing agent (**customer support**, for WhatsApp) and nine staff agents. A central engine
(`src/lib/ai/engine.ts`) runs whichever agent is needed and gives it only its own tools. Each tool:

- checks the staff member's role before it runs, so a Sales Staff member's assistant cannot read what that person
  cannot read;
- checks its input;
- reads real shop data. Prices come only from saved prices, never from the AI's imagination;
- never changes money, prices, bookings or quotations directly. It creates an **approval request** instead.

## What always waits for the owner

Final quotations, price changes, discounts, refunds, payment actions, bookings made by the AI, bulk campaigns,
public marketing posts, and any customer message that:

- mentions a rupee amount the AI could not find in the shop's own data, or
- arrives while “Let the assistant answer WhatsApp by itself” is off (the default).

Approving a **quotation**, **price change**, **booking** or **customer message** carries it out at once.
Approving a **discount, refund, payment, campaign or post** records the decision and tells you what to do by hand.
This system does not move money or post on social media by itself. That is on purpose.

## Safety

- **Its own database only.** The copy refuses to start, migrate or restore on a database that holds a shop but is not
  marked as this copy (`scripts/db-guard.mjs`, `src/instrumentation.ts`). So a pasted live `DATABASE_URL` stops it.
- **Additive migration** (`prisma/migrations/20261218100000_ai_business_centre`). It only adds 11 tables and new role
  permissions; nothing existing is changed. Row-level security is on for every new table. There is a tested undo
  script: `prisma/rollback/20261218100000_ai_business_centre.down.sql`.
- **The WhatsApp webhook** accepts only messages signed with your Meta app secret. The automation address
  accepts only the secret Vercel sends.
- **A chat goes to a person** when the customer writes complaint, refund, legal, police or consumer court words
  (English, Hindi, Bengali), or any word you add.
- **Every action** checks permission again on the server and is written to the Activity log.
- **Limits on use.** Each staff member can run the assistants at most 60 times an hour. On WhatsApp the assistant
  answers one chat at most 10 times an hour (then staff take over) and all chats together at most 120 times an hour,
  so a flood of messages can't run up the Claude bill. Every AI run is logged with its token count.
- **Prices.** A reply with a price that is not in the shop data waits for approval, with or without ₹ and also in
  Hindi or Bengali digits. Not caught: a price written only in words ("fifteen thousand"), or a bare number under 100
  with no price word near it. That is one reason to keep automatic replies off at first.
- **Keys** live only in the hosting settings. The admin shows “set up / not set up”, never a key.

## Choices made for you (and why)

- **Claude only, no OpenAI.** A second AI vendor means a second bill, a second set of keys and twice the testing, for
  no gain here. Model: Claude Opus 5.5 (change with `AI_MODEL`).
- **No n8n server.** The automations you need (follow-ups for quiet leads, booking reminders, expiring old
  approvals, answering missed chats) run inside the site, every 15 minutes through a
  Vercel Schedule. If you later want n8n, set
  `N8N_WEBHOOK_URL`: every event is sent there, signed.
- **Every 15 minutes, but quiet at night.** Vercel's free (Hobby) plan allows Schedules every 15 minutes (its older
  Cron Jobs only once a day). Booking reminders and follow-up planning happen only between 9 am and 9 pm India time.

## Two-step sign-in

Every staff member can turn it on under **My account > Two-step sign-in**: scan the QR code with Google
Authenticator, Microsoft Authenticator or a similar app, type the 6-digit code, and save the 8 recovery codes shown
once. After that, signing in asks for the password and then a code from the phone. A recovery code works once, for
when the phone is lost.

- An admin with "manage staff" can turn it off for another staff member (Staff > the person), but never for the
  owner, and never for themselves.
- The owner who loses both phone and recovery codes: `npm run online:password` resets the password and turns
  two-step off.
- Wrong codes count as failed sign-ins: 5 in a row lock the account for a while, as with passwords.

**Owner: turn it on for your own account.** The owner account can approve refunds, prices and campaigns; a stolen
password alone should not be enough.

## Not done (deliberately, or not possible yet)

- **Dark mode.** It would mean restyling all 58 existing admin screens, a big change for little business value.
- **A chat bubble on the public website.** Not built: every visitor could run up the AI bill, and spam is likely.
  WhatsApp is where your customers already are.
- **Automatic social posting, automatic refunds or payments.** These need the owner by your own rule, and they need
  accounts (Meta Business, Razorpay live) that the copy does not have.
- **Live tests against the real Claude, WhatsApp or n8n.** There are no keys yet, and this build machine cannot reach
  those services. See `AI-TEST-REPORT.md`.

See `AI-DEPLOYMENT.md` for putting it online.
