import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { cleanUp, form, jar, outcome, tmp } from "./harness";
import { readPdf } from "./pdf-text";
import { renderPage } from "./render";

const mail = vi.hoisted(() => ({ ready: false, accept: true, sent: [] as { to: string; attachments?: { filename: string; content: Buffer }[] }[] }));
vi.mock("@/lib/mail", () => ({
  mailConfigured: () => mail.ready,
  sendMail: async (to: string, _s: string, _t: string, attachments?: { filename: string; content: Buffer }[]) => {
    if (!mail.accept) return { sent: false, error: "refused" };
    mail.sent.push({ to, attachments });
    return { sent: true };
  },
  siteUrl: (p = "") => p,
}));

import * as A from "@/actions/quotations";
import { createSession } from "@/lib/auth";
import { addDays } from "@/lib/booking-dates";
import { db } from "@/lib/db";
import { DEFAULT_ROLES } from "@/lib/permissions";
import { editorSchema, emptyCustomer, type EditorItem, type EditorState } from "@/lib/quotation/editor";
import { pickList } from "@/lib/quotation/master";
import { buildSalesQuotationPdf } from "@/lib/quotation/pdf";
import { companyOf, loadQuotation, today } from "@/lib/quotation/server";
import { fromCsv, readSheetFile, toXlsx } from "@/lib/quotation/sheet";
import { summary } from "@/lib/quotation/stats";
import Dashboard from "@/app/admin/(panel)/quotation/page";
import History from "@/app/admin/(panel)/quotation/history/page";
import NewPage from "@/app/admin/(panel)/quotation/new/page";
import ViewPage from "@/app/admin/(panel)/quotation/[id]/page";
import EditPage from "@/app/admin/(panel)/quotation/[id]/edit/page";
import Products from "@/app/admin/(panel)/quotation/products/page";
import ProductPage from "@/app/admin/(panel)/quotation/products/[id]/page";
import Categories from "@/app/admin/(panel)/quotation/products/categories/page";
import Customers from "@/app/admin/(panel)/quotation/customers/page";
import CustomerPage from "@/app/admin/(panel)/quotation/customers/[id]/page";
import Templates from "@/app/admin/(panel)/quotation/templates/page";
import Settings from "@/app/admin/(panel)/quotation/settings/page";
import Reports from "@/app/admin/(panel)/quotation/reports/page";
import { GET as pdfRoute } from "@/app/admin/(panel)/quotation/[id]/pdf/route";
import { POST as previewRoute } from "@/app/admin/(panel)/quotation/preview/route";
import { GET as fileRoute } from "@/app/admin/(panel)/quotation/file/[name]/route";

const staff = {} as Record<string, number>;
const asStaff = async (role: string) => {
  jar.clear();
  await createSession(staff[role]);
};
const item = (over: Partial<EditorItem> = {}): EditorItem => ({ key: "a", catalogItemId: null, groupName: "Carpets", name: "Roller Carpet", description: "Loop pile, maroon", kind: "goods", hsnSac: "", unit: "sq ft", quantity: "100", rate: "55", discount: "", gstRate: "18", ...over });
const state = (over: Partial<EditorState> = {}, customer: Partial<EditorState["customer"]> = {}): EditorState =>
  editorSchema.parse({ customer: { ...emptyCustomer("West Bengal"), name: "Asha Traders", phone: "9876543210", billAddress: "1 Park Street", billCity: "Kolkata", billPincode: "700016", ...customer }, date: today(), validUntil: addDays(today(), 15), subject: "Quotation for Supply of Carpet with Installation", items: [item()], ...over });
async function draft(over: Partial<EditorState> = {}, customer: Partial<EditorState["customer"]> = {}) {
  const r = await A.saveQuotationAction({ id: null, stamp: null, state: state(over, customer) });
  if (!r.ok) throw new Error(JSON.stringify(r));
  return r;
}
const finalise = (id: number) => A.finaliseAction(null, form({ id }));
async function final(over: Partial<EditorState> = {}, customer: Partial<EditorState["customer"]> = {}) {
  const d = await draft(over, customer);
  expect(await finalise(d.id)).toMatchObject({ ok: true });
  return d;
}
const pdfOf = async (id: number) => {
  const q = (await loadQuotation(id))!;
  return readPdf(await buildSalesQuotationPdf(q, await companyOf(q)));
};
const params = (id: number | string) => Promise.resolve({ id: String(id) });
const none = Promise.resolve({});

beforeAll(async () => {
  await db.siteSetting.create({ data: { id: 1, brandName: "Test Shop", state: "West Bengal" } });
  for (const name of ["Administrator", "Sales Manager", "Sales Staff", "Accounts Manager", "Store Manager"]) {
    const role = await db.role.create({ data: { name, description: "", permissions: DEFAULT_ROLES.find((x) => x.name === name)!.permissions.join(",") } });
    staff[name] = (await db.user.create({ data: { name: `Test ${name}`, email: `${name.replace(" ", "")}@test.invalid`, kind: "staff", passwordHash: "x", roles: { create: { roleId: role.id } } } })).id;
  }
});
afterAll(async () => {
  await db.$disconnect();
  await cleanUp();
});

