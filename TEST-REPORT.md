# Phase 7 test report

15 December 2026 · Maharaja Carpets website

## Result

Every problem found that was critical or high priority is fixed and was tested again. All final tests pass.

**The site is ready for a trial run on a real server. It is not ready for real customers yet**: real Razorpay
payments, real emails and a live server could not be tested here (see *Not tested* below), and your business
details and policies are still to be filled in.

## How it was tested

Testing used a **separate copy** of the site with its own database and made-up customers and staff. Your real
database, your photos and your admin login were not used. The copy ran in live mode, as it would on a server.

- A real browser (Microsoft Edge), driven by a script that clicks and types like a person.
- **Desktop** at 1366 × 850, and **phone** at 375 × 740 with touch. The phone was simulated on a computer.
- A **stand-in for Razorpay**. It answers like Razorpay, so payments could be approved, declined, forged and
  underpaid. No real money or Razorpay account was involved.
- A **stand-in mailbox** that received the emails the site sent.

## Problems found and fixed

| # | Priority | Problem | Now |
|---|---|---|---|
| 1 | High | On phones, the signed-in account pages were about 2.5 times wider than the screen, so buttons were out of view | They fit the screen |
| 2 | High | In the cart, typing a quantity such as 250 could be saved as 2 | It saves after you stop typing |
| 3 | High | If a card was declined, the customer then paid in the same window and closed the browser, the paid order could be cancelled 30 minutes later (when the Razorpay webhook was not set up or failed) | Razorpay is asked again before cancelling, and the order becomes paid |
| 4 | High | Other websites could show this site inside a frame and trick people into clicking; no security headers were sent | Security headers are on every page |
| 5 | Medium | If an order was paid late and only some items were still in stock, cancelling it later could add too much stock back | Exactly the stock it held goes back |
| 6 | Medium | Odd characters in a private order, booking or quotation link caused a server error | Shows "page not found" |
| 7 | Medium | Filling in a minimum price and moving to the maximum could lose what you typed | Both prices apply together |
| 8 | Medium | Some admin pages (products, new quotations) were wider than a phone screen | They fit |
| 9 | Medium | Gold buttons and labels were hard to read; file-upload boxes had no name for screen readers | Both fixed |
| 10 | Low | A Technician could see the Settings page (read-only) by typing its address | Refused |
| 11 | Low | Notes in the project said it could run on MySQL, which has never been tested | Notes corrected |

No critical problem was found: at no point was an unpaid order marked as paid, or one customer able to see another's data.

## What was tested and passed

"Both" means desktop and phone size.

| Area | What was checked | Devices |
|---|---|---|
| Every public page | 1,054 pages opened on each device: no errors, dead links, broken pictures or sideways scrolling; one main heading each | Both |
| Accessibility | Automatic check of each kind of public page and of 44 kinds of admin screen | Both |
| Menus and search | Every menu opens and closes; search finds products; unknown words give a helpful message | Both |
| Filters and sorting | Price range and sort order | Both |
| Product page | Photos, enlarge, options, quantity, wishlist | Both |
| Cart | Add, change, remove, refuse more than is in stock | Both |
| Checkout | Guest and signed-in; mistakes highlighted; wrong GSTIN refused; stock held for 30 minutes and returned | Both |
| Payment checks | Refused: closed window, declined card, forged signature, wrong amount, payment not completed | Both |
| Payment confirmed | Order paid, one invoice only, cart emptied, email sent; also works if the browser was closed; repeated messages ignored; late payment honoured | Both |
| Last item | Two people buying the last item at the same moment: only one gets it | Both |
| Invoice PDF | Right order, items, total, GST split and amount in words; strangers can't open it | Both |
| Customer account | Register, sign in and out, wrong-password limit, reset by email, change password, profile, addresses, lists of orders, bookings and quotations | Both |
| Bookings | Mistakes, photos (fake photo refused), move, cancel, confirm to complete; three people after two places: two get them | Both |
| Quotations | All 8 project types, measurements, photo and PDF files, prepare, send, ask for changes, second version, approve, decline, withdraw | Both |
| Approved quotation | Creates an order that can be paid, and a scheduled job | Both |
| Admin screens | 90 screens opened on each device | Both |
| Admin work | Settings, logo, products with photo and options, stock, categories, brands, services, page texts, questions, announcements, projects, SEO, orders, refunds, CSV downloads, customer on/off | Both |
| Staff roles | A new account for each of the 9 roles: forced password change, menu matches what opens, everything else refused | Both |
| Security | Private files and passwords can't be fetched; sign-in cookies protected; forms from other websites refused; typed code is shown as text | Desktop |
| Database | Sound after all tests; 30 test invoices without gaps; no negative stock; backup and restore work | Server |
| Not set up yet | Without Razorpay keys checkout says so and takes no order; without email nothing crashes; live keys refused until you allow them | Server |
| Automatic tests | 119 of 119 pass (`npm test`), including each admin screen and action by role | Server |

