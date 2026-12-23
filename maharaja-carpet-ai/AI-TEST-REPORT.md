# AI Business Centre: test report

Date: 23 December 2026 (first run 18 December; run again after a full review found and fixed 11 faults, listed below). Everything below was run on the copy (`maharaja-carpet-ai/`) with its own local
database, never the live one.

## Results

| Check | Result |
|---|---|
| Type check (`npx tsc --noEmit`) | Passed |
| All automated tests (`npx vitest run`) | **343 of 343 passed** (21 files): the 272 tests of the original website plus 71 new ones |
| Production build (`next build`) | Passed |
| Browser check (`scripts/smoke-check.mjs`): every page opened in Chromium, looking for errors, console errors and sideways scrolling on a phone | **No problems**: 250 public pages on desktop, 60 on a phone, and 74 admin page visits (every menu page including the 8 AI screens, on desktop and phone) |
| Database migration on a copy of the local database | Applied; the undo script also tested (tables removed, role permissions restored, products intact) |
| Two-step sign-in migration | Applied, undone with its undo script, applied again |
| Two-step sign-in in a real browser | Set up by QR code, 8 recovery codes shown, sign-out, code asked after the password, wrong code refused, right code signs in, turned off with a recovery code. No browser errors |
| WhatsApp webhook on the running server | Signed message sent in chunks: accepted (200). 700 KB sent in chunks: refused as too large (413). Wrong signature: refused (401). Razorpay webhook in chunks: still refused by the site filter, as before |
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

**Automation**
- Running it twice does nothing twice.
- The cron address refuses a wrong secret.

**WhatsApp webhook**
- Meta's check passes only with the right token.
- Unsigned or wrongly signed calls are refused and nothing is stored.
- Signed calls are stored, then answered.

**WhatsApp webhook sent in pieces (chunked)**
- A 600 KB body sent in chunks is refused as too large, before anything is read in full.
- A small signed message sent in chunks, in Bengali, is accepted and stored.
- The site filter lets chunked requests through to this one address only (checked against the real filter rules).

**Two-step sign-in**
- The code generator matches the official RFC 6238 test values.
- It is off until set up; set-up needs a correct code from the app and then shows 8 recovery codes.
- After the right password, a code is asked for; the one-time pass cannot be used twice, and expires after 5 minutes.
- The same code cannot be used twice (replay).
- A wrong password behaves exactly as before.
- Each recovery code works once; the activity log records its use and how many are left. Typing 0 for O and 1 for I
  is accepted.
- 5 wrong codes lock sign-in, like 5 wrong passwords.
- New recovery codes need a code from the app; a recovery code typed there is refused and not used up.
- An admin can turn it off for a staff member who lost their phone, but not for the owner and not for themselves;
  Sales Staff cannot.
- The owner can turn it off with a recovery code.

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
4. **The Vercel Schedule on a real deployment.** It was tested by calling the address directly. The `schedules`
   setting follows Vercel's documentation, but no deployment has used it yet.
5. **Two-step sign-in with your own phone.** It was tested with codes made by the same standard as Google
   Authenticator and Microsoft Authenticator, and in a browser, but not with a phone app scanning the QR code.
   Try it on staging first, and save the recovery codes before you sign out.

**Fixed since the first report:** large WhatsApp webhooks sent in chunks. The site filter refused them; the
WhatsApp address now accepts them and stops reading at 512 KB. The existing Razorpay webhook still refuses chunked
requests, as on the live site; check it on the first real Razorpay payment.

## Review of 19 to 23 December: 11 faults found and fixed

An automatic code review found the first 9. A second automatic review could not run, so the fixes were checked by the
same developer that wrote them, which found the last 2. No independent person has reviewed this code.

| # | Fault | Now |
|---|---|---|
| 1 | Anyone using a signed-in staff session could switch two-step sign-in off without a code | Set-up can't be restarted while it is on |
| 2 | Invented prices without ₹ ("1299 per sq ft") were sent to customers | They wait for approval |
| 3 | Two quick messages got two answers; the assistant could answer after staff took over | One answer; nothing sent after a takeover |
| 4 | No limit on answers to WhatsApp customers, so no limit on the Claude bill | 10 an hour per chat, 120 an hour in all |
| 5 | Long staff assistant chats lost their memory or crashed | They continue; the assistant sees the last 20 messages |
| 6 | Approving a booking could delete a lead staff had made, with its notes | Never deleted |
| 7 | Chats missed at some hours were never answered | Checked every 15 minutes |
| 8 | A failed WhatsApp booking reminder was lost silently | Staff are told to call |
| 9 | Long runs could be cut off, and the work was then never retried | Time limit inside the run; up to 3 tries |
| 10 | A message that arrived while the assistant was writing could be ignored for good | The next answer covers both |
| 11 | Prices in Hindi or Bengali digits, or like "installation 15000", passed the price check | They wait for approval |

## Known warning

`npm audit` reports 3 high-severity warnings in the `effect` package, which the Prisma command-line tool uses. The
live site has the same warnings. It runs only while building, never for visitors. Fixing it needs a Prisma upgrade,
which should be done on the live site and the copy together; that is your decision.

## How to repeat

```bash
cd maharaja-carpet-ai
npm ci
npx tsc --noEmit
npx vitest run
npx next build && npx next start -p 3100
node scripts/smoke-check.mjs http://localhost:3100 <admin email> <admin password>
```

## Security check, 23 December 2026

Scope: the code of this copy (20-point policy, OWASP Top 10 as a guide) and live attacks on a production build on a
developer machine with a new, empty database. Not covered: real Vercel, Supabase, Claude, WhatsApp and n8n; an outside
penetration test. No system is completely secure.

| # | Severity | Found | Fixed |
|---|---|---|---|
| 1 | HIGH (for a private trial) | Nothing kept strangers out of the trial site | `src/lib/site-lock.ts`: password for every page, shut when not set up |
| 2 | MEDIUM | AI spending was limited per hour but not per day | 300 runs in 24 hours for all assistants together |
| 3 | MEDIUM | In the first version of the lock, a form action could reach the app through a picture address | Only viewing picture files is open |
| 4 | LOW | Response time of "forgot password" could show who has an account; no limit per connection | Work is done after the answer; 10 an hour per connection |
| 5 | LOW | Unusual letters in the cron or WhatsApp secret gave an error page | Refused normally |
| 6 | LOW | n8n events could be sent unsigned or over http | Sent only signed and over https |
| 7 | LOW | Payment calls did not check the kind of values sent | Checked; refused |
| 8 | LOW | Fault details could reach a customer through the assistant | Staff only |
| 9 | LOW | A newly set up site allowed search engines | Off until allowed in Admin > SEO |

Each fix has a regression test, except 9, which was checked by running the setup.

Left as they are: two-step sign-in is optional (switch it on for every admin); without `DATABASE_CA_CERT` the database
connection is encrypted but Supabase's certificate is not checked; Next.js needs inline scripts in the content policy;
the trial password itself has no try limit, so it must be long; visitors' addresses come from a header that is
trustworthy on Vercel but not on every host; the daily AI limit is counted before a run, so a few runs at the same moment
can pass it.