describe("the database change", () => {
  it("adds the company details and the whole product list, without prices or GST rates", async () => {
    expect(await db.quotationSetting.findUnique({ where: { id: 1 } })).toMatchObject({ companyName: "NEW MAHARAJA CARPETS", state: "West Bengal", numberFormat: "MHC/{FY}/{0000}", gstin: "", bankAccountNumber: "" });
    expect([await db.quoteGroup.count(), await db.quoteCatalogItem.count(), await db.salesQuotationTemplate.count()]).toEqual([10, 156, 8]);
    expect(await db.quoteCatalogItem.count({ where: { OR: [{ gstRate: { not: null } }, { pricePaise: { not: null } }, { costPaise: { not: null } }] } })).toBe(0);
    const list = await pickList();
    expect(list.groups.map((g) => g.name)).toEqual(["Carpets", "Artificial Grass", "Flooring", "Wallpaper", "Curtains and Blinds", "Sofa and Upholstery", "Office Furniture", "Home Furniture", "Cleaning Services", "Installation, Repair and Maintenance"]);
    expect(list.items).toHaveLength(156);
  });
});

describe("who may do what", () => {
  it("turns away visitors and staff without the permission, on every action", async () => {
    jar.clear();
    const save = () => A.saveQuotationAction({ id: null, stamp: null, state: state() });
    expect((await outcome(save)).to).toBe("/admin/login");
    const edit = [save, () => A.findCustomersAction("a"), () => A.keepCustomItemAction({} as never), ...[A.finaliseAction, A.askApprovalAction, A.duplicateAction, A.reviseAction, A.deleteDraftAction, A.emailQuotationAction, A.saveContactAction, A.archiveContactAction].map((f) => () => f(null, form({ id: 1 }))), () => A.outcomeAction(null, form({ id: 1, to: "accepted" })), () => A.whatsappOpenedAction(1)];
    const master = [...[A.saveMasterItemAction, A.removeMasterItemAction, A.saveGroupAction, A.deleteGroupAction, A.templateFromAction, A.deleteTemplateAction].map((f) => () => f(null, form({ id: 1 }))), () => A.importMasterAction(null, form({})), () => A.saveTemplateAction({ id: null, name: "x", state: {} })];
    const approve = [() => A.approveAction(null, form({ id: 1, decision: "approve" }))];
    const settings = [() => A.saveQuotationSettingsAction(null, form({}))];
    const denied = async (role: string, list: (() => Promise<unknown>)[]) => {
      await asStaff(role);
      for (const f of list) expect((await outcome(f)).to, `${role}: ${f}`).toBe("/admin?denied=1");
    };
    await denied("Store Manager", [...edit, ...master, ...approve, ...settings]);
    await denied("Accounts Manager", [...edit, ...master, ...approve, ...settings]);
    await denied("Sales Staff", [...master, ...approve, ...settings]);
    await denied("Sales Manager", settings);
    expect(await db.salesQuotation.count()).toBe(0);
  });
  it("guards the PDF, preview, pictures and pages as well", async () => {
    await asStaff("Sales Staff");
    const d = await draft();
    const get = (r: string | null) => (r ? asStaff(r) : Promise.resolve(jar.clear())).then(() => pdfRoute(new Request("http://x/pdf"), { params: params(d.id) }));
    expect((await get(null)).status).toBe(404);
    expect((await get("Store Manager")).status).toBe(404);
    const ok = await get("Accounts Manager");
    expect([ok.status, ok.headers.get("content-type"), ok.headers.get("cache-control")]).toEqual([200, "application/pdf", "private, no-store"]);
    const preview = () => previewRoute(new Request("http://x", { method: "POST", body: JSON.stringify({ state: state() }) }));
    expect((await preview()).status).toBe(403);
    jar.clear();
    expect((await preview()).status).toBe(403);
    expect((await outcome(() => Dashboard({ searchParams: none }))).to).toBe("/admin/login");
    await asStaff("Sales Staff");
    for (const p of [() => Products({ searchParams: none }), () => Settings(), () => Categories()]) expect((await outcome(p)).to).toBe("/admin?denied=1");
  });
});

describe("drafts and numbers", () => {
  it("numbers without gaps in use, saves everything and works the sums out on the server", async () => {
    await asStaff("Sales Staff");
    const first = await draft({ customerRef: "ENQ-7", items: [item(), item({ key: "b", name: "Carpet Installation", kind: "service", quantity: "100", rate: "8", gstRate: "18" })], charges: [{ key: "c", label: "Transportation charges", amount: "750", gstRate: "18" }], discountKind: "percent", discountValue: "10" });
    const second = await draft();
    expect(first.number).toMatch(/^MHC\/\d{4}-\d\d\/\d{4}$/);
    expect(Number(second.number.slice(-4))).toBe(Number(first.number.slice(-4)) + 1);
    // 5,500 + 800 = 6,300; less 630; + 750 = 6,420; GST 18% = 1,155.60; 7,575.60 → 7,576
    expect(await loadQuotation(first.id)).toMatchObject({ status: "draft", subtotalPaise: 630000, discountPaise: 63000, chargesPaise: 75000, taxablePaise: 642000, cgstPaise: 57780, sgstPaise: 57780, igstPaise: 0, roundOffPaise: 40, totalPaise: 757600, customerRef: "ENQ-7" });
  });
  it("gives different numbers when two people save at the same moment", async () => {
    await asStaff("Sales Staff");
    const all = await Promise.all(Array.from({ length: 6 }, () => draft({ saveCustomer: false })));
    expect(new Set(all.map((x) => x.number)).size).toBe(6);
  });
  it("doesn't let two people overwrite each other", async () => {
    await asStaff("Sales Staff");
    const d = await draft();
    const a = await A.saveQuotationAction({ id: d.id, stamp: d.stamp, state: state({ reference: "mine" }) });
    expect(a.ok).toBe(true);
    const b = await A.saveQuotationAction({ id: d.id, stamp: d.stamp, state: state({ reference: "theirs" }) });
    expect(b).toMatchObject({ ok: false, message: expect.stringContaining("Someone else saved") });
    expect((await loadQuotation(d.id))!.reference).toBe("mine");
  });
  it("keeps out wrong input", async () => {
    await asStaff("Sales Staff");
    expect(await A.saveQuotationAction({ id: null, stamp: null, state: state({ items: [item({ quantity: "-1" })] }) })).toMatchObject({ ok: false, errors: { "items.0.quantity": expect.any(String) } });
    expect(await A.saveQuotationAction({ id: null, stamp: null, state: null })).toMatchObject({ ok: false });
    expect(await A.saveQuotationAction({ id: null, stamp: null, state: { ...state(), items: Array(501).fill(item()) } })).toMatchObject({ ok: false });
  });
  it("uses IGST for a customer in another state", async () => {
    await asStaff("Sales Staff");
    const d = await draft({}, { name: "Delhi Buyer", billState: "Delhi", billCity: "New Delhi", billPincode: "110001" });
    expect(await loadQuotation(d.id)).toMatchObject({ taxType: "inter", cgstPaise: 0, igstPaise: 99000, totalPaise: 649000 });
  });
  it("only deletes drafts", async () => {
    await asStaff("Sales Staff");
    const d = await draft();
    expect((await outcome(() => A.deleteDraftAction(null, form({ id: d.id })))).to).toContain("deleted=");
    expect(await loadQuotation(d.id)).toBeNull();
    const f = await final();
    expect(await A.deleteDraftAction(null, form({ id: f.id }))).toMatchObject({ message: expect.stringContaining("Only drafts") });
    expect(await loadQuotation(f.id)).not.toBeNull();
  });
});