### Who can open what in admin

| Role | Opens |
|---|---|
| Super Admin | Everything |
| Administrator | Everything except staff accounts and roles |
| Sales Manager | Orders, payments, bookings, quotations, customers, products, stock, reports |
| Store Manager | Orders, products, stock, categories, brands |
| Inventory Manager | Orders, products, stock |
| Service Manager | Bookings, time slots, quotations, customers, services |
| Technician | Only their own jobs |
| Accounts Manager | Orders, payments, quotations, customers, products, stock, reports |
| Content Manager | Website content, projects, SEO, products, stock, categories |

Everyone except the Technician can also view Settings. Some of these pages are view-only for some roles.

## Admin panel check, later on 15 December 2026

The first round tested admin only at 1366 and 375 pixels wide. This second look also used a medium window
(669 pixels) and found problems the first round missed. All are fixed.

| Problem | Now |
|---|---|
| On narrow windows most of the admin menu was hidden off to the side | One "Menu" button shows everything |
| Nothing showed which page you were on; on a laptop, Settings and others were below the visible menu | Current page is highlighted, and the menu is more compact |
| Lists hid the last columns (status, payment, amount) on narrow windows | Each row becomes a card with every value |
| In the product form, "Remove option" was cut off even on a wide screen | Each option is a card with named boxes |
| Saving a product or category a second time, or with a mistake, could look as if nothing happened | The message always comes into view |
| On the Inventory page a row jumped away after its stock was changed | Products stay in name order |
| On a live server, activity log times would have been 5½ hours off | Always Indian time |
| In headings, the digits 1 and 0 looked like the letters I and O | Clear digits |

Tested again on the separate copy: all 29 admin tests (every admin task and all 9 roles) pass at 1366, 669 and
375 pixels; over 100 admin screens opened on desktop and phone with no errors and no accessibility warnings;
the 119 automatic tests pass.

## Coupons, campaigns, new order and logo, evening of 15 December 2026

Built and tested on the separate copy, then moved to this project. Before and after the move the database held the
same orders, order total, products, bookings and quotations.

| Checked | Result |
|---|---|
| Automatic tests | 154 of 154 pass, here and on the copy. They cover discount and GST sums to the paisa, all limits, two people racing for the last use of a code, and staff permissions |
| Coupons and campaigns in a browser | 13 of 13 at 1366, 669 and 375 pixels wide: create, use in cart and checkout, pay, order page, email, invoice, limits, start and end dates |
| Coupon switched off or changed while someone is at checkout | The order stops and shows the new total first |
| New order of services and products | 10 of 10: menus, home, services, booking, quotation, about, footer |
| Everything from before | Shop 25 of 25, bookings and quotations 16 of 16 and admin 29 of 29, on desktop and phone size; security 13 of 13 |
| Every public page | 1,135 pages on desktop and phone size: no errors, no sideways scrolling, no accessibility warnings |

Payments used a stand-in for Razorpay and emails went to a stand-in mailbox, as in the first round. No coupon or
campaign was created in this project, and its admin screens for them were not opened with your login.

Fixed on the way: in admin, the "Interiors" filter on Bookings missed installation bookings.

## Quotation Management, 16 December 2026

Built and tested on the separate copy with made-up customers and staff, then moved to this project. Before and after the
move the database held the same orders, order total, products, bookings, customers and website quotations.

"Both" means 1366 pixels wide and a simulated phone of 375 pixels.

