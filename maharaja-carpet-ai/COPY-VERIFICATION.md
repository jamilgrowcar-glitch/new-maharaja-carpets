# Copy verification report

18 December 2026 · `maharaja-carpet-ai/` (the copy) against the original website in the folder above it.

## Result

**Passed.** The copy is complete, byte for byte, and runs on its own with its own database. AI development started
only after every check below passed.

## How the copy was made

Every file the original keeps in Git (507 files, 33 MB: code, pages, components, styles, database design and migrations,
quotation generator, product and service data, pictures, scripts, tests, guides) was copied into `maharaja-carpet-ai/`.
Not copied, on purpose: secrets (`.env` files), installed libraries (`node_modules`, installed again for the copy from its
own lock file), build output and the generated database client. These are made again, not copied.

## Checks

| Check | Result |
|---|---|
| Every file present, same contents (SHA-256 of each of the 507 files compared) | 507 of 507 identical, 0 missing |
| Libraries installed for the copy alone (`npm ci` in the copy) | 273 packages, same versions as the original's lock file |
| Code check (`npm run typecheck`) | No errors |
| Automated tests (`npm test`: shop, checkout, payments, bookings, quote requests, Quotation Management, roles, security) | 272 of 272 pass, on a temporary database |
| Own database | A separate local PostgreSQL database (`maharaja_ai_dev`); all 3 migrations applied; starting data and 35 demo products added |
| Production build (`next build`) | Builds without errors |
| Runs on its own | Started on port 3100, separate from anything else |
| Public pages in a real browser (Chromium), desktop 1366 × 850 | 250 pages reached by following links from the home page: no error pages, no browser errors |
| Same pages at phone size 375 × 740 | 60 pages: no errors, nothing wider than the screen |
| Admin dashboard | Signed in; all 29 admin menu pages (including every Quotation Management page) opened on desktop and phone: no errors |
| Navigation, forms, quotation generator | Covered by the browser check above and by the 272 automated tests (forms are submitted there, on a temporary database) |

The browser check is `scripts/smoke-check.mjs` and can be run again at any time against a copy (never the live shop).

## One change to the original

The original's `tsconfig.json` now ignores the folder `maharaja-carpet-ai`. Without it, the original's code check (which
Vercel runs on every deploy) read 586 files of the copy and would fail as soon as the copy changes. Nothing else in the
original was changed. Its code check still passes.

## Not checked here

- The original's live website and Supabase database were not opened or touched.
- Real Razorpay payments, real email and Supabase file storage need keys that this copy doesn't have (same as the original's
  own test report).