describe("customers", () => {
  it("saves a new customer once and reuses them", async () => {
    await asStaff("Sales Staff");
    const before = await db.quoteContact.count({ where: { name: "Asha Traders" } });
    expect(before).toBe(1);
    const a = await draft({}, { phone: "+91 98765 43210", email: "asha@test.invalid" });
    const b = await draft({}, { phone: "98765-43210" });
    expect(a.contactId).toBe(b.contactId);
    expect(await db.quoteContact.count({ where: { name: "Asha Traders" } })).toBe(1);
  });
  it("leaves the saved customer alone unless asked", async () => {
    await asStaff("Sales Staff");
    const a = await draft({}, { name: "Keep Me", phone: "9123456780" });
    await draft({ contactId: a.contactId, saveCustomer: false }, { name: "Keep Me", phone: "9123456780", billCity: "Howrah" });
    expect((await db.quoteContact.findUniqueOrThrow({ where: { id: a.contactId! } })).billCity).toBe("Kolkata");
    await draft({ contactId: a.contactId, saveCustomer: true }, { name: "Keep Me", phone: "9123456780", billCity: "Howrah" });
    expect((await db.quoteContact.findUniqueOrThrow({ where: { id: a.contactId! } })).billCity).toBe("Howrah");
  });
  it("links website accounts, only for staff who may see those", async () => {
    const u = await db.user.create({ data: { name: "Web Buyer", email: "web@test.invalid", phone: "9000000001", kind: "customer", passwordHash: "x", addresses: { create: { fullName: "Web Buyer", phone: "9000000001", line1: "2 Lake Road", city: "Kolkata", state: "West Bengal", pincode: "700029", isDefault: true } } } });
    await asStaff("Sales Staff");
    expect(await A.findCustomersAction("Web Buyer")).toEqual([]);
    const sneaky = await draft({ websiteUserId: u.id }, { name: "Web Buyer", phone: "9000000001" });
    expect((await db.quoteContact.findUniqueOrThrow({ where: { id: sneaky.contactId! } })).userId).toBeNull();
    await db.salesQuotation.delete({ where: { id: sneaky.id } });
    await db.quoteContact.delete({ where: { id: sneaky.contactId! } });
    await asStaff("Sales Manager");
    const [hit] = await A.findCustomersAction("web buyer");
    expect(hit).toMatchObject({ websiteUserId: u.id, contactId: null, customer: { name: "Web Buyer", billCity: "Kolkata", billAddress: "2 Lake Road" } });
    const d = await draft({ websiteUserId: u.id, customer: hit.customer });
    expect((await db.quoteContact.findUniqueOrThrow({ where: { id: d.contactId! } })).userId).toBe(u.id);
    expect((await A.findCustomersAction("web buyer")).map((h) => h.websiteUserId)).toEqual([null]);
    expect(await db.user.count({ where: { kind: "customer" } })).toBe(1);
  });
  it("adds, refuses a double, changes and archives", async () => {
    await asStaff("Sales Staff");
    const c = { name: "Form Person", phone: "9222222222", billState: "West Bengal", shipSame: true };
    const added = await outcome(() => A.saveContactAction(null, form(c)));
    const id = Number(/customers\/(\d+)/.exec(added.to!)![1]);
    expect(await A.saveContactAction(null, form(c))).toMatchObject({ message: expect.stringContaining("already saved") });
    expect(await A.saveContactAction(null, form({ ...c, name: "" }))).toMatchObject({ fieldErrors: { name: expect.any(String) } });
    await outcome(() => A.saveContactAction(null, form({ ...c, id, billCity: "Durgapur" })));
    expect((await db.quoteContact.findUniqueOrThrow({ where: { id } })).billCity).toBe("Durgapur");
    await A.archiveContactAction(null, form({ id }));
    expect(await A.findCustomersAction("Form Person")).toEqual([]);
    await A.archiveContactAction(null, form({ id }));
    expect(await A.findCustomersAction("Form Person")).toHaveLength(1);
  });
});