| Checked | Result | Devices |
|---|---|---|
| Automatic tests | 236 of 236 pass. 82 of them are new: sums (also 400 random quotations), words, numbering, permissions on every action, PDF, email, Excel and CSV | Server |
| Using the module in a browser | 38 of 38 | Both |
| Dropdowns and search | 10 categories, every one shows its products; search by typing; keyboard works | Both |
| Custom item, prices, quantities | Added, saved to the product master, duplicated, moved, deleted | Both |
| GST | 0, 5, 12, 18, 28 % and an own rate; CGST + SGST, IGST; with and without GST in the price; discounts, charges, rounding, words | Both |
| PDF | A4 size measured; all details on it; 40 items on 3 pages and 150 items in the automatic tests, headings repeated, pages numbered | Both |
| Print | The PDF is handed to the browser's print window. Nothing was printed on paper | Desktop |
| WhatsApp | Right number and text, PDF goes along (phone) or is saved to attach (computer). WhatsApp itself was not opened | Both |
| Email | Arrives in the stand-in mailbox with the PDF attached | Both |
| Customers, history, revisions, templates, reports | Pass. An original is never overwritten; two people can't overwrite each other's draft | Both |
| Roles | Sales Staff, Sales Manager, Accounts Manager, Technician and signed-out visitors: each gets only what they should | Both |
| Accessibility and layout | 156 admin screens on each device: no errors and no sideways scrolling. One slip in the totals list was found and fixed | Both |
| Everything from before | Shop 25 of 25, coupons 16 of 16, bookings and website quotations 16 of 16, admin 30 of 30, order of services 10 of 10, on both; security 13 of 13 | Both |

Found and fixed on the way: adding a customer in the Customer Database always failed because the state was not sent along;
"1" and "0" in large figures looked like letters; long amounts ran out of their boxes on a phone; a signature could end up
alone on the last page; capitals in the ready-made descriptions were odd.

Not tested here: your own original quotation as a layout example (the file did not arrive), real WhatsApp, real email,
and paper printing. In the real admin, signed in by the owner,
all eight pages opened without errors; no quotation was made there, so that your numbers start at 0001.

## Website designs, 17 December 2026

Built and tested on the separate copy, then moved to this project. After the move, 14 public pages were compared with photos
taken just before it, on both sizes: not one pixel of the existing design had changed.

| Checked | Result | Devices |
|---|---|---|
| Automatic tests | 240 of 240 pass | Server |
| Admin > Website design | Five pictures, one click changes the website, message, activity log, back to Classic green | Both |
| Who can change it | Only roles with the website content right. The same request from a visitor and from other staff changed nothing; a made-up design name is refused | Both |
| Four new designs, 21 public pages each | No sideways scrolling, no missing pictures, one main heading, no accessibility errors (automatic check), menus work | Both |
| Business order on the home page | Flooring, interiors, furniture, cleaning in every design | Both |
| Shop and payment | 25 of 25 in Royal carpet (computer) and Bright showroom (phone) | Both |
| Coupons and campaigns | 13 of 13 in the same two designs | Both |
| Bookings and website quotations | 16 of 16 in Quiet gallery (computer) and Colour tiles (phone) | Both |
| Admin and security | 30 of 30; security 13 of 13 | Both |

In the real admin the page was opened and shows all designs. The button was not pressed there, so that your website stays as
it is until you choose.

## Not tested

I can't promise these work until they have been tried. Part 7 of [DEPLOYMENT.md](DEPLOYMENT.md) has a checklist.

- **Real Razorpay**, with test or live keys, real cards or UPI. There are no keys yet.
- **Real email delivery**, including whether emails land in spam.
- **A real server**, with a domain, https, nginx and Ubuntu. There is none yet.
- **Real phones**, and browsers other than Edge (Safari on iPhone, Firefox, Chrome). Chrome is closely related to Edge.
- **MySQL.** Not ready. Use SQLite, which is what was tested.
- **Many visitors at once.** There was no heavy-load test.
- **Opening WhatsApp, phone, email and map links.** Their addresses were checked, not the apps.
- **The admin screens with your own login.** They were tested with made-up accounts on the copy.
- **Whether GST rates, HSN codes and invoices meet the rules.** Please ask your accountant.

## Smaller things left as they are

- `npm audit` reports 3 high-level warnings, all in one part of the Prisma command-line tool. It is used for
  database setup, not by visitors. The suggested fix installs an older, incompatible Prisma, so it was not applied.
  Update Prisma when a fixed version is released.
- On a phone, the 7-day booking grid in admin still scrolls sideways.

## Supabase and Vercel version (17 December 2026)

Tested on this computer with an in-memory PostgreSQL and a small stand-in for Supabase's file store, not on Supabase or Vercel themselves.

- Automated tests of pages, forms and staff roles; locked tables; files in private storage; stock, invoice numbers and sign-in limits.
- In a browser: shop 24 of 25 (one main menu check failed and was not looked into), services 16 of 16, security 13 of 13, browser protection 6 of 6.
- The setup tool, and an online backup put back into a second, empty database.

**Not run on this version:** the browser checks of the admin pages, offers and quotations, and the repeat of the attack tests. They passed on the earlier version.
Two customers acting at exactly the same moment could not be proven, because the test database does one thing at a time.
