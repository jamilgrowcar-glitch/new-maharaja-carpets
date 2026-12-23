import { existsSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import sharp from "sharp";
import { cleanUp, form, jar, NotFound, outcome, Redirect, tmp } from "./harness";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/auth";
import { DEFAULT_ROLES, hasPermission, type Permission } from "@/lib/permissions";
import { loginAction, logoutAction } from "@/actions/admin-auth";
import * as staffA from "@/actions/admin-staff";
import * as catalog from "@/actions/admin-catalog";
import * as products from "@/actions/admin-products";
import * as orders from "@/actions/admin-orders";
import * as bookings from "@/actions/admin-bookings";
import * as quotes from "@/actions/admin-quotes";
import * as services from "@/actions/admin-services";
import * as content from "@/actions/admin-content";
import * as customers from "@/actions/admin-customers";
import { GET as exportCsv } from "@/app/admin/(panel)/reports/export/[kind]/route";
import { NextRequest } from "next/server";
import { addDays, istParts } from "@/lib/booking-dates";
import { renderPage } from "./render";
import { cancelOrder, markOrderPaid } from "@/lib/orders";

// Made-up passwords for accounts that exist only in the throwaway test database.
const START = "Start-Password-1";
const OWN = "Own-Password-22";
const mail = (role: string) => `${role.toLowerCase().replace(/\W+/g, "-")}@test.invalid`;
const roleId = new Map<string, number>();
const today = istParts(new Date()).ymd;
let png: Buffer;
const image = (name = "photo.png") => new File([new Uint8Array(png)], name, { type: "image/png" });

async function signIn(role: string, password = role === "Super Admin" ? START : OWN) {
  jar.clear();
  const r = await outcome(() => loginAction(null, form({ email: mail(role), password })));
  expect(r.to, `${role} signs in`).toBe("/admin");
}
const denied = "/admin?denied=1";
const staffId = async (role: string) => (await db.user.findUniqueOrThrow({ where: { email: mail(role) } })).id;

const ids = {} as Record<"category" | "product" | "customer" | "slot" | "paidOrder" | "booking" | "quote" | "serviceCategory" | "service" | "project" | "quoteContact" | "salesQuotation" | "lead" | "conversation", number>;

async function makeOrder(n: string, over: object = {}) {
  const o = await db.order.create({
    data: {
      number: n, accessToken: `tok-${n}`, userId: ids.customer, status: "confirmed", paymentStatus: "paid", customerName: "Test Buyer", email: "buyer@test.invalid", phone: "9876543210",
      shipName: "Test Buyer", shipPhone: "9876543210", shipLine1: "1 Test Road", shipCity: "Pune", shipState: "Maharashtra", shipPincode: "411001",
      subtotalPaise: 118000, taxablePaise: 100000, taxPaise: 18000, cgstPaise: 9000, sgstPaise: 9000, totalPaise: 118000, taxType: "cgst_sgst", paidAt: new Date(),
      items: { create: { productId: ids.product, name: "=Test chair", sku: "T-1", quantity: 1, unitPricePaise: 118000, priceIncludesTax: true, gstRate: 18, taxablePaise: 100000, taxPaise: 18000, totalPaise: 118000 } },
      payments: { create: { provider: "razorpay", providerOrderId: `po-${n}`, providerPaymentId: `pay-${n}`, amountPaise: 118000, status: "paid", verifiedVia: "webhook", isTest: false } },
      ...over,
    },
  });
  // The shop always records the stock it holds for an order.
  await db.stockMovement.create({ data: { productId: ids.product, change: -1, stockAfter: 0, reason: "order", orderId: o.id } });
  return o;
}

beforeAll(async () => {
  png = await sharp({ create: { width: 40, height: 30, channels: 3, background: "#315548" } }).png().toBuffer();
  await db.siteSetting.create({ data: { id: 1, brandName: "Test Shop", bookingDays: "0,1,2,3,4,5,6" } });
  for (const r of DEFAULT_ROLES) roleId.set(r.name, (await db.role.create({ data: { name: r.name, description: r.description, permissions: r.permissions.join(",") } })).id);
  // Only the very first account is made directly, as the seed does. Everyone else goes through the Staff screen's action.
  await db.user.create({ data: { name: "First Admin", email: mail("Super Admin"), kind: "staff", passwordHash: await hashPassword(START), roles: { create: { roleId: roleId.get("Super Admin")! } } } });
  ids.customer = (await db.user.create({ data: { name: "Test Buyer", email: "buyer@test.invalid", phone: "9876543210", passwordHash: await hashPassword(START), kind: "customer" } })).id;
  ids.quoteContact = (await db.quoteContact.create({ data: { name: "Test Customer", billState: "West Bengal" } })).id;
  ids.salesQuotation = (await db.salesQuotation.create({ data: { number: "T/1", baseNumber: "T/1", date: "2026-12-01", validUntil: "2026-12-16", customerName: "Test Customer", contactId: ids.quoteContact, billState: "West Bengal", sellerState: "West Bengal", items: { create: { name: "Carpet", quantity: 1 } } } })).id;
  ids.lead = (await db.lead.create({ data: { name: "Lead Person", phone: "919800000001", source: "phone" } })).id;
  ids.conversation = (await db.conversation.create({ data: { channel: "test", externalId: "admin-test", customerName: "Chat Person", leadId: ids.lead, messages: { create: { direction: "in", body: "Hello", status: "received" } } } })).id;
  ids.slot = (await db.bookingSlot.create({ data: { label: "9 am – 12 pm", startMinutes: 540, endMinutes: 720, capacity: 2 } })).id;
});
afterAll(async () => {
  await db.$disconnect();
  await cleanUp();
});

describe("signing in", () => {
  it("refuses wrong passwords and customer accounts", async () => {
    expect((await outcome(() => loginAction(null, form({ email: mail("Super Admin"), password: "wrong" })))).value?.error).toMatch(/not correct/);
    expect((await outcome(() => loginAction(null, form({ email: "buyer@test.invalid", password: START })))).value?.error).toMatch(/not correct/);
    expect(jar.size).toBe(0);
  });
  it("sends visitors to the sign-in page instead of running an action", async () => {
    expect((await outcome(() => orders.saveSettingsAction(null, form({ brandName: "Hacked" })))).to).toBe("/admin/login");
    expect((await db.siteSetting.findUniqueOrThrow({ where: { id: 1 } })).brandName).toBe("Test Shop");
  });
});

describe("staff and roles", () => {
  it("creates one person per role, who must replace their temporary password", { timeout: 120_000 }, async () => {
    await signIn("Super Admin");
    const bad = await outcome(() => staffA.createStaffAction(null, form({ name: "X", email: "nope", password: "short" })));
    expect(Object.keys(bad.value?.fieldErrors ?? {}).sort()).toEqual(["email", "name", "password", "roleIds"]);
    for (const r of DEFAULT_ROLES.slice(1)) {
      const res = await outcome(() => staffA.createStaffAction(null, form({ name: `Test ${r.name}`, email: mail(r.name), phone: "", password: START, roleIds: [roleId.get(r.name)!] })));
      expect(res.to, JSON.stringify(res.value)).toMatch(/^\/admin\/staff\/\d+\?created=1$/);
    }
    expect((await outcome(() => staffA.createStaffAction(null, form({ name: "Again", email: mail("Technician"), password: START, roleIds: [roleId.get("Technician")!] })))).value?.message).toMatch(/already exists/);
    for (const r of DEFAULT_ROLES.slice(1)) {
      await signIn(r.name, START);
      expect((await outcome(() => staffA.updateOwnProfileAction(null, form({ name: "Skipped" })))).to).toBe("/admin/account?change=1");
      expect((await outcome(() => staffA.changeOwnPasswordAction(null, form({ current: START, password: START, confirm: START })))).value?.fieldErrors?.password).toMatch(/different/);
      expect((await outcome(() => staffA.changeOwnPasswordAction(null, form({ current: START, password: OWN, confirm: OWN })))).to).toBe("/admin?password=1");
    }
  });

  it("protects the last Super Admin and your own account", async () => {
    await signIn("Super Admin");
    const me = await staffId("Super Admin");
    expect((await staffA.setStaffActiveAction(null, form({ userId: me, active: 0 })))?.message).toMatch(/own account/);
    expect((await staffA.updateStaffAction(null, form({ userId: me, name: "First Admin", roleIds: [roleId.get("Technician")!] })))?.message).toMatch(/only active Super Admin/);
  });

  it("stops a staff manager from giving or taking more access than they have", async () => {
    await signIn("Super Admin");
    const made = await outcome(() => staffA.saveRoleAction(null, form({ name: "HR", description: "", permissions: ["users.manage", "bookings.assigned", "bogus"] })));
    const hr = Number(/roles\/(\d+)/.exec(made.to ?? "")?.[1]);
    expect((await db.role.findUniqueOrThrow({ where: { id: hr } })).permissions).toBe("users.manage,bookings.assigned");
    await outcome(() => staffA.createStaffAction(null, form({ name: "Test HR", email: mail("HR"), password: START, roleIds: [hr] })));
    await signIn("HR", START);
    await outcome(() => staffA.changeOwnPasswordAction(null, form({ current: START, password: OWN, confirm: OWN })));
    const superId = await staffId("Super Admin");
    const meId = await staffId("HR");
    const superRole = roleId.get("Super Admin")!;
    expect((await outcome(() => staffA.createStaffAction(null, form({ name: "Friend", email: "f@test.invalid", password: START, roleIds: [superRole] })))).value?.fieldErrors?.roleIds).toMatch(/can't give/);
    expect((await staffA.updateStaffAction(null, form({ userId: meId, name: "Test HR", roleIds: [hr, superRole] })))?.ok).toBeFalsy();
    expect((await staffA.resetStaffPasswordAction(null, form({ userId: superId, password: OWN })))?.ok).toBeFalsy();
    expect((await staffA.setStaffActiveAction(null, form({ userId: superId, active: 0 })))?.ok).toBeFalsy();
    expect((await staffA.signOutStaffAction(null, form({ userId: superId })))?.ok).toBeFalsy();
    expect((await staffA.saveRoleAction(null, form({ roleId: hr, name: "HR", permissions: ["users.manage", "settings.edit"] })))?.message).toMatch(/Only a Super Admin/);
    // They can manage people whose access they hold themselves.
    expect((await staffA.updateStaffAction(null, form({ userId: await staffId("Technician"), name: "Test Technician", phone: "98765 43210", roleIds: [roleId.get("Technician")!] })))?.ok).toBe(true);

    await signIn("Super Admin");
    expect((await staffA.saveRoleAction(null, form({ roleId: superRole, name: "Super Admin", permissions: ["dashboard.view"] })))?.message).toMatch(/can't be changed/);
    expect((await outcome(() => staffA.deleteRoleAction(null, form({ roleId: hr })))).value?.message).toMatch(/has this role/);
    expect((await staffA.updateStaffAction(null, form({ userId: meId, name: "Test HR", roleIds: [roleId.get("Technician")!] })))?.ok).toBe(true);
    expect((await outcome(() => staffA.deleteRoleAction(null, form({ roleId: hr })))).to).toBe("/admin/staff/roles?deleted=1");
  });

  it("signs people out when disabled or given a new password", async () => {
    await signIn("HR");
    const cookie = new Map(jar);
    const id = await staffId("HR");
    await signIn("Super Admin");
    expect((await staffA.setStaffActiveAction(null, form({ userId: id, active: 0 })))?.ok).toBe(true);
    jar.clear();
    cookie.forEach((v, k) => jar.set(k, v));
    expect((await outcome(() => staffA.updateOwnProfileAction(null, form({ name: "Still here" })))).to).toBe("/admin/login");
    expect((await outcome(() => loginAction(null, form({ email: mail("HR"), password: OWN })))).value?.error).toBeTruthy();
    await signIn("Super Admin");
    await staffA.setStaffActiveAction(null, form({ userId: id, active: 1 }));
    expect((await staffA.resetStaffPasswordAction(null, form({ userId: id, password: START })))?.message).toBeTruthy();
    await staffA.resetStaffPasswordAction(null, form({ userId: id, password: START }));
    await signIn("HR", START);
    expect((await outcome(() => staffA.updateOwnProfileAction(null, form({ name: "x" })))).to).toBe("/admin/account?change=1");
  });
});

describe("catalogue", () => {
  const product = (over: Parameters<typeof form>[0] = {}) =>
    form({
      name: "Test chair", slug: "", sku: "T-1", categoryId: ids.category, brandId: "", shortDescription: "", description: "", material: "", colour: "", dimensions: "", size: "", thickness: "", warranty: "",
      deliveryInfo: "", hsnCode: "", priceType: "fixed", unit: "piece", price: "1180", salePrice: "", gstRate: 18, priceIncludesTax: true, stock: 10, lowStockThreshold: 2, isPublished: true, sortOrder: 0, seoTitle: "", seoDescription: "",
      variantsJson: "[]", specsJson: "[]", imagesJson: "[]", newImagesAlt: "[]", ...over,
    });

  it("manages categories and brands", async () => {
    await signIn("Content Manager");
    const base = { slug: "", parentId: "", description: "", sortOrder: 0, isActive: true, seoTitle: "", seoDescription: "" };
    expect((await outcome(() => catalog.saveCategoryAction(null, form({ ...base, name: "Chairs" })))).to).toContain("created=1");
    ids.category = (await db.category.findFirstOrThrow({ where: { slug: "chairs" } })).id;
    expect((await outcome(() => catalog.saveCategoryAction(null, form({ ...base, name: "Chairs" })))).value?.fieldErrors?.slug).toBeTruthy();
    expect((await outcome(() => catalog.saveCategoryAction(null, form({ ...base, id: ids.category, name: "Office chairs", slug: "chairs" })))).to).toContain("saved=1");
    expect((await outcome(() => catalog.saveBrandAction(null, form({ name: "Brand" })))).to).toBe(denied);
    await signIn("Store Manager");
    expect((await outcome(() => catalog.saveBrandAction(null, form({ name: "Brand", slug: "", isActive: true })))).value?.ok).toBe(true);
    expect((await outcome(() => catalog.deleteBrandAction(form({ id: 1 })))).to).toContain("deleted=1");
  });

  it("creates, edits and hides a product, with photo", async () => {
    await signIn("Store Manager");
    expect((await outcome(() => products.saveProductAction(null, product({ price: "" })))).value?.fieldErrors?.price).toBeTruthy();
    expect((await outcome(() => products.saveProductAction(null, product({ salePrice: "2000" })))).value?.fieldErrors?.salePrice).toBeTruthy();
    const notAnImage = new File(["just some text"], "photo.png", { type: "image/png" });
    expect((await outcome(() => products.saveProductAction(null, product({ newImages: notAnImage })))).value?.message).toMatch(/not a JPG/);
    const r = await outcome(() => products.saveProductAction(null, product({ newImages: image() })));
    expect(r.to, JSON.stringify(r.value)).toContain("saved=1");
    const p = await db.product.findUniqueOrThrow({ where: { sku: "T-1" }, include: { images: true } });
    ids.product = p.id;
    expect(p).toMatchObject({ pricePaise: 118000, stock: 10, isPublished: true });
    expect(existsSync(path.join(tmp, "public", p.images[0].url))).toBe(true);
    await outcome(() => products.saveProductAction(null, product({ id: p.id, name: "Test chair 2", stock: 12, stockLoaded: 10 })));
    expect(await db.product.findUniqueOrThrow({ where: { id: p.id } })).toMatchObject({ name: "Test chair 2", stock: 12 });
    await outcome(() => products.togglePublishAction(form({ id: p.id })));
    expect((await db.product.findUniqueOrThrow({ where: { id: p.id } })).isPublished).toBe(false);
    await outcome(() => products.togglePublishAction(form({ id: p.id })));
    expect((await outcome(() => products.deleteProductAction(form({ id: p.id })))).to).toBe(denied);
  });

  it("lets an Administrator delete a product and its photo file", async () => {
    await signIn("Administrator");
    await outcome(() => products.saveProductAction(null, product({ name: "Old rug", sku: "T-2", newImages: image() })));
    const p = await db.product.findUniqueOrThrow({ where: { sku: "T-2" }, include: { images: true } });
    expect((await outcome(() => products.deleteProductAction(form({ id: p.id })))).to).toContain("deleted=1");
    expect(existsSync(path.join(tmp, "public", p.images[0].url))).toBe(false);
  });

  it("adjusts stock, never below zero", async () => {
    await signIn("Inventory Manager");
    const adjust = (mode: string, amount: number) => orders.adjustStockAction(null, form({ productId: ids.product, variantId: "", mode, amount, note: "count" }));
    expect((await adjust("remove", 50))?.message).toMatch(/Only 12/);
    expect((await adjust("add", 3))?.ok).toBe(true);
    expect((await adjust("set", 8))?.message).toContain("Now 8");
    expect((await outcome(() => products.saveProductAction(null, product()))).to).toBe(denied);
  });
});

describe("orders, payments and refunds", () => {
  it("moves an order forward only in the right order", async () => {
    const o = await makeOrder("ORD-1");
    ids.paidOrder = o.id;
    await makeOrder("ORD-2", { isTest: true, payments: { create: { provider: "test_gateway", providerOrderId: "po-t", amountPaise: 118000, status: "paid", isTest: true } } });
    await signIn("Sales Manager");
    const move = (status: string) => orders.updateOrderStatusAction(null, form({ orderId: o.id, status, trackingInfo: "TRACK1" }));
    expect((await move("delivered"))?.message).toMatch(/cannot be moved/);
    for (const s of ["processing", "shipped", "delivered"]) expect((await move(s))?.ok, s).toBe(true);
    expect((await orders.saveAdminNoteAction(null, form({ orderId: o.id, adminNote: "note" })))?.ok).toBe(true);
    expect(await db.order.findUniqueOrThrow({ where: { id: o.id } })).toMatchObject({ status: "delivered", trackingInfo: "TRACK1", adminNote: "note" });
  });

  it("cancels, returns stock, and lets accounts record the refund", async () => {
    const o = await makeOrder("ORD-3");
    const before = (await db.product.findUniqueOrThrow({ where: { id: ids.product } })).stock;
    await signIn("Accounts Manager");
    expect((await outcome(() => orders.cancelOrderAdminAction(null, form({ orderId: o.id, reason: "No stock" })))).to).toBe(denied);
    expect((await orders.markRefundedAction(null, form({ orderId: o.id, reference: "rfnd_1" })))?.message).toMatch(/Only cancelled/);
    await signIn("Sales Manager");
    expect((await orders.cancelOrderAdminAction(null, form({ orderId: o.id, reason: "No stock" })))?.ok).toBe(true);
    expect((await db.product.findUniqueOrThrow({ where: { id: ids.product } })).stock).toBe(before + 1);
    await signIn("Accounts Manager");
    expect((await orders.markRefundedAction(null, form({ orderId: o.id, reference: "rfnd_1" })))?.ok).toBe(true);
    expect((await db.order.findUniqueOrThrow({ where: { id: o.id } })).paymentStatus).toBe("refunded");
  });

  it("gives back only the stock a late-paid order really holds", async () => {
    const product = async (sku: string, stock: number) => {
      const { id } = await db.product.create({ data: { name: sku, slug: sku.toLowerCase(), sku, categoryId: ids.category, pricePaise: 100, stock } });
      return { id, stock: async () => (await db.product.findUniqueOrThrow({ where: { id } })).stock };
    };
    const a = await product("LATE-A", 5);
    const b = await product("LATE-B", 1);
    const item = (productId: number, quantity: number) => ({ productId, name: "x", sku: "x", quantity, unitPricePaise: 100, priceIncludesTax: true, gstRate: 18, taxablePaise: 85, taxPaise: 15, totalPaise: 100 });
    // Expired and cancelled (stock went back); since then B has only 1 left, but the order needs 2.
    const o = await makeOrder("ORD-LATE", {
      status: "cancelled", paymentStatus: "unpaid", paidAt: null, stockReleased: true, isTest: true,
      items: { create: [item(a.id, 2), item(b.id, 2)] },
      payments: { create: { provider: "razorpay", providerOrderId: "po-late", amountPaise: 118000, status: "failed", isTest: true } },
    });
    const pay = await db.payment.findFirstOrThrow({ where: { orderId: o.id } });
    await markOrderPaid(pay.id, { providerPaymentId: "pay-late", via: "webhook" });
    expect([await a.stock(), await b.stock()]).toEqual([3, 1]);
    expect((await db.order.findUniqueOrThrow({ where: { id: o.id } })).adminNote).toMatch(/Stock problem/);
    await cancelOrder(o.id, { note: "Could not supply" });
    expect([await a.stock(), await b.stock()]).toEqual([5, 1]);
  });
  it("exports figures without test orders or contact details", async () => {
    await signIn("Accounts Manager");
    const get = async (kind: string) => {
      const res = await exportCsv(new NextRequest(`http://localhost/admin/reports/export/${kind}?period=month`), { params: Promise.resolve({ kind }) });
      return { status: res.status, text: await res.text() };
    };
    const o = await get("orders");
    expect(o.text).toContain("ORD-1");
    expect(o.text).not.toContain("ORD-2");
    expect(o.text).not.toMatch(/buyer@test|9876543210/);
    const g = await get("gst");
    expect(g.text).toContain("'=Test chair");
    expect(g.text).not.toContain("ORD-3");
    expect((await get("payments")).text).not.toContain("po-t");
    expect((await get("bookings")).status).toBe(200);
    expect((await get("secrets")).status).toBe(404);
    expect((await db.activityLog.findFirstOrThrow({ orderBy: { id: "desc" } })).action).toBe("export");
    await signIn("Store Manager");
    expect((await outcome(() => get("orders"))).to).toBe(denied);
  });
});

describe("services and bookings", () => {
  it("manages service categories and services", async () => {
    await signIn("Service Manager");
    const c = { name: "Window cleaning", slug: "", division: "cleaning", summary: "Inside and out", description: "", sortOrder: 0, isActive: true, seoTitle: "", seoDescription: "" };
    const made = await outcome(() => services.saveServiceCategoryAction(null, form(c)));
    ids.serviceCategory = Number(/(\d+)\?created/.exec(made.to ?? "")?.[1]);
    expect((await outcome(() => services.saveServiceCategoryAction(null, form({ ...c, id: ids.serviceCategory, name: "Glass cleaning", slug: "changed" })))).value?.ok).toBe(true);
    expect(await db.serviceCategory.findUniqueOrThrow({ where: { id: ids.serviceCategory } })).toMatchObject({ name: "Glass cleaning", slug: "window-cleaning" });
    const s = { name: "Balcony glass", slug: "", categoryId: ids.serviceCategory, summary: "", bookingMode: "book", startingPrice: "499.50", sortOrder: 0, isActive: true };
    expect((await outcome(() => services.saveServiceAction(null, form({ ...s, startingPrice: "abc" })))).value?.fieldErrors?.startingPrice).toBeTruthy();
    const sv = await outcome(() => services.saveServiceAction(null, form(s)));
    ids.service = Number(/(\d+)\?created/.exec(sv.to ?? "")?.[1]);
    expect((await db.service.findUniqueOrThrow({ where: { id: ids.service } })).startingPricePaise).toBe(49950);
    expect((await outcome(() => services.deleteServiceCategoryAction(null, form({ id: ids.serviceCategory })))).value?.message).toMatch(/still has 1/);
  });

  it("runs a booking from request to completion", async () => {
    const b = await db.booking.create({
      data: {
        number: "BK-1", accessToken: "t", userId: ids.customer, serviceId: ids.service, serviceName: "Balcony glass", categoryName: "Glass cleaning", division: "cleaning", date: addDays(today, 3), slotId: ids.slot, slotLabel: "9 am – 12 pm", slotStartMinutes: 540,
        customerName: "Test Buyer", email: "buyer@test.invalid", phone: "9876543210", addrLine1: "1 Test Road", addrCity: "Pune", addrState: "Maharashtra", addrPincode: "411001",
      },
    });
    await db.bookingSlotUsage.create({ data: { date: b.date, slotId: ids.slot, used: 1 } });
    ids.booking = b.id;
    const status = (s: string) => bookings.bookingStatusAction(null, form({ bookingId: b.id, status: s }));
    await signIn("Technician");
    expect((await outcome(() => status("confirmed"))).to).toBe(denied);
    await signIn("Service Manager");
    expect((await services.deleteServiceAction(null, form({ id: ids.service })))?.message).toMatch(/has 1 bookings/);
    expect((await status("completed"))?.ok).toBeFalsy();
    expect((await status("confirmed"))?.ok).toBe(true);
    expect((await bookings.bookingAssignAction(null, form({ bookingId: b.id, assignedToId: await staffId("Technician") })))?.ok).toBe(true);
    const moved = await bookings.bookingRescheduleAction(null, form({ bookingId: b.id, date: addDays(today, 4), slotId: ids.slot }));
    expect(moved?.ok, moved?.message).toBe(true);
    await signIn("Technician");
    expect((await status("in_progress"))?.ok).toBe(true);
    expect((await bookings.bookingNoteAction(null, form({ bookingId: b.id, adminNote: "Key with guard" })))?.ok).toBe(true);
    expect((await bookings.bookingStaffPhotosAction(null, form({ bookingId: b.id, photos: image() })))?.ok).toBe(true);
    expect((await status("completed"))?.ok).toBe(true);
    expect((await outcome(() => bookings.bookingCancelAction(null, form({ bookingId: b.id, reason: "no" })))).to).toBe(denied);
  });

  it("manages slots, open days and closed dates", async () => {
    await signIn("Service Manager");
    expect((await bookings.saveSlotAction(null, form({ label: "Late", start: "18:00", end: "17:00", capacity: 1 })))?.fieldErrors?.end).toBeTruthy();
    expect((await bookings.saveSlotAction(null, form({ label: "Late", start: "17:00", end: "19:00", capacity: 1, isActive: true })))?.ok).toBe(true);
    await bookings.deleteSlotAction(form({ id: (await db.bookingSlot.findFirstOrThrow({ where: { label: "Late" } })).id }));
    expect((await bookings.saveBookingRulesAction(null, form({ days: [], noticeHours: 1, maxDays: 1 })))?.fieldErrors?.days).toBeTruthy();
    expect((await bookings.saveBookingRulesAction(null, form({ days: [0, 1, 2, 3, 4, 5, 6], noticeHours: 12, maxDays: 60 })))?.ok).toBe(true);
    expect((await bookings.addBlackoutAction(null, form({ date: addDays(today, 9), reason: "Holiday" })))?.ok).toBe(true);
    await bookings.removeBlackoutAction(form({ id: (await db.bookingBlackout.findFirstOrThrow()).id }));
    expect(await db.bookingBlackout.count()).toBe(0);
  });
});

describe("quotations", () => {
  it("goes from request to draft, sent, approved, order and job", async () => {
    const r = await db.quoteRequest.create({
      data: { number: "QT-1", accessToken: "q", userId: ids.customer, projectType: "flooring", customerName: "Test Buyer", email: "buyer@test.invalid", phone: "9876543210", siteLine1: "1 Test Road", siteCity: "Pune", siteState: "Maharashtra", sitePincode: "411001" },
    });
    ids.quote = r.id;
    const build = (over: Parameters<typeof form>[0] = {}) =>
      form({
        requestId: r.id, title: "Floor", validUntil: addDays(today, 10), advancePercent: 0, terms: "", message: "",
        it_kind: ["goods", "service"], it_desc: ["Vinyl floor", "Fitting"], it_details: ["", ""], it_hsn: ["", ""], it_unit: ["sqft", "job"], it_qty: ["100", "1"], it_rate: ["50", "1000"], it_disc: ["10", ""], it_gst: ["18", "18"], ...over,
      });
    await signIn("Service Manager");
    expect((await outcome(() => quotes.saveQuotationAction(null, build()))).to).toBe(denied);
    await signIn("Sales Manager");
    expect((await quotes.quoteStatusAction(null, form({ requestId: r.id, to: "reviewing" })))?.ok).toBe(true);
    expect((await quotes.quoteNoteAction(null, form({ requestId: r.id, adminNote: "call first" })))?.ok).toBe(true);
    expect((await quotes.saveQuotationAction(null, build({ it_qty: ["0", "1"] })))?.fieldErrors?.it_0).toBeTruthy();
    const d = await quotes.saveQuotationAction(null, build());
    expect(d?.ok, d?.message).toBe(true);
    // 100 × ₹50 less 10% = 4,500, plus 1,000 = 5,500, plus 18% GST
    expect((await db.quotation.findUniqueOrThrow({ where: { id: d!.quotationId! } })).totalPaise).toBe(649000);
    expect((await quotes.convertToOrderAction(null, form({ requestId: r.id })))?.ok).toBeFalsy();
    expect((await quotes.saveQuotationAction(null, build({ quotationId: d!.quotationId, intent: "send" })))?.message).toMatch(/sent to the customer/);
    expect((await quotes.recordApprovalAction(null, form({ quotationId: d!.quotationId, note: "ok" })))?.fieldErrors?.note).toBeTruthy();
    expect((await quotes.recordApprovalAction(null, form({ quotationId: d!.quotationId, note: "Approved by phone" })))?.ok).toBe(true);
    const c = await quotes.convertToOrderAction(null, form({ requestId: r.id }));
    expect(c?.ok, c?.message).toBe(true);
    expect((await db.order.findFirstOrThrow({ where: { quoteRequestId: r.id } })).totalPaise).toBe(649000);
    const j = await quotes.createJobAction(null, form({ requestId: r.id, date: addDays(today, 5), slotId: ids.slot, title: "Fit floor" }));
    expect(j?.ok, j?.message).toBe(true);
    expect((await quotes.saveQuoteSettingsAction(null, form({ quoteValidityDays: 20, quoteTerms: "" })))?.ok).toBe(true);
  });
});

describe("website content, SEO and settings", () => {
  const settings = {
    brandName: "Test Shop", tagline: "", phone: "", email: "", whatsappNumber: "", addressLine: "", city: "", state: "", pincode: "", gstin: "", businessHours: "", deliveryFee: "0", freeDeliveryAbove: "", invoicePrefix: "INV",
    socialFacebook: "", socialInstagram: "", socialYoutube: "", socialLinkedin: "",
  };

  it("stores only changed texts and can bring the standard text back", async () => {
    await signIn("Content Manager");
    const save = (v: string) => content.saveContentAction(null, form({ group: "home", "home.heroText": v, "seo.home.title": "sneaky" }));
    expect((await save("New words"))?.ok).toBe(true);
    expect(await db.siteContent.findMany({ select: { key: true, value: true } })).toEqual([{ key: "home.heroText", value: "New words" }]);
    expect((await save("x".repeat(500)))?.fieldErrors?.["home.heroText"]).toBeTruthy();
    expect((await save(""))?.ok).toBe(true);
    expect(await db.siteContent.count()).toBe(0);
    expect((await content.saveContentAction(null, form({ group: "policies", "policy.privacy": "## Data\n\nText" })))?.ok).toBe(true);
  });

  it("manages questions and announcements, and refuses unsafe links", async () => {
    await signIn("Content Manager");
    expect((await content.saveFaqAction(null, form({ question: "Open on Sunday?", answer: "Please ask us.", topic: "contact", sortOrder: 0, isActive: true })))?.ok).toBe(true);
    const f = await db.faq.findFirstOrThrow();
    expect((await content.saveFaqAction(null, form({ id: f.id, question: "Open on Monday?", answer: "Please ask us.", topic: "home", sortOrder: 0 })))?.ok).toBe(true);
    expect((await content.deleteFaqAction(null, form({ id: f.id })))?.ok).toBe(true);
    const a = (linkUrl: string) => content.saveAnnouncementAction(null, form({ message: "Hello there", linkUrl, sortOrder: 0, isActive: true }));
    for (const bad of ["javascript:alert(1)", "//evil.example", "/\\evil.example", "http://x.example"]) expect((await a(bad))?.fieldErrors?.linkUrl, bad).toBeTruthy();
    expect((await a("/shop"))?.ok).toBe(true);
    expect((await content.deleteAnnouncementAction(null, form({ id: (await db.announcement.findFirstOrThrow()).id })))?.ok).toBe(true);
  });

  it("publishes a project only with photos", async () => {
    await signIn("Content Manager");
    const p = { title: "Test floor", slug: "", category: "Flooring", location: "Pune", completedOn: "2026-11", summary: "", description: "", sortOrder: 0 };
    expect((await outcome(() => content.saveProjectAction(null, form({ ...p, isPublished: true })))).value?.message).toMatch(/at least one photo/);
    const made = await outcome(() => content.saveProjectAction(null, form(p)));
    ids.project = Number(/(\d+)\?created/.exec(made.to ?? "")?.[1]);
    const add = (permission: boolean) => content.addProjectPhotosAction(null, form({ projectId: ids.project, photos: [image(), image()], kind: "before", alt: "Floor", permission }));
    expect((await add(false))?.fieldErrors?.permission).toBeTruthy();
    expect((await add(true))?.ok).toBe(true);
    expect((await outcome(() => content.saveProjectAction(null, form({ ...p, id: ids.project, isPublished: true })))).value?.ok).toBe(true);
    const imgs = await db.projectImage.findMany();
    const remove = (id: number) => content.updateProjectPhotoAction(null, form({ id, intent: "delete" }));
    expect((await content.updateProjectPhotoAction(null, form({ id: imgs[1].id, intent: "save", alt: "After", kind: "after", sortOrder: 5 })))?.ok).toBe(true);
    expect((await remove(imgs[0].id))?.ok).toBe(true);
    expect(existsSync(path.join(tmp, "public", imgs[0].url))).toBe(false);
    expect((await remove(imgs[1].id))?.message).toMatch(/needs a photo/);
  });

  it("saves SEO texts and settings", async () => {
    await signIn("Content Manager");
    expect((await content.saveSeoPagesAction(null, form({ "seo.home.title": "My title", "seo.about.description": "About text" })))?.ok).toBe(true);
    expect((await content.saveSeoSettingsAction(null, form({ allowIndexing: true, defaultMetaDescription: "", googleVerification: '<meta name="google-site-verification" content="abcDEF_123-456789" />' })))?.ok).toBe(true);
    expect(await db.siteSetting.findUniqueOrThrow({ where: { id: 1 } })).toMatchObject({ googleVerification: "abcDEF_123-456789", allowIndexing: true });
    expect((await outcome(() => orders.saveSettingsAction(null, form(settings)))).to).toBe(denied);
  });

  it("checks business settings and the logo", async () => {
    await signIn("Administrator");
    const bad = await orders.saveSettingsAction(null, form({ ...settings, gstin: "123", socialFacebook: "https://facebook.com.evil.example/x", socialInstagram: "javascript:alert(1)" }));
    expect(Object.keys(bad?.fieldErrors ?? {})).toEqual(expect.arrayContaining(["gstin", "socialFacebook", "socialInstagram"]));
    expect((await orders.saveSettingsAction(null, form({ ...settings, socialInstagram: "https://www.instagram.com/test" })))?.ok).toBe(true);
    expect((await orders.saveLogoAction(null, form({ intent: "save", logo: image("logo.png") })))?.ok).toBe(true);
    const { logoUrl } = await db.siteSetting.findUniqueOrThrow({ where: { id: 1 } });
    expect(existsSync(path.join(tmp, "public", logoUrl!))).toBe(true);
    expect((await orders.saveLogoAction(null, form({ intent: "remove" })))?.ok).toBe(true);
    expect(existsSync(path.join(tmp, "public", logoUrl!))).toBe(false);
  });

  it("disables and re-enables a customer, never a staff account", async () => {
    await signIn("Administrator");
    const act = (id: number, intent: string) => customers.customerAccessAction(null, form({ id, intent }));
    expect((await act(ids.customer, "disable"))?.ok).toBe(true);
    expect((await db.user.findUniqueOrThrow({ where: { id: ids.customer } })).isActive).toBe(false);
    expect((await act(ids.customer, "enable"))?.ok).toBe(true);
    expect((await act(await staffId("Super Admin"), "disable"))?.message).toMatch(/not found/);
    await signIn("Sales Manager");
    expect((await outcome(() => act(ids.customer, "disable"))).to).toBe(denied);
  });
});

describe("the remaining operations", () => {
  it("deletes empty categories only", async () => {
    await signIn("Store Manager");
    expect((await outcome(() => catalog.deleteCategoryAction(form({ id: ids.category })))).to).toContain("blocked=1");
    const empty = await db.category.create({ data: { name: "Empty", slug: "empty" } });
    expect((await outcome(() => catalog.deleteCategoryAction(form({ id: empty.id })))).to).toContain("deleted=1");
    expect(await db.category.findUnique({ where: { id: empty.id } })).toBeNull();
  });

  it("saves product options and adds up their stock", async () => {
    await signIn("Store Manager");
    const option = (name: string, sku: string, stock: number) => ({ name, sku, price: "", salePrice: "", stock });
    const r = await outcome(() =>
      products.saveProductAction(null, form({
        name: "Rug", slug: "", sku: "R-1", categoryId: ids.category, brandId: "", shortDescription: "", description: "", material: "", colour: "", dimensions: "", size: "", thickness: "", warranty: "", deliveryInfo: "", hsnCode: "",
        priceType: "fixed", unit: "piece", price: "500", salePrice: "", gstRate: 12, stock: 0, lowStockThreshold: 0, isPublished: true, sortOrder: 0, seoTitle: "", seoDescription: "",
        variantsJson: JSON.stringify([option("Red", "R-1-RED", 4), option("Blue", "R-1-BLUE", 6)]), specsJson: JSON.stringify([{ label: "Pile", value: "Cut" }]), imagesJson: "[]",
      })),
    );
    expect(r.to, JSON.stringify(r.value)).toContain("saved=1");
    const p = await db.product.findUniqueOrThrow({ where: { sku: "R-1" }, include: { variants: true, specs: true } });
    expect([p.stock, p.variants.length, p.specs.length]).toEqual([10, 2, 1]);
    const red = p.variants.find((v) => v.sku === "R-1-RED")!;
    expect((await orders.adjustStockAction(null, form({ productId: p.id, variantId: red.id, mode: "remove", amount: 4 })))?.ok).toBe(true);
    expect((await db.product.findUniqueOrThrow({ where: { id: p.id } })).stock).toBe(6);
  });

  it("removes demo products and nothing else", async () => {
    await db.product.create({ data: { name: "Demo", slug: "demo", sku: "DEMO-1", categoryId: ids.category, isDemo: true } });
    const real = await db.product.count({ where: { isDemo: false } });
    await signIn("Store Manager");
    expect((await outcome(() => products.removeDemoProductsAction())).to).toBe(denied);
    await signIn("Administrator");
    await outcome(() => products.removeDemoProductsAction());
    expect(await db.product.count({ where: { isDemo: true } })).toBe(0);
    expect(await db.product.count()).toBe(real);
  });

  it("assigns a quotation, adds files, deletes a draft and sends one", async () => {
    const r = await db.quoteRequest.create({
      data: { number: "QT-2", accessToken: "q2", projectType: "flooring", customerName: "Test Buyer", email: "buyer@test.invalid", phone: "9876543210", siteLine1: "1 Test Road", siteCity: "Pune", siteState: "Maharashtra", sitePincode: "411001" },
    });
    await signIn("Sales Manager");
    expect((await quotes.quoteAssignAction(null, form({ requestId: r.id, assignedToId: ids.customer })))?.ok).toBeFalsy();
    expect((await quotes.quoteAssignAction(null, form({ requestId: r.id, assignedToId: await staffId("Sales Manager") })))?.ok).toBe(true);
    const files = await quotes.staffQuoteFilesAction(null, form({ requestId: r.id, files: image() }));
    expect(files?.ok, files?.message).toBe(true);
    const draft = () =>
      quotes.saveQuotationAction(null, form({ requestId: r.id, title: "Floor", validUntil: addDays(today, 10), advancePercent: 0, terms: "", message: "", it_kind: "goods", it_desc: "Vinyl floor", it_details: "", it_hsn: "", it_unit: "sqft", it_qty: "10", it_rate: "50", it_disc: "", it_gst: "18" }));
    const first = await draft();
    await quotes.deleteDraftAction(form({ quotationId: first!.quotationId }));
    expect(await db.quotation.count({ where: { requestId: r.id } })).toBe(0);
    const second = await draft();
    expect((await quotes.sendQuotationAction(null, form({ quotationId: second!.quotationId })))?.ok).toBe(true);
    await quotes.deleteDraftAction(form({ quotationId: second!.quotationId }));
    expect(await db.quotation.count({ where: { requestId: r.id } }), "a sent quotation can't be deleted").toBe(1);
    expect(await db.activityLog.count({ where: { entityType: "Quotation", entityId: String(second!.quotationId), action: "delete" } })).toBe(0);
  });

  it("deletes a project together with its photo files", async () => {
    await signIn("Content Manager");
    const made = await outcome(() => content.saveProjectAction(null, form({ title: "Old job", slug: "", category: "", location: "", completedOn: "", summary: "", description: "", sortOrder: 0 })));
    const id = Number(/(\d+)\?created/.exec(made.to ?? "")?.[1]);
    expect((await content.addProjectPhotosAction(null, form({ projectId: id, photos: image(), kind: "photo", alt: "", permission: true })))?.ok).toBe(true);
    const photo = await db.projectImage.findFirstOrThrow({ where: { projectId: id } });
    expect((await outcome(() => content.deleteProjectAction(null, form({ id })))).to).toContain("deleted=1");
    expect(existsSync(path.join(tmp, "public", photo.url))).toBe(false);
  });

  it("lets staff edit their own name and the Super Admin sign someone out", async () => {
    await signIn("Technician");
    expect((await staffA.updateOwnProfileAction(null, form({ name: "Test Technician", phone: "12" })))?.fieldErrors?.phone).toBeTruthy();
    expect((await staffA.updateOwnProfileAction(null, form({ name: "Test Technician", phone: "98765 43210" })))?.ok).toBe(true);
    const cookie = new Map(jar);
    await signIn("Super Admin");
    expect((await staffA.signOutStaffAction(null, form({ userId: await staffId("Technician") })))?.ok).toBe(true);
    jar.clear();
    cookie.forEach((v, k) => jar.set(k, v));
    expect((await outcome(() => staffA.updateOwnProfileAction(null, form({ name: "Still here" })))).to).toBe("/admin/login");
  });
});
/** Every admin screen, with the permission(s) that open it. undefined = any signed-in staff member. */
const A = "../../src/app/admin/(panel)";
// The pattern leaves out "(panel)", because brackets have a special meaning in file patterns.
const modules = Object.fromEntries(
  Object.entries(import.meta.glob<{ default: (p: never) => Promise<unknown> }>("../../src/app/admin/**/page.tsx")).filter(([file]) => file.startsWith(A)),
);
const none = () => ({});
const screens: [string, Permission[] | undefined, () => Record<string, string>][] = [
  ["", undefined, none],
  ["/account", undefined, none],
  ["/settings", ["dashboard.view"], none],
  ["/activity", ["activity.view"], none],
  ["/bookings", ["bookings.view", "bookings.assigned"], none],
  ["/bookings/slots", ["bookings.edit"], none],
  ["/bookings/[id]", ["bookings.view", "bookings.assigned"], () => ({ id: String(ids.booking) })],
  ["/brands", ["brands.edit"], none],
  ["/categories", ["categories.edit"], none],
  ["/categories/[id]", ["categories.edit"], () => ({ id: String(ids.category) })],
  ["/design", ["content.edit"], none],
    ["/content", ["content.edit"], none],
  ["/content/[page]", ["content.edit"], () => ({ page: "policies" })],
  ["/content/faqs", ["content.edit"], none],
  ["/content/announcements", ["content.edit"], none],
  ["/content/projects", ["content.edit"], none],
  ["/content/projects/[id]", ["content.edit"], () => ({ id: String(ids.project) })],
  ["/customers", ["customers.view"], none],
  ["/customers/[id]", ["customers.view"], () => ({ id: String(ids.customer) })],
  ["/inventory", ["products.view"], none],
  ["/orders", ["orders.view"], none],
  ["/orders/[id]", ["orders.view"], () => ({ id: String(ids.paidOrder) })],
  ["/payments", ["payments.view"], none],
  ["/products", ["products.view"], none],
  ["/products/new", ["products.edit"], none],
  ["/products/[id]", ["products.view"], () => ({ id: String(ids.product) })],
  ["/quotes", ["quotes.view"], none],
  ["/quotes/settings", ["quotes.edit"], none],
  ["/quotes/[id]", ["quotes.view"], () => ({ id: String(ids.quote) })],
  ["/reports", ["reports.view"], none],
  ["/quotation", ["quotations.view"], none],
  ["/quotation/new", ["quotations.edit"], none],
  ["/quotation/history", ["quotations.view"], none],
  ["/quotation/[id]", ["quotations.view"], () => ({ id: String(ids.salesQuotation) })],
  ["/quotation/[id]/edit", ["quotations.edit"], () => ({ id: String(ids.salesQuotation) })],
  ["/quotation/products", ["quotations.master"], none],
  ["/quotation/products/[id]", ["quotations.master"], () => ({ id: "new" })],
  ["/quotation/products/categories", ["quotations.master"], none],
  ["/quotation/products/import", ["quotations.master"], none],
  ["/quotation/customers", ["quotations.view"], none],
  ["/quotation/customers/new", ["quotations.edit"], none],
  ["/quotation/customers/[id]", ["quotations.view"], () => ({ id: String(ids.quoteContact) })],
  ["/quotation/templates", ["quotations.view"], none],
  ["/quotation/templates/[id]", ["quotations.master"], () => ({ id: "new" })],
  ["/quotation/settings", ["quotations.settings"], none],
  ["/quotation/reports", ["quotations.view"], none],
  ["/seo", ["seo.edit"], none],
  ["/coupons", ["coupons.edit"], none],
  ["/coupons/[id]", ["coupons.edit"], () => ({ id: "new" })],
  ["/campaigns", ["campaigns.edit"], none],
  ["/campaigns/[id]", ["campaigns.edit"], () => ({ id: "new" })],
  ["/services", ["services.edit"], none],
  ["/services/[id]", ["services.edit"], () => ({ id: String(ids.service) })],
  ["/services/categories/[id]", ["services.edit"], () => ({ id: String(ids.serviceCategory) })],
  ["/staff", ["users.manage"], none],
  ["/staff/new", ["users.manage"], none],
  ["/staff/roles", ["users.manage"], none],
  ["/staff/roles/[id]", ["users.manage"], () => ({ id: String(roleId.get("Technician")) })],
  ["/staff/[id]", ["users.manage"], () => ({ id: "1" })],
  ["/ai", ["ai.dashboard"], none],
  ["/ai/approvals", ["approvals.decide", "ai.dashboard"], none],
  ["/ai/leads", ["leads.view"], none],
  ["/ai/leads/[id]", ["leads.view"], () => ({ id: String(ids.lead) })],
  ["/ai/follow-ups", ["leads.view"], none],
  ["/ai/inbox", ["inbox.view"], none],
  ["/ai/inbox/[id]", ["inbox.view"], () => ({ id: String(ids.conversation) })],
  ["/ai/assistant", ["ai.assistant"], none],
  ["/ai/complaints", ["complaints.edit"], none],
  ["/ai/automation", ["automation.manage"], none],
  ["/ai/notifications", undefined, none],
];

describe("every admin screen", () => {
  it("is covered by the list above", () => {
    expect(screens.map(([s]) => `${A}${s}/page.tsx`).sort()).toEqual(Object.keys(modules).sort());
  });

  it.each(DEFAULT_ROLES.map((r) => r.name))("opens only what %s may see", { timeout: 120_000 }, async (role) => {
    await signIn(role);
    const perms = new Set<string>(DEFAULT_ROLES.find((r) => r.name === role)!.permissions);
    for (const [screen, needed, params] of screens) {
      const Page = (await modules[`${A}${screen}/page.tsx`]()).default;
      const props = { params: Promise.resolve(params()), searchParams: Promise.resolve({}) } as never;
      const allowed = !needed || needed.some((p) => hasPermission(perms, p));
      let result: string;
      try {
        const html = await renderPage(await Page(props));
        result = /<h1/.test(html) ? "shown" : `no heading: ${html.slice(0, 200)}`;
      } catch (e) {
        if (e instanceof Redirect) result = e.url === "/admin/content/home" ? "shown" : e.url;
        else if (e instanceof NotFound) result = "not found";
        else throw new Error(`${role} ${screen || "/"}: ${(e as Error).stack}`);
      }
      expect(result, `${role} opening /admin${screen}`).toBe(allowed ? "shown" : denied);
    }
  });

  it("closes after signing out", async () => {
    await signIn("Super Admin");
    expect((await outcome(() => logoutAction())).to).toBe("/admin/login");
    const Page = (await modules[`${A}/orders/page.tsx`]()).default;
    expect((await outcome(() => Page({ params: Promise.resolve({}), searchParams: Promise.resolve({}) } as never))).to).toBe("/admin/login");
  });
});