describe("finalising, revising and answers", () => {
  it("needs prices and GST, then locks the quotation", async () => {
    await asStaff("Sales Staff");
    const d = await draft({ items: [item({ rate: "", gstRate: "" })] });
    expect(await finalise(d.id)).toMatchObject({ message: expect.stringMatching(/unit price for: 1\. Roller Carpet.*GST rate for: 1\. Roller Carpet/) });
    const r = await A.saveQuotationAction({ id: d.id, stamp: d.stamp, state: state() });
    expect(await finalise(d.id)).toMatchObject({ ok: true });
    expect(await A.saveQuotationAction({ id: d.id, stamp: (r as { stamp: number }).stamp, state: state({ reference: "changed" }) })).toMatchObject({ ok: false, message: expect.stringContaining("finalised") });
    expect(await finalise(d.id)).toMatchObject({ message: expect.stringContaining("already") });
    expect((await outcome(() => EditPage({ params: params(d.id), searchParams: none }))).to).toBe(`/admin/quotation/${d.id}`);
  });
  it("keeps the original when it is revised", async () => {
    await asStaff("Sales Staff");
    const a = await final({ reference: "original" });
    const before = await loadQuotation(a.id);
    const to = (await outcome(() => A.reviseAction(null, form({ id: a.id })))).to!;
    const rev = (await loadQuotation(Number(/quotation\/(\d+)/.exec(to)![1])))!;
    expect(rev).toMatchObject({ number: `${a.number}-R1`, status: "draft", revision: 1, previousId: a.id, totalPaise: before!.totalPaise });
    expect(await A.reviseAction(null, form({ id: a.id }))).toMatchObject({ message: expect.stringContaining("already exists") });
    expect((await loadQuotation(a.id))!.supersededAt).toBeNull();
    await A.saveQuotationAction({ id: rev.id, stamp: rev.updatedAt.getTime(), state: state({ items: [item({ rate: "50" })] }) });
    expect(await finalise(rev.id)).toMatchObject({ ok: true });
    const old = (await loadQuotation(a.id))!;
    expect(old.supersededAt).not.toBeNull();
    for (const k of ["number", "totalPaise", "reference", "company", "date", "validUntil", "status"] as const) expect(old[k]).toEqual((await db.salesQuotation.findUniqueOrThrow({ where: { id: a.id } }))[k]);
    expect(old.items.map((i) => i.ratePaise)).toEqual([5500]);
    expect(await A.outcomeAction(null, form({ id: a.id, to: "accepted" }))).toMatchObject({ message: expect.stringContaining("newer revision") });
    const again = (await outcome(() => A.reviseAction(null, form({ id: rev.id })))).to!;
    expect((await loadQuotation(Number(/quotation\/(\d+)/.exec(again)![1])))!.number).toBe(`${a.number}-R2`);
  });
  it("duplicates with a new number and today's date", async () => {
    await asStaff("Sales Staff");
    const a = await final();
    const to = (await outcome(() => A.duplicateAction(null, form({ id: a.id })))).to!;
    const copy = (await loadQuotation(Number(/quotation\/(\d+)/.exec(to)![1])))!;
    expect(copy).toMatchObject({ status: "draft", revision: 0, previousId: null, customerName: "Asha Traders", date: today(), company: "" });
    expect(copy.number).not.toContain(a.number);
    expect(copy.items).toHaveLength(1);
  });
  it("records what the customer said, and can take it back", async () => {
    await asStaff("Sales Staff");
    const d = await draft();
    expect(await A.outcomeAction(null, form({ id: d.id, to: "sent" }))).toMatchObject({ message: expect.stringContaining("Finalise") });
    await finalise(d.id);
    for (const [to, status] of [["sent", "sent"], ["accepted", "accepted"], ["sent", "sent"], ["rejected", "rejected"]] as const) {
      expect(await A.outcomeAction(null, form({ id: d.id, to, note: "PO 12" }))).toMatchObject({ ok: true });
      expect((await loadQuotation(d.id))!.status).toBe(status);
    }
    expect(await A.outcomeAction(null, form({ id: d.id, to: "paid" }))).toMatchObject({ message: expect.any(String) });
    expect((await db.salesQuotationEvent.findMany({ where: { quotationId: d.id }, orderBy: { id: "asc" } })).map((e) => e.action)).toEqual(["created", "finalised", "sent", "accepted", "reopened", "rejected"]);
  });
  it("asks for approval when the setting is on", async () => {
    await db.quotationSetting.update({ where: { id: 1 }, data: { requireApproval: true } });
    await asStaff("Sales Staff");
    const d = await draft();
    expect(await finalise(d.id)).toMatchObject({ message: expect.stringContaining("manager") });
    expect(await A.askApprovalAction(null, form({ id: d.id }))).toMatchObject({ ok: true });
    await asStaff("Sales Manager");
    expect(await A.approveAction(null, form({ id: d.id, decision: "return", note: "" }))).toMatchObject({ message: expect.stringContaining("what has to change") });
    expect(await A.approveAction(null, form({ id: d.id, decision: "approve" }))).toMatchObject({ ok: true });
    await asStaff("Sales Staff");
    // Changing it afterwards takes the approval away again.
    const q = (await loadQuotation(d.id))!;
    await A.saveQuotationAction({ id: d.id, stamp: q.updatedAt.getTime(), state: state({ items: [item({ rate: "1" })] }) });
    expect(await finalise(d.id)).toMatchObject({ message: expect.stringContaining("manager") });
    await A.askApprovalAction(null, form({ id: d.id }));
    await asStaff("Sales Manager");
    await A.approveAction(null, form({ id: d.id, decision: "approve" }));
    await asStaff("Sales Staff");
    expect(await finalise(d.id)).toMatchObject({ ok: true });
    await db.quotationSetting.update({ where: { id: 1 }, data: { requireApproval: false } });
  });
});

