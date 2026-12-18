# AI Business Centre: test report

Date: 18 December 2026. Everything below was run on the copy (`maharaja-carpet-ai/`) with its own local
database, never the live one.

## Results

| Check | Result |
|---|---|
| Type check (`npx tsc --noEmit`) | Passed |
| All automated tests (`npx vitest run`) | **313 of 313 passed**: the 272 tests of the original website plus 41 new ones |
| Production build (`next build`) | Passed |
| Browser check (`scripts/smoke-check.mjs`): every page opened in Chromium, looking for errors, console errors and sideways scrolling on a phone | **No problems**: 250 public pages on desktop, 60 on a phone, and 74 admin page visits (every menu page including the 8 AI screens, on desktop and phone) |
| Database migration on a copy of the local database | Applied; the undo script also tested (tables removed, role permissions restored, products intact) |
| The original website after all this | Unchanged apart from one line in its `tsconfig.json`, which keeps the copy out of its build. Its type check passes. |

## What the new tests prove

Each test runs against a real, temporary PostgreSQL database with every migration applied.

**Database safety**
- The migration adds the tables and row-level security, and marks the database as this copy.
- The copy refuses a database without that mark.
- All AI switches start **off**.

**Leads**
- A website quote request makes one lead.
- A second request from the same phone joins that lead.
- The “add website enquiries as leads” switch is obeyed.
- Earlier enquiries can be brought in once, with their own dates and no flood of notifications.
- Phone enquiries typed by staff are matched by number.

**AI engine** (with a scripted stand-in for Claude)
- It stays off without a key.
- It runs the tool loop and logs the tokens.
- It sends the right model, the fallback setting and the effort level.
- A Sales Staff member's assistant is not offered tools that role may not use.
- The customer agent cannot call staff tools.
- Bad tool input is refused.
- Refusals and network failures are reported as failures, not as answers.

**Chats**
- A grounded answer is sent.
- An answer with an **invented price** goes to Approvals and is sent only after approval.
- A second approval of the same request is refused.
- Complaint words hand the chat to staff.
- With WhatsApp auto-replies off, or WhatsApp not connected, nothing is sent and the failure is shown as “not set up”.
- With auto-replies on, the message goes to Meta's address.
- The same WhatsApp message delivered twice is stored once.

**Bookings and quotations through approval**
- An approved AI booking is created and confirmed with a single lead.
- A slot that is not free is refused.
- An AI quotation uses only the saved rate (₹55 + 18% GST in the test), and approval finalises it.
- A Store Manager is not offered the quotation tool.

**Prices**
- An approved price change is applied.
- If the price changed in the meantime, the approval fails instead of overwriting.

**Daily automation**
- Running it twice does nothing twice.
- The cron address refuses a wrong secret.

**WhatsApp webhook**
- Meta's check passes only with the right token.
- Unsigned or wrongly signed calls are refused and nothing is stored.
- Signed calls are stored, then answered.

**Buttons (server actions)**
- Only the owner can approve, and only once; the decision is logged.
- Only the owner can change the automation switches.
- Complaints get numbers and notify the right people.
- The assistant refuses a forged conversation history.
- The assistant stops after 60 uses an hour without calling Claude.
- Staff can take over a chat and reply.
- A Technician cannot.

**Every admin screen, for every role**
- For each of the 10 default roles, every admin screen (the 11 new AI screens included) either opens or sends the
  person away, exactly as that role's permissions say.

## Not tested, and why

These are **not** proven to work yet. Do not treat them as working until they have been tried live.

1. **The real Claude API.** No `ANTHROPIC_API_KEY` exists for the copy, and this build machine is not allowed to
   reach `api.anthropic.com`. The code follows Anthropic's official SDK, but the quality of real answers (tone,
   Hindi and Bengali, judgement) has not been seen by anyone. It needs a trial with real questions before customers
   meet it.
2. **The real WhatsApp Cloud API.** No Meta Business account, number, token or approved templates exist for the
   copy, and `graph.facebook.com` is not reachable from here. Message sending and the webhook were tested against
   Meta's documented formats only.
3. **n8n.** No n8n server was set up (by choice; see `AI-README.md`). Only the signed event sending was tested, and
   only against a stand-in.
4. **Vercel Cron on a real deployment.** It was tested by calling the address directly.
5. **Large Meta webhooks sent in pieces.** The original website's security filter (`src/proxy.ts`) refuses requests
   sent in chunks on most paths. Meta normally sends ordinary requests, but this must be checked on the first real
   webhook. The same applies to the existing Razorpay webhook.

## How to repeat

```bash
cd maharaja-carpet-ai
npm ci
npx tsc --noEmit
npx vitest run
npx next build && npx next start -p 3100
node scripts/smoke-check.mjs http://localhost:3100 <admin email> <admin password>
```
