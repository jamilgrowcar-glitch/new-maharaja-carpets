import { existsSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import sharp from "sharp";
import { cleanUp, form, jar, NotFound, outcome, tmp } from "./harness";
import { renderPage } from "./render";
import { applyCouponAction, removeCouponAction } from "@/actions/cart";
import { placeOrderAction, testGatewayPayAction } from "@/actions/checkout";
import { deleteCampaignAction, deleteCouponAction, saveCampaignAction, saveCouponAction } from "@/actions/admin-offers";
import OfferPage from "@/app/(site)/offers/[slug]/page";
import OffersPage from "@/app/(site)/offers/page";
import { createSession, hashPassword } from "@/lib/auth";
import { addDays, istParts } from "@/lib/booking-dates";
import { getLiveCampaigns } from "@/lib/campaigns";
import { getProductBySlug, listProducts, productsForCategories, relatedProducts } from "@/lib/catalog";
import { parseFilters } from "@/lib/catalog-filters";
import { runTool } from "@/lib/ai/tools";
import ShopPage from "@/app/(site)/shop/page";
import sitemap from "@/app/sitemap";
import { addItem, getCart, mergeGuestCart } from "@/lib/cart";
import { db } from "@/lib/db";
import { buildInvoicePdf } from "@/lib/invoice-pdf";
import { cancelOrder, expireStaleOrders } from "@/lib/orders";
import { DEFAULT_ROLES } from "@/lib/permissions";

const today = istParts(new Date()).ymd;
const id = {} as Record<"furniture" | "chairs" | "carpets" | "chair" | "rug" | "lamp", number>;
const staff = {} as Record<string, number>;

/** A fresh visitor with an empty cart. */
const newVisitor = () => jar.clear();
async function asStaff(role: string) {
  jar.clear();
  await createSession(staff[role]);
}
const coupon = (over: Record<string, string | number | boolean | number[]> = {}) =>
  form({ code: "SAVE10", description: "", kind: "percent", percent: "10", maxDiscount: "", minOrder: "", startsOn: "", endsOn: "", totalLimit: "", perCustomerLimit: "", scope: "all", isActive: true, ...over });
/** Creates a coupon through the admin action and leaves the admin session. */
async function makeCoupon(over: Parameters<typeof coupon>[0] = {}) {
  await asStaff("Sales Manager");
  const r = await outcome(() => saveCouponAction(null, coupon(over)));
  expect(r.to, JSON.stringify(r.value)).toMatch(/^\/admin\/coupons\/\d+\?saved=\d+$/);
  newVisitor();
  return Number(/coupons\/(\d+)/.exec(r.to!)![1]);
}
const apply = (code: string) => applyCouponAction(null, form({ code }));
const order = (over: Record<string, string> = {}) =>
  placeOrderAction(null, form({
    contactName: "Test Buyer", contactEmail: "buyer@test.invalid", contactPhone: "9876543210", fullName: "Test Buyer", phone: "9876543210",
    line1: "1 Test Road", line2: "", landmark: "", city: "Pune", state: "Maharashtra", pincode: "411001", gstin: "", companyName: "", note: "", ...over,
  }));
async function placed(over: Record<string, string> = {}) {
  const r = await outcome(() => order(over));
  expect(r.to, JSON.stringify(r.value)).toMatch(/^\/checkout\/pay\//);
  return db.order.findUniqueOrThrow({ where: { number: /pay\/([^?]+)/.exec(r.to!)![1] }, include: { items: { orderBy: { id: "asc" } }, history: true, payments: true } });
}

beforeAll(async () => {
  await db.siteSetting.create({ data: { id: 1, brandName: "Test Shop", state: "Maharashtra", deliveryFeePaise: 20_000, freeDeliveryAbovePaise: 2_000_000 } });
  for (const name of ["Sales Manager", "Content Manager", "Store Manager"]) {
    const r = DEFAULT_ROLES.find((x) => x.name === name)!;
    const role = await db.role.create({ data: { name, description: "", permissions: r.permissions.join(",") } });
    staff[name] = (await db.user.create({ data: { name, email: `${name.replace(" ", "")}@test.invalid`, kind: "staff", passwordHash: "x", roles: { create: { roleId: role.id } } } })).id;
  }
  const cat = async (name: string, parentId?: number) => (await db.category.create({ data: { name, slug: name.toLowerCase(), parentId } })).id;
  id.furniture = await cat("Furniture");
  id.chairs = await cat("Chairs", id.furniture);
  id.carpets = await cat("Carpets");
  const product = async (name: string, categoryId: number, pricePaise: number, over: object = {}) =>
    (await db.product.create({ data: { name, slug: name.toLowerCase(), sku: name.toUpperCase(), categoryId, pricePaise, displayPricePaise: pricePaise, stock: 500, ...over } })).id;
  id.chair = await product("Chair", id.chairs, 1_000_000, { gstRate: 18 });
  id.rug = await product("Rug", id.carpets, 500_000, { gstRate: 12 });
  id.lamp = await product("Lamp", id.furniture, 100_000, { salePricePaise: 80_000, gstRate: 18, priceIncludesTax: false });
});
afterAll(async () => {
  await db.$disconnect();
  await cleanUp();
});

describe("coupons in admin", () => {
  it("only staff with the permission can save or delete", async () => {
    newVisitor();
    expect((await outcome(() => saveCouponAction(null, coupon()))).to).toBe("/admin/login");
    for (const role of ["Store Manager", "Content Manager"]) {
      await asStaff(role);
      expect((await outcome(() => saveCouponAction(null, coupon()))).to).toBe("/admin?denied=1");
      expect((await outcome(() => deleteCouponAction(null, form({ id: 1 })))).to).toBe("/admin?denied=1");
    }
    await asStaff("Store Manager");
    expect((await outcome(() => saveCampaignAction(null, form({ title: "x" })))).to).toBe("/admin?denied=1");
    expect(await db.coupon.count()).toBe(0);
  });

  it("checks what is typed", async () => {
    await asStaff("Sales Manager");
    const bad = async (over: Parameters<typeof coupon>[0]) => Object.keys((await saveCouponAction(null, coupon(over)))?.fieldErrors ?? {});
    expect(await bad({ code: "a b!" })).toEqual(["code"]);
    expect(await bad({ percent: "100" })).toEqual(["percent"]);
    expect(await bad({ percent: "0" })).toEqual(["percent"]);
    expect(await bad({ percent: "7.5" })).toEqual(["percent"]);
    expect(await bad({ kind: "amount", amount: "" })).toEqual(["amount"]);
    expect(await bad({ kind: "amount", amount: "500", minOrder: "500" })).toEqual(["minOrder"]);
    expect(await bad({ startsOn: "2026-12-20", endsOn: "2026-12-19" })).toEqual(["endsOn"]);
    expect(await bad({ endsOn: "2026-02-31" })).toEqual(["endsOn"]);
    expect(await bad({ totalLimit: "-1", perCustomerLimit: "x" })).toEqual(["totalLimit", "perCustomerLimit"]);
    expect(await bad({ scope: "selected" })).toEqual(["scope"]);
    expect(await bad({ scope: "selected", productIds: [99999] })).toEqual(["scope"]);
    expect(await db.coupon.count()).toBe(0);
  });

  it("saves codes in capitals, refuses a second one and keeps used ones", async () => {
    const cid = await makeCoupon({ code: "wel come-5" });
    expect((await db.coupon.findUniqueOrThrow({ where: { id: cid } })).code).toBe("WELCOME-5");
    await asStaff("Sales Manager");
    expect((await saveCouponAction(null, coupon({ code: "welcome-5" })))?.fieldErrors?.code).toMatch(/different/);
    expect((await outcome(() => deleteCouponAction(null, form({ id: cid })))).to).toBe("/admin/coupons?deleted=1");
  });
});

describe("using a code", () => {
  beforeEach(newVisitor);
  let save10 = 0;
  beforeAll(async () => {
    save10 = await makeCoupon();
  });

  it("is refused with the same words when wrong, off or not started", async () => {
    await makeCoupon({ code: "OFFCODE", isActive: false });
    await makeCoupon({ code: "LATERCODE", startsOn: addDays(today, 1) });
    for (const c of ["NOPE", "OFFCODE", "LATERCODE"]) expect(await apply(c)).toEqual({ ok: false, message: "This code is not valid." });
    expect((await apply(" "))?.message).toBe("Please enter a code.");
  });

  it("reduces the cart, the GST and the order, share by share", async () => {
    await addItem(id.chair, null, 1);
    await addItem(id.rug, null, 1);
    await addItem(id.lamp, null, 2);
    const before = await getCart();
    expect((await apply("save10"))?.ok).toBe(true);
    const cart = await getCart();
    expect(cart.subtotal).toBe(1_660_000);
    expect(cart.discount).toBe(166_000);
    // Lamp: ₹1,600 less 10% = ₹1,440, plus 18% GST = ₹1,699.20
    expect(cart.total).toBe(900_000 + 450_000 + 169_920);
    expect(before.total).toBe(1_000_000 + 500_000 + 188_800);

    const o = await placed({ expectedTotal: String(cart.total + 20_000) });
    expect(o).toMatchObject({ subtotalPaise: 1_660_000, discountPaise: 166_000, couponId: save10, couponCode: "SAVE10", deliveryPaise: 20_000, totalPaise: cart.total + 20_000 });
    expect(o.items.map((i) => i.discountPaise)).toEqual([100_000, 50_000, 16_000]);
    expect(o.items.reduce((s, i) => s + i.totalPaise, 0) + o.deliveryPaise).toBe(o.totalPaise);
    expect(o.taxablePaise + o.taxPaise).toBe(o.totalPaise);
    expect(o.cgstPaise + o.sgstPaise).toBe(o.taxPaise);
    expect(o.payments[0].amountPaise).toBe(o.totalPaise);
    expect(o.history[0].note).toContain("SAVE10");

    // Paying empties the cart and takes the code off it.
    expect((await outcome(() => testGatewayPayAction(null, form({ number: o.number, t: o.accessToken, outcome: "success" })))).to).toContain("paid=1");
    const after = await getCart();
    expect([after.lines.length, after.coupon]).toEqual([0, null]);
    const full = await db.order.findUniqueOrThrow({ where: { id: o.id }, include: { items: true, invoice: true } });
    expect((await buildInvoicePdf(full, full.invoice!)).length).toBeGreaterThan(1000);
    // A code used on an order can't be deleted.
    await asStaff("Sales Manager");
    expect((await deleteCouponAction(null, form({ id: save10 })))?.message).toMatch(/can't be deleted/);
  });

  it("waits for a larger cart, then works by itself; Remove takes it off", async () => {
    await makeCoupon({ code: "BIG", kind: "amount", amount: "1000", minOrder: "8000" });
    await addItem(id.rug, null, 1);
    expect(await apply("BIG")).toEqual({ ok: true, message: "Code BIG saved. Add ₹3,000 more to use the code BIG." });
    expect(await getCart()).toMatchObject({ discount: 0, coupon: { problem: "Add ₹3,000 more to use the code BIG." } });
    // The customer saw the full price, so the order goes through at the full price.
    const plain = await placed({ expectedTotal: "520000" });
    expect(plain).toMatchObject({ discountPaise: 0, couponCode: "", couponId: null, totalPaise: 520_000 });
    await addItem(id.rug, null, 1);
    expect(await getCart()).toMatchObject({ discount: 100_000, total: 900_000, coupon: { problem: null } });
    await removeCouponAction();
    expect(await getCart()).toMatchObject({ discount: 0, coupon: null, total: 1_000_000 });
  });

  it("covers a main category with everything under it, and can skip sale items", async () => {
    await makeCoupon({ code: "FURN", scope: "selected", categoryIds: [id.furniture], excludeSale: true });
    await addItem(id.chair, null, 1);
    await addItem(id.rug, null, 1);
    await addItem(id.lamp, null, 1);
    await apply("FURN");
    expect((await getCart()).discounts).toEqual([100_000, 0, 0]);
  });

  it("free delivery", async () => {
    await makeCoupon({ code: "SHIPFREE", kind: "delivery" });
    await addItem(id.rug, null, 1);
    await apply("SHIPFREE");
    const o = await placed({ expectedTotal: "500000" });
    expect(o).toMatchObject({ deliveryPaise: 0, discountPaise: 0, couponCode: "SHIPFREE", totalPaise: 500_000 });
  });

  it("counts uses per customer by email and phone, and gives a cancelled use back", async () => {
    const cid = await makeCoupon({ code: "ONCE", perCustomerLimit: "1" });
    const buy = async (over: Record<string, string>) => {
      newVisitor();
      await addItem(id.rug, null, 1);
      expect((await apply("ONCE"))?.ok).toBe(true);
      return outcome(() => order({ ...over, expectedTotal: "470000" }));
    };
    expect((await buy({ contactEmail: "a@test.invalid", contactPhone: "9000000001" })).to).toBeTruthy();
    // Same visitor opens the cart again before paying: their own unpaid order doesn't block them.
    expect((await getCart()).coupon?.problem).toBeNull();
    expect((await buy({ contactEmail: "A@test.invalid", contactPhone: "9000000002" })).value?.message).toMatch(/already used.*Remove the code/);
    expect((await buy({ contactEmail: "b@test.invalid", contactPhone: "+91 90000 00001" })).value?.message).toMatch(/already used/);
    expect((await buy({ contactEmail: "c@test.invalid", contactPhone: "9000000003" })).to).toBeTruthy();
    const first = await db.order.findFirstOrThrow({ where: { couponId: cid, email: "a@test.invalid" } });
    await cancelOrder(first.id, { note: "test" });
    expect((await buy({ contactEmail: "a@test.invalid", contactPhone: "9000000001" })).to).toBeTruthy();
  });

  it("stops at the total limit, also when two people order at the same moment", async () => {
    const cid = await makeCoupon({ code: "LAST1", totalLimit: "1" });
    const carts = [];
    for (const n of [1, 2]) {
      newVisitor();
      await addItem(id.rug, null, 1);
      await apply("LAST1");
      carts.push({ jar: new Map(jar), n });
    }
    const { placeOrder } = await import("@/lib/orders");
    const address = { fullName: "Test Buyer", phone: "9876543210", line1: "1 Test Road", line2: "", landmark: "", city: "Pune", state: "Maharashtra", pincode: "411001", gstin: "", companyName: "" };
    const results = await Promise.allSettled(carts.map((c) => placeOrder({ cartId: c.jar.get("cart_id")!, userId: null, contact: { name: "T", email: `l${c.n}@test.invalid`, phone: `900000001${c.n}` }, address, note: "", expectedTotal: 470_000 })));
    expect(results.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
    expect(await db.order.count({ where: { couponId: cid, status: { not: "cancelled" } } })).toBe(1);
    // The winner never pays: after the hold the order is cancelled and the code is free again.
    await db.order.updateMany({ where: { couponId: cid }, data: { reservedUntil: new Date(Date.now() - 1000) } });
    await expireStaleOrders();
    newVisitor();
    await addItem(id.rug, null, 1);
    expect((await apply("LAST1"))?.message).toMatch(/applied/);
  });

  it("first order only", async () => {
    await makeCoupon({ code: "HELLO", firstOrderOnly: true });
    await addItem(id.rug, null, 1);
    await apply("HELLO");
    expect((await order({ contactEmail: "buyer@test.invalid", expectedTotal: "470000" }))?.message).toMatch(/first order/);
    expect((await outcome(() => order({ contactEmail: "new@test.invalid", contactPhone: "9111111111", expectedTotal: "470000" }))).to).toBeTruthy();
  });

  it("never charges a total the customer did not see", async () => {
    const cid = await makeCoupon({ code: "SHORT" });
    await addItem(id.rug, null, 1);
    await apply("SHORT");
    await db.coupon.update({ where: { id: cid }, data: { isActive: false } });
    expect((await order({ expectedTotal: "470000" }))?.message).toMatch(/not valid.*Remove the code/);
    await db.coupon.update({ where: { id: cid }, data: { isActive: true, percent: 5 } });
    expect((await order({ expectedTotal: "470000" }))?.message).toBe("The total is now ₹4,950, not ₹4,700. Please check the order summary and place the order again.");
    expect((await outcome(() => order({ expectedTotal: "495000" }))).to).toBeTruthy();
  });

  it("moves with the cart when a guest signs in", async () => {
    const user = await db.user.create({ data: { name: "Member", email: "member@test.invalid", phone: "9222222222", passwordHash: await hashPassword("x"), kind: "customer" } });
    await db.cart.create({ data: { id: "member-cart-0123456789ab", userId: user.id, items: { create: { productId: id.rug, quantity: 1 } } } });
    await addItem(id.chair, null, 1);
    await apply("SAVE10");
    await mergeGuestCart(user.id);
    await createSession(user.id, "customer_session");
    expect(await getCart()).toMatchObject({ subtotal: 1_500_000, discount: 150_000, coupon: { code: "SAVE10" } });
  });

  it("makes someone who tries many codes wait", async () => {
    let last;
    for (let i = 0; i < 12; i++) last = await apply(`GUESS${i}`);
    expect(last?.message).toMatch(/wait 15 minutes/);
    expect((await apply("SAVE10"))?.ok).toBe(false);
  });
});

describe("campaigns", () => {
  const campaign = (over: Record<string, string | number | boolean | File | number[]> = {}) =>
    form({ title: "Winter sale", slug: "", summary: "Warm rooms", body: "## How\n- One\n- Two", imageAlt: "", buttonLabel: "", buttonUrl: "", startsOn: "", endsOn: "", sortOrder: 0, couponId: 0, seoTitle: "", seoDescription: "", showOnHome: true, isPublished: true, ...over });
  const open = (slug: string) => outcome(async () => {
    try {
      return await renderPage(await OfferPage({ params: Promise.resolve({ slug }) }));
    } catch (e) {
      if (e instanceof NotFound) return "404";
      throw e;
    }
  }).then((r) => r.value!);
  const saved = async (over: Parameters<typeof campaign>[0] = {}, fd = campaign(over)) => {
    const r = await outcome(() => saveCampaignAction(null, fd));
    expect(r.to, JSON.stringify(r.value)).toMatch(/^\/admin\/campaigns\/\d+\?saved=/);
    return Number(/campaigns\/(\d+)/.exec(r.to!)![1]);
  };

  it("checks what is typed", async () => {
    await asStaff("Content Manager");
    const bad = async (over: Parameters<typeof campaign>[0]) => Object.keys((await saveCampaignAction(null, campaign(over)))?.fieldErrors ?? {});
    expect(await bad({ title: "" })).toEqual(["title"]);
    expect(await bad({ buttonLabel: "Go", buttonUrl: "javascript:alert(1)" })).toEqual(["buttonUrl"]);
    expect(await bad({ buttonLabel: "Go", buttonUrl: "//evil.example" })).toEqual(["buttonUrl"]);
    expect(await bad({ buttonLabel: "Go" })).toEqual(["buttonUrl"]);
    expect(await bad({ startsOn: addDays(today, 2), endsOn: today })).toEqual(["endsOn"]);
    expect(await bad({ couponId: 99999 })).toEqual(["couponId"]);
    expect(await bad({ image: new File(["<script>"], "x.png", { type: "image/png" }), imageAlt: "x" })).toEqual(["image"]);
  });

  it("shows between its dates, to everyone", async () => {
    await asStaff("Content Manager");
    const k = await db.coupon.findUniqueOrThrow({ where: { code: "FURN" } });
    const cid = await saved({ couponId: k.id, startsOn: today, endsOn: today });
    expect((await saveCampaignAction(null, campaign()))?.fieldErrors?.slug).toMatch(/different/);
    newVisitor();
    expect((await getLiveCampaigns()).map((c) => c.id)).toEqual([cid]);
    const html = await open("winter-sale");
    for (const part of ["Winter sale", "Warm rooms", "<li>One</li>", "FURN", "10% off", "Chair", "Lamp"]) expect(html).toContain(part);
    expect(html).not.toContain(">Rug<"); // not part of the code
    expect(await renderPage(await OffersPage())).toContain("/offers/winter-sale");

    // A code that is switched off is no longer advertised.
    await db.coupon.update({ where: { id: k.id }, data: { isActive: false } });
    expect(await open("winter-sale")).not.toContain("FURN");

    await db.campaign.update({ where: { id: cid }, data: { startsOn: "", endsOn: addDays(today, -1) } });
    expect(await getLiveCampaigns()).toEqual([]);
    expect(await open("winter-sale")).toContain("This offer has ended");
    expect(await renderPage(await OffersPage())).toContain("no offers right now");
  });

  it("hides drafts and later campaigns from visitors, with a preview for staff", async () => {
    await asStaff("Content Manager");
    await saved({ title: "Draft one", isPublished: false });
    await saved({ title: "Later one", startsOn: addDays(today, 1) });
    expect(await open("draft-one")).toContain("Preview for staff");
    expect(await open("later-one")).toContain("Preview for staff");
    await asStaff("Store Manager");
    expect(await open("draft-one")).toBe("404");
    newVisitor();
    expect(await open("draft-one")).toBe("404");
    expect(await open("later-one")).toBe("404");
    expect(await getLiveCampaigns()).toEqual([]);
  });

  it("stores, replaces and removes the picture file", async () => {
    await asStaff("Content Manager");
    const png = await sharp({ create: { width: 64, height: 36, channels: 3, background: "#315548" } }).png().toBuffer();
    const image = () => new File([new Uint8Array(png)], "b.png", { type: "image/png" });
    const onDisk = (url: string | null) => Boolean(url) && existsSync(path.join(tmp, "public", url!));
    expect((await saveCampaignAction(null, campaign({ title: "Photo", image: image() })))?.fieldErrors?.imageAlt).toBeTruthy();
    const cid = await saved({ title: "Photo", image: image(), imageAlt: "Green room" });
    const url = async () => (await db.campaign.findUniqueOrThrow({ where: { id: cid } })).imageUrl;
    const first = await url();
    expect(first).toMatch(/^\/uploads\/campaigns\/.+\.webp$/);
    expect(onDisk(first)).toBe(true);
    await saved({ id: cid, title: "Photo", imageAlt: "Green room" });
    expect(await url()).toBe(first);
    await saved({ id: cid, title: "Photo", image: image(), imageAlt: "Green room" });
    const second = await url();
    expect([second !== first, onDisk(first), onDisk(second)]).toEqual([true, false, true]);
    await saved({ id: cid, title: "Photo", imageAlt: "", removeImage: true });
    expect([await url(), onDisk(second)]).toEqual([null, false]);
    await saved({ id: cid, title: "Photo", image: image(), imageAlt: "Green room" });
    const third = await url();
    expect((await outcome(() => deleteCampaignAction(null, form({ id: cid })))).to).toBe("/admin/campaigns?deleted=1");
    expect(onDisk(third)).toBe(false);
  });
});

describe("demo products (made-up names, prices and stock photos)", () => {
  const NAME = "Imaginary Demo Rug";
  let demo: number;
  let brand: number;
  beforeAll(async () => {
    newVisitor();
    brand = (await db.brand.create({ data: { name: "Demo Brand A", slug: "demo-brand-a" } })).id;
    demo = (await db.product.create({ data: { name: NAME, slug: "imaginary-demo-rug", sku: "DEMO-1", categoryId: id.carpets, brandId: brand, pricePaise: 99_900, salePricePaise: 77_700, displayPricePaise: 77_700, stock: 50, isFeatured: true, isDemo: true, isPublished: true } })).id;
  });

  it("are in no list, filter, search, product page or sitemap", async () => {
    const all = await listProducts({}, parseFilters({}));
    expect(all.total).toBeGreaterThan(0);
    expect(all.products.map((p) => p.name)).not.toContain(NAME);
    expect(all.facets.brands).toEqual([]);
    expect((await listProducts({ q: "imaginary" }, parseFilters({}))).total).toBe(0);
    expect(await getProductBySlug("imaginary-demo-rug")).toBeNull();
    expect((await productsForCategories(["carpets"], 50)).map((p) => p.id)).not.toContain(demo);
    expect((await relatedProducts(id.rug, id.carpets, 50)).map((p) => p.id)).not.toContain(demo);
    expect(JSON.stringify(await sitemap())).not.toContain("imaginary-demo-rug");
    const html = await renderPage(await ShopPage({ searchParams: Promise.resolve({}) }));
    expect(html).not.toMatch(/Imaginary|Demo Brand|Demo listing|Example photo|demo-photos/);
  });
  it("can't be added to a cart, and one already in a cart can't be ordered", async () => {
    await expect(addItem(demo, null, 1)).rejects.toThrow(/no longer available/);
    await addItem(id.rug, null, 1);
    const cart = await db.cartItem.findFirstOrThrow({ where: { productId: id.rug }, orderBy: { createdAt: "desc" } });
    await db.cartItem.create({ data: { cartId: cart.cartId, productId: demo, quantity: 1 } });
    const before = await db.order.count();
    expect((await outcome(() => order())).value?.message).toMatch(/Imaginary Demo Rug.*can no longer be bought/);
    expect(await db.order.count()).toBe(before);
  });
  it("are never offered by the assistant", async () => {
    const r = await runTool("search_products", { query: "imaginary" }, { agent: "customer_support", staff: null, evidence: [], toolsUsed: [], approvals: [] });
    expect(r).toMatchObject({ isError: false, content: "[]" });
  });
  it("say plainly in an empty shop that products are being added", async () => {
    await db.product.updateMany({ where: { isDemo: false }, data: { isPublished: false } });
    const html = await renderPage(await ShopPage({ searchParams: Promise.resolve({}) }));
    expect(html).toContain("Products are being added");
    expect(html).toContain("/request-a-quote");
  });
});