describe("the PDF", () => {
  it("is a real A4 PDF with everything on it", async () => {
    await asStaff("Sales Staff");
    const d = await final({ items: [item(), item({ key: "b", name: "Roller Blind", description: "", gstRate: "5", quantity: "2.5", rate: "1,200" })], charges: [{ key: "c", label: "Transportation charges", amount: "500", gstRate: "18" }], paymentTerms: "50% advance", otherTerms: "First rule\nSecond rule" }, { contactPerson: "Asha Sen", gstin: "19ABCDE1234F1Z5" });
    const p = await pdfOf(d.id);
    expect(p.pages).toHaveLength(1);
    expect(p.pages[0].size.width).toBeCloseTo(595.28, 1);
    expect(p.pages[0].size.height).toBeCloseTo(841.89, 1);
    for (const t of ["NEW MAHARAJA CARPETS", "7, Taltala Lane (G. Floor), Kolkata – 700014", "QUOTATION", "To,", "Asha Traders", "Attn: Asha Sen", "GSTIN: 19ABCDE1234F1Z5", "Subject:", "Dear Sir/Madam,", "Sl. No.", "Description of Material", "Quantity", "Rate (Rs.)", "Amount (Rs.)", "Roller Carpet", "Loop pile, maroon", "5,500.00", "3,000.00", "Subtotal", "8,500.00", "Terms & Conditions:", "50% advance", "Second rule", "Yours faithfully,", "For NEW MAHARAJA CARPETS", "Thanking you.", "Page 1 of 1", "Authorised Signatory"]) expect(p.text, t).toContain(t);
    expect(p.text).toContain("GST @ 18% (CGST 9% + SGST 9%): Rs. 990.00");
    expect(p.text).toContain("Add: CGST @ 2.5% on Rs. 3,000.00");
    // 8,500 + 500 + 1,080 (18% of 6,000) + 150 = 10,230
    expect(p.text).toContain("10,230.00");
    expect(p.text).toMatch(/Amount in words: .*Ten Thousand Two Hundred (and )?Thirty/i);
    expect(p.text).not.toContain("DRAFT");
    expect(p.text).not.toMatch(/\?/);
  });
  it("shows DRAFT until it is finalised", async () => {
    await asStaff("Sales Staff");
    expect((await pdfOf((await draft()).id)).text).toContain("DRAFT");
  });
  it.each([12, 13, 14, 15, 16, 17, 18, 40, 150])("continues on more pages without anything outside the margins (%s items)", async (n) => {
    await asStaff("Sales Staff");
    const d = await final({ items: Array.from({ length: n }, (_, i) => item({ key: `k${i}`, name: `Item number ${i + 1}`, description: i % 3 ? "Quality, colour and size as discussed with the customer at site. ".repeat(1 + (i % 4)) : "", gstRate: ["5", "12", "18", "28"][i % 4] })), otherTerms: "One\nTwo\nThree", showBank: true });
    const p = await pdfOf(d.id);
    expect(p.pages.length).toBeGreaterThanOrEqual(n > 13 ? 2 : 1);
    p.pages.forEach((pg, i) => {
      expect(pg.text).toContain(`Page ${i + 1} of ${p.pages.length}`);
      if (i > 0) expect(pg.text).toContain(d.number);
      if (/Item number/.test(pg.text)) expect(pg.text).toContain("Description of Material");
      for (const x of pg.pieces) {
        expect(x.x, x.text).toBeGreaterThanOrEqual(41);
        expect(x.x, x.text).toBeLessThan(554);
        // Only the footer may be below the writing area.
        if (!/^(Page \d|Quotation No\. .*\d$)/.test(x.text)) expect(x.y, x.text).toBeGreaterThan(40);
      }
    });
    for (let i = 1; i <= n; i++) expect(p.text.split("\n").filter((l) => l === `Item number ${i}`)).toHaveLength(1);
    const last = p.pages.at(-1)!;
    for (const t of ["Thanking you.", "Yours faithfully,", "Authorised Signatory"]) expect(last.text).toContain(t);
    const withTotal = p.pages.find((pg) => pg.text.includes("GRAND TOTAL"))!;
    expect(withTotal.text).toContain("Amount in words");
  });
  it("copes with very long words, huge amounts and foreign letters", async () => {
    await asStaff("Sales Staff");
    const d = await final({ items: [item({ name: "X".repeat(200), description: `${"longword".repeat(200)}\n\nবাংলা 😀`, quantity: "80000", rate: "99999" }), item({ description: "word ".repeat(390) })] }, { name: "Y".repeat(200), billAddress: "Z".repeat(480) });
    const p = await pdfOf(d.id);
    for (const pg of p.pages) for (const x of pg.pieces) expect(x.x).toBeGreaterThanOrEqual(41);
    expect(p.text).toContain("GRAND TOTAL");
  });
  it("handles prices that include GST, and IGST", async () => {
    await asStaff("Sales Staff");
    const d = await final({ priceMode: "inclusive", items: [item({ quantity: "1", rate: "1180" })] }, { billState: "Bihar", billCity: "Patna", billPincode: "800001" });
    const p = await pdfOf(d.id);
    expect(p.text).toContain("GRAND TOTAL (including GST)");
    expect(p.text).toContain("Includes GST @ 18% (IGST): Rs. 180.00");
    expect(p.text).toContain("1,180.00");
  });
  it("keeps the company details it was issued with", async () => {
    await asStaff("Administrator");
    const d = await final();
    await db.quotationSetting.update({ where: { id: 1 }, data: { companyName: "CHANGED LATER" } });
    expect((await pdfOf(d.id)).text).toContain("NEW MAHARAJA CARPETS");
    expect((await pdfOf((await draft()).id)).text).toContain("CHANGED LATER");
    await db.quotationSetting.update({ where: { id: 1 }, data: { companyName: "NEW MAHARAJA CARPETS" } });
  });
  it("previews without saving", async () => {
    await asStaff("Sales Staff");
    const before = await db.salesQuotation.count();
    const ok = await previewRoute(new Request("http://x", { method: "POST", body: JSON.stringify({ state: state() }) }));
    expect((await readPdf(new Uint8Array(await ok.arrayBuffer()))).text).toContain("Roller Carpet");
    const bad = await previewRoute(new Request("http://x", { method: "POST", body: JSON.stringify({ state: state({}, { name: "" }) }) }));
    expect([bad.status, (await bad.json()).errors]).toEqual([422, { "customer.name": expect.any(String) }]);
    expect(await db.salesQuotation.count()).toBe(before);
  });
});

