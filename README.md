# Maharaja Carpets

E-commerce, service booking and quotation platform for cleaning, furniture, flooring and interiors in India.
The plan and roadmap are in [PLANNING.md](PLANNING.md).

**Current stage: Phase 7, tested.** Catalogue, shopping and payments (test mode), service bookings, quotations and the full admin dashboard are in place.
What was tested, fixed and not tested is in [TEST-REPORT.md](TEST-REPORT.md).
The website name is the *Business name* in Admin > Settings; change it there and every page, invoice, quotation and email follows.

This is the **Supabase and Vercel version**. To put it online, follow [VERCEL-GUIDE.md](VERCEL-GUIDE.md). The earlier version, with a database file on your own computer, is in the branch `before-vercel`.

## Run it on your computer

1. Install Node.js 26, then run `npm install` in this folder.
2. Copy `.env.example` to `.env` and fill in `DATABASE_URL` (a separate Supabase project for trying things out).
3. First time only: `npx prisma migrate deploy`, then `npm run db:seed`.
4. `npm run dev`, then open http://localhost:3000

## Useful commands

| Command | What it does |
|---|---|
| `npm run dev` | Starts the site for development |
| `npx prisma studio` | Opens a visual browser for the database tables |
| `npm run db:seed` | Adds the starting categories and services again (safe to repeat) |
| `npm run db:demo` | Adds the 35 demo products (only ones that are missing) and their photos |
| `npm run db:demo-photos` | Gives demo products their stock photos (never touches photos changed in admin) |
| `npm run typecheck` | Checks the code for mistakes |
| `npm test` | Runs the automated tests, including every admin screen and action for each staff role (about 2 minutes). They use a temporary database, never yours |
| `npm run build` | Prepares the fast version for a live server |
| `npm run online:setup`, `online:backup`, `online:restore`, `online:password` | Look after the online shop. See [VERCEL-GUIDE.md](VERCEL-GUIDE.md) |

## Admin dashboard

Open http://localhost:3000/admin and sign in with `ADMIN_EMAIL` and `ADMIN_PASSWORD` from `.env`.
The first admin account is created from those two values by `npm run db:seed`.

- **Bookings**: service bookings, a 7-day view of how full each time slot is, and each booking's details,
  answers and photos. Confirm, start and complete visits, move or cancel them, assign a team member and keep
  a staff-only note. **Time slots and days** sets the slots, how many jobs each can take per day, working days,
  minimum notice and closed days (holidays).