describe("email", () => {
  const post = (id: number, over = {}) => A.emailQuotationAction(null, form({ id, to: "buyer@test.invalid", subject: "Quotation", message: "Hello", ...over }));
  it("only says sent when the mail server accepted it", async () => {
    await asStaff("Sales Staff");
    const d = await draft();
    expect(await post(d.id)).toMatchObject({ message: expect.stringContaining("Finalise") });
    await finalise(d.id);
    expect(await post(d.id)).toMatchObject({ message: expect.stringContaining("nothing was sent") });
    mail.ready = true;
    mail.accept = false;
    expect(await post(d.id)).toMatchObject({ message: expect.stringContaining("not sent") });
    expect((await loadQuotation(d.id))!.status).toBe("final");
    mail.accept = true;
    expect(await post(d.id, { to: "a@b.c, d@e.f" })).toMatchObject({ fieldErrors: { to: expect.any(String) } });
    expect(await post(d.id)).toMatchObject({ ok: true });
    expect((await loadQuotation(d.id))!.status).toBe("sent");
    expect(mail.sent).toHaveLength(1);
    expect(mail.sent[0].attachments![0].filename).toBe(`Quotation-${d.number.replace(/\W+/g, "-")}.pdf`);
    expect(mail.sent[0].attachments![0].content.subarray(0, 5).toString()).toBe("%PDF-");
    mail.ready = false;
  });
});

describe("product master", () => {
  const base = { groupId: 1, name: "Persian Rug", description: "Hand made", kind: "goods", unit: "piece", hsnSac: "", gstRate: "", price: "", isActive: true };
  it("adds, checks, changes, archives and deletes", async () => {
    await asStaff("Sales Manager");
    const picture = new File([new Uint8Array(await sharp({ create: { width: 1200, height: 900, channels: 3, background: "#844" } }).jpeg().toBuffer())], "rug.jpg", { type: "image/jpeg" });
    const to = (await outcome(() => A.saveMasterItemAction(null, form({ ...base, image: picture })))).to!;
    const id = Number(/products\/(\d+)/.exec(to)![1]);
    const made = await db.quoteCatalogItem.findUniqueOrThrow({ where: { id } });
    expect(made.imageFile).toMatch(/^[0-9a-f]{32}\.webp$/);
    const img = await fileRoute(new Request("http://x"), { params: Promise.resolve({ name: made.imageFile }) });
    expect([img.status, img.headers.get("content-type")]).toEqual([200, "image/webp"]);
    expect((await fileRoute(new Request("http://x"), { params: Promise.resolve({ name: "../../.env" }) })).status).toBe(404);
    expect(await A.saveMasterItemAction(null, form({ ...base, name: "persian rug" }))).toMatchObject({ fieldErrors: { name: expect.stringContaining("already has") } });
    expect(await A.saveMasterItemAction(null, form({ ...base, name: "B", groupId: "", gstRate: "200", hsnSac: "12", price: "x" }))).toMatchObject({ fieldErrors: { groupId: expect.any(String), gstRate: expect.any(String), hsnSac: expect.any(String), price: expect.any(String) } });
    expect(await A.saveMasterItemAction(null, form({ ...base, name: "C", image: new File(["<script>"], "x.jpg", { type: "image/jpeg" }) }))).toMatchObject({ fieldErrors: { image: expect.any(String) } });
    // A manager can't set the purchase cost, even by sending the field.
    await outcome(() => A.saveMasterItemAction(null, form({ ...base, id, price: "2,500", cost: "1000" })));
    expect(await db.quoteCatalogItem.findUniqueOrThrow({ where: { id } })).toMatchObject({ pricePaise: 250000, costPaise: null });
    await asStaff("Administrator");
    await outcome(() => A.saveMasterItemAction(null, form({ ...base, id, price: "2500", cost: "1000" })));
    expect((await db.quoteCatalogItem.findUniqueOrThrow({ where: { id } })).costPaise).toBe(100000);
    const item1 = (await pickList()).items.find((i) => i.id === id)!;
    expect(item1).toMatchObject({ rate: "2500", gstRate: null });
    expect(JSON.stringify(item1)).not.toContain("cost");
    await A.removeMasterItemAction(null, form({ id, do: "archive" }));
    expect((await pickList()).items.some((i) => i.id === id)).toBe(false);
    expect((await outcome(() => A.removeMasterItemAction(null, form({ id, do: "delete" })))).to).toContain("deleted=");
  });
  it("hides purchase costs from people without the permission", async () => {
    await db.quoteCatalogItem.update({ where: { id: 1 }, data: { costPaise: 1234500 } });
    await asStaff("Sales Manager");
    for (const page of [await Products({ searchParams: none }), await ProductPage({ params: params(1), searchParams: none }), await NewPage({ searchParams: none })]) expect(await renderPage(page)).not.toMatch(/12,345|12345|1234500/);
    await asStaff("Administrator");
    expect(await renderPage(await Products({ searchParams: none }))).toContain("12,345");
    await db.quoteCatalogItem.update({ where: { id: 1 }, data: { costPaise: null } });
  });
  it("uses the category's GST rate when the item has none", async () => {
    await asStaff("Sales Manager");
    const g = await db.quoteGroup.findFirstOrThrow({ where: { name: "Wallpaper" } });
    expect(await A.saveGroupAction(null, form({ id: g.id, name: g.name, gstRate: "18", sortOrder: g.sortOrder, isActive: true }))).toMatchObject({ ok: true });
    expect((await pickList()).items.filter((i) => i.topName === "Wallpaper").every((i) => i.gstRate === 18)).toBe(true);
    expect(await A.saveGroupAction(null, form({ name: "Vinyl", parentId: g.id, gstRate: "5", sortOrder: 1 }))).toMatchObject({ ok: true });
    const sub = await db.quoteGroup.findFirstOrThrow({ where: { name: "Vinyl" } });
    expect(await A.saveGroupAction(null, form({ name: "Deeper", parentId: sub.id }))).toMatchObject({ fieldErrors: { parentId: expect.any(String) } });
    expect(await A.deleteGroupAction(null, form({ id: g.id }))).toMatchObject({ message: expect.stringContaining("still has") });
    expect(await A.deleteGroupAction(null, form({ id: sub.id }))).toMatchObject({ ok: true });
  });
  it("keeps a custom item for next time", async () => {
    await asStaff("Sales Staff");
    const input = { groupId: 1, name: "Stair Carpet", description: "With brass rods", unit: "step", kind: "goods", gstRate: "", hsnSac: "" };
    const r = await A.keepCustomItemAction(input);
    expect(r).toMatchObject({ ok: true });
    expect(await A.keepCustomItemAction({ ...input, name: "STAIR CARPET" })).toMatchObject({ ok: false, message: expect.stringContaining("already") });
    const d = await draft({ items: [item({ catalogItemId: r.id!, name: "Stair Carpet", groupName: "" })] });
    expect((await loadQuotation(d.id))!.items[0].groupName).toBe("Carpets");
    await db.quoteCatalogItem.delete({ where: { id: r.id } });
    expect((await loadQuotation(d.id))!.items[0].name).toBe("Stair Carpet");
  });
});

describe("import and export", () => {
  const file = (rows: (string | number | null)[][]) => new File([toXlsx(rows, { sheet: "x" }) as BlobPart], "p.xlsx");
  const run = (f: File, go = false) => A.importMasterAction(null, form({ file: f, do: go ? "import" : "check" }));
  it("exports, and importing the same file changes nothing", async () => {
    const { exportRows } = await import("@/lib/quotation/master");
    await asStaff("Sales Manager");
    const rows = await exportRows(false);
    expect(rows[0]).not.toContain("Purchase cost (Rs.)");
    expect(await run(file(rows as never))).toMatchObject({ ok: true, check: { created: 0, changed: 0, same: rows.length - 1 } });
    const { toCsv } = await import("@/lib/report-periods");
    expect(fromCsv(toCsv(rows)).filter((r) => r.length > 1)).toHaveLength(rows.length);
    expect(readSheetFile(toXlsx(rows, { sheet: "a" }))).toHaveLength(rows.length);
  });
  it("checks first, saves only on the second press", async () => {
    await asStaff("Sales Manager");
    const n = await db.quoteCatalogItem.count();
    const f = file([["Category", "Subcategory", "Name", "GST %", "Price (Rs.)", "Type"], ["Carpets", "", "Roller Carpet", 5, 60.5, "Goods"], ["Rugs", "Wool", "Kashmir Rug", 5, "", "Goods"]]);
    expect(await run(f)).toMatchObject({ ok: true, check: { created: 1, changed: 1, newCategories: ["Rugs", "Rugs › Wool"] } });
    expect(await db.quoteCatalogItem.count()).toBe(n);
    expect(await run(f, true)).toMatchObject({ ok: true, done: true });
    expect(await db.quoteCatalogItem.findFirst({ where: { name: "Roller Carpet" } })).toMatchObject({ gstRate: 5, pricePaise: 6050, unit: "sq ft" });
    expect(await db.quoteCatalogItem.findFirst({ where: { name: "Kashmir Rug" }, include: { group: { include: { parent: true } } } })).toMatchObject({ group: { name: "Wool", parent: { name: "Rugs" } } });
  });
  it("names the rows that are wrong and saves none of them", async () => {
    await asStaff("Sales Manager");
    const n = await db.quoteCatalogItem.count();
    const f = file([["ID", "Category", "Name", "GST %", "Price (Rs.)"], ["", "Carpets", "Good One", 5, 1], ["", "", "No Category", 5, 1], ["", "Carpets", "Bad GST", "abc", 1], [99999, "Carpets", "Unknown", 5, 1], ["", "Carpets", "Good One", 5, 1]]);
    const r = await run(f, true);
    expect(r!.ok).toBeUndefined();
    expect(r!.check!.errors.map((e) => e.slice(0, 6))).toEqual(["Row 3:", "Row 4:", "Row 5:", "Row 6:"]);
    expect(await db.quoteCatalogItem.count()).toBe(n);
    expect(await run(file([["Category", "Name", "Purchase cost (Rs.)"], ["Carpets", "Z", 5]]))).toMatchObject({ check: { errors: [expect.stringContaining("purchase costs")] } });
    expect(await run(new File(["hello"], "x.csv"))).toMatchObject({ check: { errors: [expect.stringContaining("column names")] } });
  });
});