- **Quotation Management**: quotations your own staff prepare for customers. See [below](#quotation-management).
- **Website quote requests** (called *Quotations* before): quotation requests with their answers, measurements, photos and drawings. Prepare a
  quotation line by line, preview its PDF, send it, see the customer's answer, record an approval given by phone
  or WhatsApp, and turn an approved quotation into an order and/or scheduled jobs. **Validity and terms** sets
  how long quotations are valid and your standard terms and conditions.
- **Orders**: every order, with status, payment attempts, invoice, history and customer details.
  Move an order through *Confirmed → Being prepared → Dispatched → Delivered* (add the courier and tracking
  number when dispatching), cancel it (stock goes back), and record a refund.
- **Products**: add, edit, hide or delete products, with options (colour/size), specifications and photos.
- **Inventory**: stock of every product and option, quick *Add / Remove / Set to* changes with a reason,
  and a history of every stock change (orders, cancellations, edits).
- **Categories** and **Brands**: manage the shop structure and filters.
- **Coupons** and **Campaigns**: discount codes, and offers shown on the website. See [below](#coupons-and-campaigns).
- **Payments**: every payment attempt, what was received, and cancelled orders still waiting for a refund.
- **Services**: service categories and services, with descriptions, "starting from" prices, and whether each one
  is booked directly or needs a site visit first. A service's web address stays the same after it is created.
- **Customers**: shop accounts with their orders, bookings and quotations. An account can be switched off and on again.
- **Reports**: sales, GST, bookings and payments for a chosen period, with CSV downloads that open in Excel.
  Test orders are left out, and the downloads contain no phone numbers or emails.
- **Website design**: five looks for the public website. Click *Use this design* and customers see it straight away. See [below](#website-designs).
- **Website content**: the words on the home, about and contact pages, the policy pages, questions and answers,
  the announcement bar, and the project gallery. Emptying a box brings back the standard wording.
- **SEO**: the title and description search engines show for each page, the Google verification code, and a
  switch that hides the whole site from search engines.
- **Staff and roles**: see below.
- **Settings**: business name, contact details, address, state and GSTIN (printed on invoices),
  delivery charge, free-delivery amount, invoice number prefix, social media links and logo.
- **Activity log**: every sign-in and change, with who made it. Filter it by person or type of change.

### Order of services and products

The website follows the order of the business: flooring, blinds and carpets; installation and interiors; furniture;
cleaning. To change it, set the *Sort order* number in *Services* or *Categories* (lower numbers come first). The
menus, footer, booking form and category lists follow. The four blocks on the home page and the main menu row are
fixed in the code; their words are edited in *Website content*.

### Website designs

*Website design* in the admin menu shows five looks: Classic green (the one you started with), Royal carpet, Bright showroom,
Quiet gallery and Colour tiles. One click changes the whole public website, and one click changes it back. Products, prices,
words, web addresses, orders and the admin dashboard stay the same.

- Super Admin, Administrator and Content Manager can change it. Every change is in the *Activity log*.
- The large room photos in the four new designs are fixed stock photos from `public/demo-photos`. Product photos are your own.
- For a developer: the names are in `src/lib/designs.ts`, the colours in `src/app/designs.css`, the home pages in
  `src/components/home/designs`, and the pictures shown in admin in `public/design-previews`.

### Staff and roles

1. Open *Admin > Staff and roles > Add staff member*, enter their name and email, choose a role and set a
   temporary password (at least 12 characters, with letters and numbers).
2. Give them the password yourself; the website does not email it. They must choose their own at first sign-in.

| Role | Can do |
|---|---|
| Super Admin | Everything. Only this role can add staff accounts and change roles |
| Administrator | Everything day to day, except staff accounts and roles |
| Sales Manager | Orders, quotations (also approving them and the product master), coupons and campaigns; can view customers, bookings, products, payments and reports |
| Sales Staff | Prepare and manage quotations; nothing else |
| Store Manager | Products, stock, brands and categories; can view orders |
| Inventory Manager | Stock; can view products and orders |
| Service Manager | Bookings, time slots and services; can view customers and quotations |
| Technician | Only the jobs assigned to them |
| Accounts Manager | Payments, refunds and reports; can view orders, invoices, quotations and customers |
| Content Manager | Website design, website content, campaigns, SEO, categories and product pages |

Each person sees only the menu items and pages their role allows, and the server checks again on every save.
Nobody can give out more access than they have, and the last Super Admin can't be removed or switched off.
Switching an account off, or giving it a new password, signs that person out straight away.

### Before opening the website to the public

To do before opening:

- *Settings*: business address, state, GSTIN, phone, email and WhatsApp number.
- *Website content > Policies*: write your privacy, terms, shipping, returns and cancellation pages, and have them checked by a lawyer.
- Remove the demo products, and the test orders, bookings and quotations.
- Put the real web address in `NEXT_PUBLIC_SITE_URL` in `.env`, then run `npm run build`. Links in emails and in
  `/sitemap.xml` use it.
- Only publish project photos when the customer has agreed to it.

## Shopping, payments and invoices

**How an order works**

1. The customer adds products (and options such as colour or size) to the cart. Guests can shop too;
   when they sign in, their cart is joined to their account.
2. At checkout, prices and stock are checked again on the server. The items are then **held for 30 minutes**
   (taken out of stock) while the customer pays. If payment isn't finished in time, the order is cancelled
   and the stock is put back automatically.
3. The order is marked **paid only after the server checks the payment** with the payment gateway, never
   because of what the customer's browser says.
4. When paid, an invoice number is issued (e.g. `INV/2026-27/00001`, restarting each April), the ordered items
   leave the cart, and the customer gets a confirmation email (once email is set up).
5. Customers see their orders under *My account*. Guests get a private link to their order and invoice.

**GST**: prices marked "includes GST" have the GST worked out from the price; others have GST added.
The delivery charge includes 18% GST. When the store's state is set in Admin > Settings, orders to the
same state show CGST + SGST and other states show IGST. Until the store's GSTIN is set, invoices are
plain invoices, not tax invoices. Please check the GST rates and HSN codes of your products with your accountant.

**Test mode (now)**: with no Razorpay keys, the shop uses a built-in **test payment gateway** on this
computer, with buttons to approve or fail a payment. Test orders are clearly marked, use invoice numbers
starting `TEST/`, and are left out of sales figures. It never runs on a live server.

**Switching to Razorpay (test mode first)**

1. Create a Razorpay account and switch the dashboard to **Test Mode**.
2. Under *Account & Settings → API Keys*, generate test keys and put them in `.env`:
   `RAZORPAY_KEY_ID` (starts `rzp_test_`) and `RAZORPAY_KEY_SECRET`. Restart the site.
3. Checkout now opens the real Razorpay window. Use Razorpay's test cards or test UPI IDs from their documentation.
4. Optional but recommended once the site is online: add a webhook in Razorpay to
   `https://YOUR-SITE/api/webhooks/razorpay` (events `payment.captured`, `payment.failed`, `order.paid`) and put
   its secret in `RAZORPAY_WEBHOOK_SECRET`. It confirms payments even if the customer closes the window.
5. Going live later: use live keys **and** set `ALLOW_LIVE_PAYMENTS="true"`. Live keys are refused without it.

Refunds are issued from the Razorpay dashboard; then record the refund reference on the order in admin.

**Email**: order confirmations, dispatch notices and password-reset links need an email account (SMTP).
Fill in the `SMTP_*` values in `.env`. Until then nothing is emailed; on this computer, password-reset links
appear in the server window instead.

## Coupons and campaigns

A **coupon** is a code that lowers the price of an order. A **campaign** is an offer you show on the website. A
campaign can show a coupon's code, but each also works without the other.

**Create a coupon**: *Admin > Coupons > New coupon*.

1. Type the code, for example a word and a number. Customers can type it in small or capital letters.
2. Choose the kind: a percentage off (with a highest discount if you like), a fixed amount off, or free delivery.
   Free-delivery codes only matter once a delivery charge is set in *Settings*.
3. Optional limits: smallest order, first and last day, uses in total, uses per customer, first order only,
   only chosen categories or products, and leaving out items that already have a sale price.
4. Save. The code works at once while "Customers can use this code" is ticked. Untick it to stop the code.

**What customers see**: a "Discount code" box in the cart and at checkout, and the discount as its own line in the
cart, at checkout, on the order, in the confirmation email and on the invoice.

**Good to know**

- One code per order. Codes work on products bought online, not on service bookings or quotations.
- The discount comes off the price before GST is worked out, so GST is charged on the reduced price.
- If a coupon or price changes while someone is at checkout, the order stops and shows the new total first.
- "Uses per customer" is counted by account, email and mobile number. Someone using a different email *and* a
  different number counts as a new customer.
- A use counts as soon as the order is placed. If the order is cancelled, or not paid within 30 minutes, the use is given back.
- A code that has been used on an order can't be deleted, only switched off, so old orders stay correct.
- The coupon's page lists the orders that used it. Test orders are counted separately.

**Create a campaign**: *Admin > Campaigns > New campaign*.

1. Write the title, a short text and, if you like, a longer text with the conditions. Add a wide picture you are allowed to publish.
2. Choose the first and last day. The campaign appears and disappears by itself at midnight, Indian time.
3. Choose where it shows: the home page banner (first three campaigns) and the thin bar at the top of every page.
   Every campaign also gets its own page and appears on `/offers`.
4. Optional: a coupon code to show, products to list, and a button to another page.
5. Save, look at **Preview the page**, then tick **Published** and save again. Until then only staff can open it.

Write only offers you will honour, and say clearly who and what they are for.

## Service bookings

Customers book at **/book-a-service** (each service page links there with that service already chosen).

1. They choose the service, a **date** and a **time slot**, answer a few questions about the job (for example
   number of sofa seats and material, or wall area for wallpaper), and can add up to 6 **photos**.
2. They give the address and their contact details. Guests can book; signed-in customers can use saved addresses.
3. The booking starts as **Awaiting confirmation**. The team calls the customer, then marks it
   *Confirmed → In progress → Completed* in admin (or cancels it with a reason the customer sees).
4. Customers see their bookings under *My account > Bookings*; guests get a private link. Until the visit starts
   they can move it to another free slot, add photos or cancel it.

**Cleaning services** are booked as a service visit. **Repairs and installations** (flooring, wallpaper,
artificial grass, curtains and blinds, furniture repair, office cleaning) are booked as a **site visit for
inspection and quotation**: the price is quoted after the visit. No payment is taken online for bookings,
and no price is promised on the booking page.

**Slots**: three example slots were added (9 am – 12 pm, 12 pm – 3 pm, 3 pm – 6 pm, 2 jobs each per day,
Monday to Saturday, 24 hours' notice, up to 30 days ahead). **Please change these** in
*Admin > Bookings > Time slots and days* to match your team. When a slot is full it shows as "Fully booked";
the server double-checks so two customers can't take the last place.

**Photos** are resized, and location data inside them is removed. They are stored in `storage/bookings/`
(not in the public website) and only the customer, someone with the booking's private link, or staff can view them.
`npm run online:backup` saves them along with the database.

**Staff roles**: *Service Manager* and *Administrator* manage all bookings; *Sales Manager* can view them;
*Technician* sees only the jobs assigned to them and can mark them started or completed.

## Website quote requests

Customers ask for a quotation at **/request-a-quote**. Product, service and shop category pages link there
with the project type already chosen.

1. **Request**: the customer picks the project type (custom furniture, bulk order, commercial cleaning, flooring
   and carpets, wallpaper and wall panels, curtains and blinds, installation, or something else). They answer
   a few questions about it and can type **measurements** (feet, inches, metres or cm; the area in square
   feet is worked out as they type). They can add up to 10 **photos or PDF drawings**, ask for a site visit,
   and give the site address and their timing and budget. Guests get a private link; signed-in customers also
   find their requests under *My account > Quotations*.
2. **Quotation**: in *Admin > Website quote requests* the team opens the request and fills in the quotation builder.
   Each line has goods or service, description, HSN/SAC, quantity (decimals allowed, e.g. 182.5 sq ft),
   unit, rate **before GST**, discount % and GST rate. Totals, CGST/SGST or IGST and an advance % are worked
   out as you type. **Save draft** keeps it private; **Preview PDF** shows exactly what the customer will
   get; **Send** makes it visible to the customer (and emails them, once email is set up).
3. **Answer**: on their quotation page the customer can download the PDF, **approve** it (by typing their
   name and ticking a box; the time and their internet address are recorded), **ask for changes**, or
   **decline**. A quotation can't be approved after its *valid until* date. To change prices, send a new
   version: the earlier one is marked "Replaced by a newer version". If the customer approves by phone or
   WhatsApp, use **The customer approved by phone, WhatsApp or email** and note how.
4. **After approval**:
   - **Create order** makes an order with the approved prices. The customer gets a *Pay now* link. As with
     every order, it is marked paid only after the server checks the payment, and the invoice is issued then.
   - **Schedule the work** adds a confirmed job to *Bookings* (one per day of work), optionally assigned to
     a team member. You can do both.

These quotation numbers look like `QT-100001`. Each version is `QT-100001-1`, `QT-100001-2`, and so on.

**Before sending real quotations**, please fill in, under *Admin > Settings*, your business address, **state**
(needed to show CGST + SGST or IGST correctly) and **GSTIN**, and write your standard **terms** under
*Admin > Website quote requests > Validity and terms*. The website adds no terms, warranties or delivery promises of its own.

**Files** are stored in `storage/quotes/` (not in the public website). Photos are resized and their location
data is removed; PDFs are only ever downloaded, never opened inside the site. Only the customer, someone with
the private link, or staff can open them.

**Staff roles**: *Administrator* and *Sales Manager* prepare and send quotations; *Service Manager* and
*Accounts Manager* can view them.

## Quotation Management

For quotations your staff write themselves, for example after a phone call or a site visit. It is separate from the
requests customers send through the website, and has its own list of products and services.

**Make a quotation**: *Quotation Management > Create New Quotation*.

1. Choose a saved customer, or type a new one. Shop customers can be found here too, so nobody has to be typed twice.
2. Pick a category and a product or service. The name, description and unit are filled in, and can all be changed.
   **+ ADD CUSTOM ITEM** adds anything that is not in the list; *Save to the product master* keeps it for next time.
3. Type quantity, unit price and GST rate. No prices or GST rates are filled in unless you saved them yourself.
   Prices can be without or including GST. Within your state CGST + SGST is used, to another state IGST.
4. Add a discount and charges for transport or installation if needed, and check the terms.
5. **Save draft** keeps it for later. **Preview** shows the PDF. **Finalise quotation** issues it.

After finalising you can download the A4 PDF, print it, email it, or share it on WhatsApp, and note whether the customer
accepted. A finalised quotation can't be changed any more. **Create revision** makes `…-R1`, `…-R2` and so on, and keeps the
original. **Duplicate** starts a new quotation with the same contents.

| Page | What for |
|---|---|
| Quotation Dashboard | Totals, value, accepted, pending, rejected, expired, value by month, conversion rate, recent quotations |
| Quotation History | Every quotation and revision, with search and filters |
| Product & Services Master | Your 156 products and services in 10 categories; prices, GST, HSN/SAC, purchase cost, pictures, Excel and CSV |
| Customer Database | Customers for quotations, with everything quoted to them |
| Quotation Templates | Ready-made starting points; make your own from any quotation |
| Company Quotation Settings | Company details, logo, signature, number format, validity, terms, bank details |
| Reports & Analytics | By period, category, product, customer and person, with Excel and CSV downloads |

**Fill in first**, in *Company Quotation Settings*: your GSTIN, your real terms, bank details and, if you like, a picture of the
signature. Set the GST rate per category in *Product & Services Master > Categories*, after checking it with your accountant.

**Good to know**

- Numbers look like `MHC/2026-27/0001` and start again each April. A deleted draft's number is not used again.
- Finalised quotations keep the company details they were issued with, also when you change the settings later.
- **WhatsApp**: on a phone the PDF goes along through the share menu. On a computer WhatsApp can't take a file from a
  website: the chat opens with the text, the PDF is saved to Downloads, and you attach it with the paper clip.
- **Email** needs the `SMTP_*` values in `.env`. Until then, *Open in my email app* prepares the message and you attach the PDF.
- The PDF prints English letters and "Rs.". Hindi or Bengali text can't be printed; the form warns you.
- **Purchase cost** is only shown to people with that permission (Super Admin and Administrator) and is never on a quotation.
- **Approval**: switch it on in *Company Quotation Settings* if sales staff must ask a manager before finalising.
- Pictures, logo and signature are in `storage/quotation` and are part of `npm run online:backup`.

**Staff roles**: *Super Admin* and *Administrator* do everything; *Sales Manager* creates, approves and manages the product
master; *Sales Staff* create and manage quotations and customers; *Accounts Manager* can only look.

## Demo products

The 35 demo products are made up, for testing only. Customers never see them and can't buy them
(`src/lib/for-sale.ts`); staff still see them in Admin > Products. **Remove all demo products** there
deletes them for good. Products you add yourself are never demo products.

Their pictures are representative stock photos from Unsplash, which may be used commercially for free
([Unsplash License](https://unsplash.com/license)). They do not show your actual stock. The files are in
`public/demo-photos`, and `public/demo-photos/CREDITS.md` lists each photographer and source page.

### Changing product photos

Admin > Products > open a product > **Photos**. For each photo you can:

- **Make main**: this photo is shown first in the shop and on product cards.
- **Replace**: choose a new file in its place.
- **Remove**, or move it earlier or later with the arrows.
- Add a short description (helps screen readers and search engines).

Drag new photos onto the box or click **Choose photos**. You see a preview before saving.
Nothing changes until you click **Save changes**. Up to 5 new or replacement photos per save.
Uploaded photos are stored in `public/uploads/products` and are resized automatically for phones.

## Settings

Copy `.env.example` to `.env` (already done on this computer) and fill in:

- `BUSINESS_WHATSAPP_NUMBER`: digits only with country code, e.g. `919876543210`
- `BUSINESS_PHONE`, `BUSINESS_EMAIL`

These are copied into the database the first time it is filled. After that, change them in
Admin > Settings. Payment and email keys are listed in `.env.example` and explained above.

## Where things are

Online, the files from `public/uploads` and `storage` are in a private bucket at Supabase, under the same names.

| Folder | Contents |
|---|---|
| `src/app/(site)` | Public pages (each folder is a web address, e.g. `src/app/(site)/shop` is `/shop`) |
| `src/app/admin` | Admin dashboard pages |
| `src/actions` | Code that runs when a form is submitted (cart, admin saves) |
| `public/uploads` | Product photos, project photos, campaign pictures and the logo uploaded in admin (back this folder up) |
| `storage` | Private customer photos and drawings, and quotation pictures, logo and signature (back this folder up) |
| `src/lib/quotation` | Quotation Management: sums, PDF, Excel, numbering |
| `src/components` | Reusable pieces: header, footer, menus, buttons |
| `src/app/globals.css` | Brand colours, fonts and button styles |
| `src/lib` | Database connection, settings, navigation and WhatsApp helpers |
| `prisma/schema.prisma` | Database design |
| `prisma/seed-data.ts` | Starting list of categories and services |