describe("templates and settings", () => {
  it("saves a template and starts a quotation from it", async () => {
    await asStaff("Sales Manager");
    const r = await A.saveTemplateAction({ id: null, name: "My template", state: state({ otherTerms: "Special rule" }) });
    expect(r.ok).toBe(true);
    expect((await db.salesQuotationTemplate.findUniqueOrThrow({ where: { id: r.id } })).data).not.toContain("Asha");
    const html = await renderPage(await NewPage({ searchParams: Promise.resolve({ template: String(r.id) }) }));
    expect(html).toContain("Special rule");
    expect(html).toContain("Roller Carpet");
    const f = await final();
    expect(await A.templateFromAction(null, form({ id: f.id, name: "From quotation" }))).toMatchObject({ ok: true });
    expect((await outcome(() => A.deleteTemplateAction(null, form({ id: r.id! })))).to).toContain("deleted=");
  });
  it("checks and saves the company settings, with logo and signature", async () => {
    await asStaff("Administrator");
    const s = { companyName: "NEW MAHARAJA CARPETS", address: "7, Taltala Lane (G. Floor), Kolkata – 700014", state: "West Bengal", phone: "9830441961", email: "maharajacarpets1986@gmail.com", gstin: "", logoMode: "own", validityDays: "20", numberFormat: "TST/{FY}/{000}", pdfColour: "maroon", roundOff: true, showItemGst: true, subjects: "One\nTwo" };
    const bad = await A.saveQuotationSettingsAction(null, form({ ...s, gstin: "07ABCDE1234F1Z5", bankIfsc: "X", validityDays: "0", numberFormat: "{FY}", email: "x" }));
    expect(Object.keys(bad!.fieldErrors!).sort()).toEqual(["bankIfsc", "email", "gstin", "logoFile", "numberFormat", "validityDays"]);
    const png = async (c: string) => new File([new Uint8Array(await sharp({ create: { width: 300, height: 100, channels: 4, background: c } }).png().toBuffer())], "a.png");
    expect(await A.saveQuotationSettingsAction(null, form({ ...s, logoFile: await png("#800"), signatureFile: await png("#008"), gstin: "19ABCDE1234F1Z5", signatoryName: "Test Owner" }))).toMatchObject({ ok: true });
    const d = await final();
    expect(d.number).toMatch(/^TST\/\d{4}-\d\d\/001$/);
    const p = await pdfOf(d.id);
    expect(p.text).toContain("Test Owner");
    expect(p.text).toContain("GSTIN: 19ABCDE1234F1Z5");
    expect(readdirSync(path.join(tmp, "storage", "quotation")).filter((f) => f.endsWith(".png"))).toHaveLength(2);
    expect(existsSync(path.join(tmp, "public", "uploads"))).toBe(false);
    const log = await db.activityLog.findMany({ where: { summary: { contains: "company quotation settings" } } });
    expect(JSON.stringify(log)).not.toContain("ABCDE1234F");
  });
});

describe("pages", () => {
  it("all open, with the right figures", async () => {
    await asStaff("Administrator");
    const s = await summary();
    const html = await renderPage(await Dashboard({ searchParams: none }));
    expect(html).toContain(`of ${s.customersAsked} customers`);
    expect(s.total.count).toBe(s.pending.count + s.by.accepted.count + s.by.rejected.count + s.by.expired.count);
    const some = await db.salesQuotation.findFirstOrThrow({ where: { supersededAt: { not: null } } });
    const view = await renderPage(await ViewPage({ params: params(some.id), searchParams: none }));
    expect(view).toContain("Replaced by");
    const dr = await db.salesQuotation.findFirstOrThrow({ where: { status: "draft" } });
    expect(await renderPage(await EditPage({ params: params(dr.id), searchParams: none }))).toContain(dr.number);
    expect(await renderPage(await History({ searchParams: Promise.resolve({ q: some.number, status: "revised" }) }))).toContain(some.number);
    expect(await renderPage(await History({ searchParams: Promise.resolve({ q: "nothing like this" }) }))).toContain("No quotation matches");
    expect(await renderPage(await CustomerPage({ params: params(some.contactId!), searchParams: none }))).toContain(some.number);
    for (const p of [Customers({ searchParams: none }), Products({ searchParams: none }), Categories(), Templates({ searchParams: none }), Settings(), Reports({ searchParams: none })]) expect((await renderPage(await p)).length).toBeGreaterThan(500);
  });
  it("counts expired ones by date", async () => {
    await asStaff("Sales Staff");
    const d = await final();
    const before = await summary();
    await db.salesQuotation.update({ where: { id: d.id }, data: { validUntil: addDays(today(), -1) } });
    const after = await summary();
    expect(after.by.expired.count).toBe(before.by.expired.count + 1);
    expect(after.pending.count).toBe(before.pending.count - 1);
  });
  it("drops the escape characters of unfriendly names", async () => {
    await asStaff("Sales Staff");
    const d = await draft({}, { name: "<img src=x onerror=alert(1)>" });
    expect(await renderPage(await ViewPage({ params: params(d.id), searchParams: none }))).not.toContain("<img src=x");
  });
});
