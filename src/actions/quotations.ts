"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { logActivity } from "@/lib/activity";
import { can, requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { isGstin, isIndianState, stateCode } from "@/lib/india";
import { mailConfigured, sendMail } from "@/lib/mail";
import { rupeesToPaise } from "@/lib/money";
import { MAX_UPLOAD_BYTES, MAX_UPLOAD_MB } from "@/lib/upload-limits";
import { UploadError } from "@/lib/uploads";
import { customerSchema, editorSchema, isEmail, isPhone, readCustomer, readGst, readMoney, templateSchema, toTemplate, type CustomerState } from "@/lib/quotation/editor";
import { saveQuotationImage } from "@/lib/quotation/files";
import { BASE, PDF_COLOURS, fileNameOf, formatProblem, statusOf } from "@/lib/quotation/labels";
import { applyImport, checkImport, type ImportCheck } from "@/lib/quotation/master";
import { buildSalesQuotationPdf } from "@/lib/quotation/pdf";
import { SheetError, readSheetFile } from "@/lib/quotation/sheet";
import {
  QuotationError, addEvent, askApproval, companyOf, customerFromAccount, customerOf, decideApproval, duplicate, editorFrom, finalise, getQuotationSettings, loadQuotation, removeDraft, revise, saveDraft, setOutcome, today,
} from "@/lib/quotation/server";

/** Every button of Quotation Management. Each action checks the staff member's permission again. */

export type QState = { ok?: boolean; message: string; fieldErrors?: Record<string, string> } | null;
const BAD = "Please correct the highlighted fields.";
const refresh = () => revalidatePath(BASE, "layout");
const num = (fd: FormData, k = "id") => Number(fd.get(k)) || 0;
const str = (fd: FormData, k: string, max = 500) => String(fd.get(k) ?? "").replace(/\r\n?/g, "\n").trim().slice(0, max);

/** Runs a change and turns a known problem into a message. */
async function attempt<T>(fn: () => Promise<T>): Promise<{ value: T } | { problem: string }> {
  try {
    return { value: await fn() };
  } catch (e) {
    if (e instanceof QuotationError || e instanceof UploadError || e instanceof SheetError) return { problem: e.message };
    throw e;
  }
}

/* ---------------- The quotation form ---------------- */

export type SaveReply = { ok: true; id: number; number: string; stamp: number; contactId: number | null } | { ok: false; message: string; errors?: Record<string, string> };

export async function saveQuotationAction(input: { id: number | null; stamp: number | null; state: unknown }): Promise<SaveReply> {
  const staff = await requireStaff("quotations.edit");
  const p = editorSchema.safeParse(input?.state);
  if (!p.success) return { ok: false, message: BAD, errors: Object.fromEntries(p.error.issues.map((i) => [i.path.join("."), i.message])) };
  const id = Number.isInteger(input.id) ? input.id : null;
  const r = await attempt(() => saveDraft(p.data, staff, { id, stamp: typeof input.stamp === "number" ? input.stamp : null, seeAccounts: can(staff, "customers.view") }));
  if ("problem" in r) return { ok: false, message: r.problem };
  if ("errors" in r.value) return { ok: false, message: BAD, errors: r.value.errors };
  await logActivity(staff.id, id ? "update" : "create", "Quotation", r.value.id, `${id ? "Saved" : "Created"} draft quotation ${r.value.number}`);
  refresh();
  return { ok: true, ...r.value };
}

export type CustomerHit = { key: string; label: string; detail: string; contactId: number | null; websiteUserId: number | null; customer: CustomerState };

/** Saved customers, and website accounts for staff who may see those. */
export async function findCustomersAction(q: string): Promise<CustomerHit[]> {
  const staff = await requireStaff("quotations.edit");
  const words = String(q).trim().split(/\s+/).filter(Boolean).slice(0, 5);
  const saved = await db.quoteContact.findMany({
    where: { isActive: true, AND: words.map((w) => ({ OR: ["name", "contactPerson", "phone", "email", "gstin", "billCity"].map((k) => ({ [k]: { contains: w, mode: "insensitive" as const } })) })) },
    orderBy: words.length ? { name: "asc" } : { updatedAt: "desc" },
    take: 12,
  });
  const hits: CustomerHit[] = saved.map((c) => ({ key: `c${c.id}`, label: c.name, detail: [c.contactPerson, c.phone, c.billCity].filter(Boolean).join(" · "), contactId: c.id, websiteUserId: null, customer: customerOf(c) }));
  if (words.length && can(staff, "customers.view")) {
    const users = await db.user.findMany({ where: { kind: "customer", isActive: true, quoteContact: null, AND: words.map((w) => ({ OR: [{ name: { contains: w, mode: "insensitive" as const } }, { email: { contains: w, mode: "insensitive" as const } }, { phone: { contains: w, mode: "insensitive" as const } }] })) }, select: { id: true }, take: 8 });
    for (const u of users) {
      const a = await customerFromAccount(u.id);
      if (a) hits.push({ key: `u${u.id}`, label: a.customer.name, detail: `Website account · ${a.customer.email}`, contactId: null, websiteUserId: u.id, customer: a.customer });
    }
  }
  return hits;
}

/** "Save to the product master" on a custom item. Open to everyone who prepares quotations. */
export async function keepCustomItemAction(input: { groupId: number; name: string; description: string; unit: string; kind: string; gstRate: string; hsnSac: string }): Promise<{ ok: boolean; message: string; id?: number }> {
  const staff = await requireStaff("quotations.edit");
  const p = z.object({ groupId: z.number().int(), name: z.string().trim().min(1).max(200), description: z.string().trim().max(2000), unit: z.string().trim().max(30), kind: z.enum(["goods", "service"]), gstRate: z.string(), hsnSac: z.string().trim().max(12) }).safeParse(input);
  if (!p.success) return { ok: false, message: "Enter a name, then try again." };
  const d = p.data;
  const gstRate = readGst(d.gstRate);
  if (gstRate === undefined) return { ok: false, message: "Enter a GST rate from 0 to 100." };
  const group = await db.quoteGroup.findUnique({ where: { id: d.groupId } });
  if (!group) return { ok: false, message: "Choose a category to save it in." };
  const same = (await db.quoteCatalogItem.findMany({ where: { groupId: group.id }, select: { id: true, name: true, isActive: true } })).find((x) => x.name.toLowerCase() === d.name.toLowerCase());
  if (same?.isActive) return { ok: false, message: `“${same.name}” is already in ${group.name}. Choose it from the list instead.` };
  if (same) return { ok: false, message: `“${same.name}” is in ${group.name}, but archived. It can be made active again in Product & Services Master.` };
  const last = await db.quoteCatalogItem.aggregate({ _max: { sortOrder: true } });
  const made = await db.quoteCatalogItem.create({ data: { groupId: group.id, name: d.name, description: d.description, unit: d.unit || "piece", kind: d.kind, gstRate, hsnSac: d.hsnSac, sortOrder: (last._max.sortOrder ?? 0) + 1 } });
  await logActivity(staff.id, "create", "Quotation product", made.id, `Added ${made.name} to the product master from a quotation`);
  refresh();
  return { ok: true, message: `Saved in ${group.name}.`, id: made.id };
}

/* ---------------- One quotation ---------------- */

async function change(fd: FormData, permission: "quotations.edit" | "quotations.approve", summary: (number: string) => string, fn: (id: number, staff: Awaited<ReturnType<typeof requireStaff>>) => Promise<string>, done: string): Promise<QState> {
  const staff = await requireStaff(permission);
  const id = num(fd);
  const r = await attempt(() => fn(id, staff));
  refresh();
  if ("problem" in r) return { message: r.problem };
  await logActivity(staff.id, "update", "Quotation", id, summary(r.value));
  return { ok: true, message: done };
}

export const finaliseAction = async (_p: QState, fd: FormData) =>
  change(fd, "quotations.edit", (n) => `Finalised quotation ${n}`, (id, staff) => finalise(id, staff, can(staff, "quotations.approve")), "Quotation finalised. It can now be downloaded, printed and sent.");
export const askApprovalAction = async (_p: QState, fd: FormData) =>
  change(fd, "quotations.edit", (n) => `Asked for approval of quotation ${n}`, askApproval, "Sent to the manager for approval.");
export const approveAction = async (_p: QState, fd: FormData) => {
  const yes = fd.get("decision") === "approve";
  return change(fd, "quotations.approve", (n) => `${yes ? "Approved" : "Sent back"} quotation ${n}`, (id, staff) => decideApproval(id, staff, yes, str(fd, "note")), yes ? "Approved. It can now be finalised." : "Sent back with your note.");
};
export const outcomeAction = async (_p: QState, fd: FormData) => {
  const to = String(fd.get("to"));
  if (to !== "sent" && to !== "accepted" && to !== "rejected") return { message: "Choose what happened." };
  const words = { sent: "Marked as sent.", accepted: "Recorded as accepted.", rejected: "Recorded as rejected." } as const;
  return change(fd, "quotations.edit", (n) => `Quotation ${n}: ${to}`, (id, staff) => setOutcome(id, staff, to, str(fd, "note")), words[to]);
};

async function copyTo(fd: FormData, what: "duplicate" | "revise"): Promise<QState> {
  const staff = await requireStaff("quotations.edit");
  const r = await attempt(() => (what === "duplicate" ? duplicate : revise)(num(fd), staff));
  if ("problem" in r) return { message: r.problem };
  const q = await db.salesQuotation.findUniqueOrThrow({ where: { id: r.value }, select: { number: true } });
  await logActivity(staff.id, "create", "Quotation", r.value, `${what === "duplicate" ? "Duplicated a quotation as" : "Started revision"} ${q.number}`);
  refresh();
  redirect(`${BASE}/${r.value}/edit?new=${what}`);
}
export const duplicateAction = async (_p: QState, fd: FormData) => copyTo(fd, "duplicate");
export const reviseAction = async (_p: QState, fd: FormData) => copyTo(fd, "revise");

export async function deleteDraftAction(_p: QState, fd: FormData): Promise<QState> {
  const staff = await requireStaff("quotations.edit");
  const r = await attempt(() => removeDraft(num(fd)));
  if ("problem" in r) return { message: r.problem };
  await logActivity(staff.id, "delete", "Quotation", num(fd), `Deleted draft quotation ${r.value}`);
  refresh();
  redirect(`${BASE}/history?deleted=${encodeURIComponent(r.value)}`);
}

/** Sends the PDF through the website's mail server. Only says "sent" when that server accepted the message. */
export async function emailQuotationAction(_p: QState, fd: FormData): Promise<QState> {
  const staff = await requireStaff("quotations.edit");
  const [to, subject, message] = [str(fd, "to", 200), str(fd, "subject", 200).replace(/\s+/g, " "), str(fd, "message", 5000)];
  const fieldErrors: Record<string, string> = {};
  if (!isEmail(to)) fieldErrors.to = "Enter one complete email address";
  if (!subject) fieldErrors.subject = "Enter a subject";
  if (!message) fieldErrors.message = "Write a short message";
  if (Object.keys(fieldErrors).length) return { message: BAD, fieldErrors };
  const q = await loadQuotation(num(fd));
  if (!q) return { message: "This quotation no longer exists." };
  if (q.status === "draft") return { message: "Finalise the quotation before sending it." };
  if (q.supersededAt) return { message: "A newer revision replaced this quotation. Send that one instead." };
  if (!mailConfigured()) return { message: "The website's email is not set up yet, so nothing was sent. Use “Open in my email app” and attach the downloaded PDF." };
  const pdf = await buildSalesQuotationPdf(q, await companyOf(q));
  const r = await sendMail(to, subject, message, [{ filename: fileNameOf(q.number), content: Buffer.from(pdf), contentType: "application/pdf" }]);
  if (!r.sent) return { message: "The email was not sent: the mail server did not accept it. Check the address, or try again later." };
  await db.$transaction(async (tx) => {
    const now = await tx.salesQuotation.findUniqueOrThrow({ where: { id: q.id } });
    await tx.salesQuotation.update({ where: { id: q.id }, data: { sentAt: now.sentAt ?? new Date(), ...(now.status === "final" ? { status: "sent" } : {}) } });
    await addEvent(tx, q.id, staff, "emailed", `To ${to}`);
  });
  await logActivity(staff.id, "email", "Quotation", q.id, `Emailed quotation ${q.number}`);
  refresh();
  return { ok: true, message: `Email sent to ${to} with the PDF attached.` };
}

/* ---------------- Customers ---------------- */

export async function saveContactAction(_p: QState, fd: FormData): Promise<QState> {
  const staff = await requireStaff("quotations.edit");
  const id = num(fd);
  const p = customerSchema.safeParse({ ...Object.fromEntries([...fd].filter(([, v]) => typeof v === "string")), shipSame: fd.get("shipSame") === "on" });
  if (!p.success) return { message: BAD, fieldErrors: Object.fromEntries(p.error.issues.map((i) => [String(i.path[0]), i.message])) };
  const errors: Record<string, string> = {};
  const c = readCustomer(p.data, errors);
  if (Object.keys(errors).length) return { message: BAD, fieldErrors: errors };
  const data = { ...c, note: str(fd, "note", 2000) };
  if (id && !(await db.quoteContact.findUnique({ where: { id } }))) return { message: "This customer no longer exists." };
  if (!id && (c.phone || c.email)) {
    const same = await db.quoteContact.findFirst({ where: { name: c.name, OR: [...(c.phone ? [{ phone: c.phone }] : []), ...(c.email ? [{ email: c.email }] : [])] } });
    if (same) return { message: `${same.name} is already saved with this ${same.phone === c.phone ? "phone number" : "email"}. Open that customer instead.` };
  }
  const saved = id ? await db.quoteContact.update({ where: { id }, data }) : await db.quoteContact.create({ data });
  await logActivity(staff.id, id ? "update" : "create", "Quotation customer", saved.id, `${id ? "Updated" : "Added"} customer ${saved.name}`);
  refresh();
  redirect(`${BASE}/customers/${saved.id}?saved=${Date.now()}`);
}

/** Customers are archived, never deleted: their quotations are a business record. */
export async function archiveContactAction(_p: QState, fd: FormData): Promise<QState> {
  const staff = await requireStaff("quotations.edit");
  const c = await db.quoteContact.findUnique({ where: { id: num(fd) } });
  if (!c) return { message: "This customer no longer exists." };
  await db.quoteContact.update({ where: { id: c.id }, data: { isActive: !c.isActive } });
  await logActivity(staff.id, "update", "Quotation customer", c.id, `${c.isActive ? "Archived" : "Restored"} customer ${c.name}`);
  refresh();
  return { ok: true, message: c.isActive ? "Archived. The customer no longer comes up when preparing a quotation." : "Active again." };
}

/* ---------------- Product and service master ---------------- */

const rupees = (v: string, errors: Record<string, string>, k: string) => {
  if (!v) return null;
  const p = rupeesToPaise(v);
  if (p == null) errors[k] = "Enter an amount in rupees, or leave it empty";
  return p;
};

export async function saveMasterItemAction(_p: QState, fd: FormData): Promise<QState> {
  const staff = await requireStaff("quotations.master");
  const id = num(fd);
  const fieldErrors: Record<string, string> = {};
  const old = id ? await db.quoteCatalogItem.findUnique({ where: { id } }) : null;
  if (id && !old) return { message: "This product no longer exists." };
  const name = str(fd, "name", 200);
  if (!name) fieldErrors.name = "Enter a name";
  const group = await db.quoteGroup.findUnique({ where: { id: num(fd, "groupId") } });
  if (!group) fieldErrors.groupId = "Choose a category";
  const gstRate = readGst(str(fd, "gstRate", 10));
  if (gstRate === undefined) fieldErrors.gstRate = "Enter a rate from 0 to 100, or leave it empty";
  const hsnSac = str(fd, "hsnSac", 12).replace(/\s/g, "");
  if (hsnSac && !/^\d{4,8}$/.test(hsnSac)) fieldErrors.hsnSac = "An HSN or SAC code has 4 to 8 digits";
  const pricePaise = rupees(str(fd, "price", 20), fieldErrors, "price");
  const cost = can(staff, "quotations.cost") && fd.has("cost") ? { costPaise: rupees(str(fd, "cost", 20), fieldErrors, "cost") } : {};
  if (group && name && !fieldErrors.name) {
    const twin = (await db.quoteCatalogItem.findMany({ where: { groupId: group.id, id: { not: id } }, select: { name: true } })).find((x) => x.name.toLowerCase() === name.toLowerCase());
    if (twin) fieldErrors.name = `${group.name} already has “${twin.name}”`;
  }
  if (Object.keys(fieldErrors).length) return { message: BAD, fieldErrors };
  let imageFile = fd.get("removeImage") === "on" ? "" : (old?.imageFile ?? "");
  const file = fd.get("image");
  if (file instanceof File && file.size > 0) {
    const r = await attempt(() => saveQuotationImage(file, "photo"));
    if ("problem" in r) return { message: BAD, fieldErrors: { image: r.problem } };
    imageFile = r.value;
  }
  const data = { name, groupId: group!.id, description: str(fd, "description", 2000), kind: fd.get("kind") === "service" ? "service" : "goods", unit: str(fd, "unit", 30) || "piece", hsnSac, gstRate, pricePaise, ...cost, imageFile, isActive: fd.get("isActive") === "on" };
  const saved = id
    ? await db.quoteCatalogItem.update({ where: { id }, data })
    : await db.quoteCatalogItem.create({ data: { ...data, sortOrder: ((await db.quoteCatalogItem.aggregate({ _max: { sortOrder: true } }))._max.sortOrder ?? 0) + 1 } });
  await logActivity(staff.id, id ? "update" : "create", "Quotation product", saved.id, `${id ? "Updated" : "Added"} ${saved.name}${saved.isActive ? "" : " (archived)"}`);
  refresh();
  redirect(`${BASE}/products/${saved.id}?saved=${Date.now()}`);
}

export async function removeMasterItemAction(_p: QState, fd: FormData): Promise<QState> {
  const staff = await requireStaff("quotations.master");
  const it = await db.quoteCatalogItem.findUnique({ where: { id: num(fd) } });
  if (!it) return { message: "Already deleted." };
  if (fd.get("do") === "delete") {
    // Quotations keep their own copy of the text, so deleting here never changes them.
    await db.quoteCatalogItem.delete({ where: { id: it.id } });
    await logActivity(staff.id, "delete", "Quotation product", it.id, `Deleted ${it.name} from the product master`);
    refresh();
    redirect(`${BASE}/products?deleted=${encodeURIComponent(it.name)}`);
  }
  await db.quoteCatalogItem.update({ where: { id: it.id }, data: { isActive: !it.isActive } });
  await logActivity(staff.id, "update", "Quotation product", it.id, `${it.isActive ? "Archived" : "Restored"} ${it.name}`);
  refresh();
  return { ok: true, message: it.isActive ? "Archived. It no longer shows in the dropdowns." : "Active again." };
}

export async function saveGroupAction(_p: QState, fd: FormData): Promise<QState> {
  const staff = await requireStaff("quotations.master");
  const id = num(fd);
  const old = id ? await db.quoteGroup.findUnique({ where: { id }, include: { children: { select: { id: true } } } }) : null;
  if (id && !old) return { message: "This category no longer exists." };
  const name = str(fd, "name", 100);
  const parentId = num(fd, "parentId") || null;
  const gstRate = readGst(str(fd, "gstRate", 10));
  const sortOrder = Number(str(fd, "sortOrder", 8) || 0);
  const fieldErrors: Record<string, string> = {};
  if (!name) fieldErrors.name = "Enter a name";
  if (gstRate === undefined) fieldErrors.gstRate = "Enter a rate from 0 to 100, or leave it empty";
  if (!Number.isInteger(sortOrder)) fieldErrors.sortOrder = "Enter a whole number";
  if (parentId) {
    const parent = await db.quoteGroup.findUnique({ where: { id: parentId } });
    if (!parent || parent.parentId || parentId === id) fieldErrors.parentId = "Choose a main category";
    else if (old?.children.length) fieldErrors.parentId = "This category has subcategories, so it has to stay a main category";
  }
  const twin = (await db.quoteGroup.findMany({ where: { parentId, id: { not: id } }, select: { name: true } })).find((g) => g.name.toLowerCase() === name.toLowerCase());
  if (name && twin) fieldErrors.name = `“${twin.name}” already exists`;
  if (Object.keys(fieldErrors).length) return { message: BAD, fieldErrors };
  const data = { name, parentId, gstRate, sortOrder, isActive: id ? fd.get("isActive") === "on" : true };
  const g = id ? await db.quoteGroup.update({ where: { id }, data }) : await db.quoteGroup.create({ data });
  await logActivity(staff.id, id ? "update" : "create", "Quotation category", g.id, `${id ? "Updated" : "Added"} category ${g.name}`);
  refresh();
  return { ok: true, message: id ? "Category saved." : `Category “${g.name}” added.` };
}

export async function deleteGroupAction(_p: QState, fd: FormData): Promise<QState> {
  const staff = await requireStaff("quotations.master");
  const g = await db.quoteGroup.findUnique({ where: { id: num(fd) }, include: { _count: { select: { items: true, children: true } } } });
  if (!g) return { message: "Already deleted." };
  if (g._count.items || g._count.children) return { message: `“${g.name}” still has ${g._count.items ? `${g._count.items} products` : "subcategories"}. Move or delete those first, or untick “Active” to hide it.` };
  await db.quoteGroup.delete({ where: { id: g.id } });
  await logActivity(staff.id, "delete", "Quotation category", g.id, `Deleted category ${g.name}`);
  refresh();
  return { ok: true, message: `Category “${g.name}” deleted.` };
}

export type ImportState = { message: string; ok?: boolean; done?: boolean; check?: Omit<ImportCheck, "changes"> } | null;

/** First press checks the file and shows what would happen; "Import" then saves it. */
export async function importMasterAction(_p: ImportState, fd: FormData): Promise<ImportState> {
  const staff = await requireStaff("quotations.master");
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) return { message: "Choose an Excel (.xlsx) or CSV file first." };
  if (file.size > MAX_UPLOAD_BYTES) return { message: `The file is larger than ${MAX_UPLOAD_MB} MB.` };
  const r = await attempt(async () => checkImport(readSheetFile(new Uint8Array(await file.arrayBuffer())), can(staff, "quotations.cost")));
  if ("problem" in r) return { message: r.problem };
  const { changes, ...check } = r.value;
  if (check.errors.length) return { message: "Nothing was imported. Correct these rows in the file and choose it again.", check };
  if (fd.get("do") !== "import") return { ok: true, message: changes.length ? "The file is fine. Nothing is saved yet." : "The file is fine, but nothing in it is different from the list.", check };
  await applyImport(changes);
  await logActivity(staff.id, "import", "Quotation product", "", `Imported products: ${check.created} new, ${check.changed} changed`);
  refresh();
  return { ok: true, done: true, message: `Imported: ${check.created} new, ${check.changed} changed, ${check.same} unchanged.` };
}

/* ---------------- Templates ---------------- */

export async function saveTemplateAction(input: { id: number | null; name: string; state: unknown }): Promise<{ ok: boolean; message: string; id?: number; errors?: Record<string, string> }> {
  const staff = await requireStaff("quotations.master");
  const name = String(input?.name ?? "").trim().slice(0, 120);
  const p = templateSchema.safeParse(input?.state);
  if (!name) return { ok: false, message: BAD, errors: { templateName: "Enter a name for the template" } };
  if (!p.success) return { ok: false, message: BAD, errors: Object.fromEntries(p.error.issues.map((i) => [i.path.join("."), i.message])) };
  const { errors } = readMoney(p.data);
  if (Object.keys(errors).length) return { ok: false, message: BAD, errors };
  const id = Number.isInteger(input.id) ? input.id : null;
  if (id && !(await db.salesQuotationTemplate.findUnique({ where: { id } }))) return { ok: false, message: "This template no longer exists." };
  const data = { name, data: JSON.stringify(p.data) };
  const t = id ? await db.salesQuotationTemplate.update({ where: { id }, data }) : await db.salesQuotationTemplate.create({ data: { ...data, sortOrder: ((await db.salesQuotationTemplate.aggregate({ _max: { sortOrder: true } }))._max.sortOrder ?? 0) + 1 } });
  await logActivity(staff.id, id ? "update" : "create", "Quotation template", t.id, `${id ? "Updated" : "Added"} template ${t.name}`);
  refresh();
  return { ok: true, message: "Template saved.", id: t.id };
}

/** Makes a template from an existing quotation: items, prices and terms, without the customer. */
export async function templateFromAction(_p: QState, fd: FormData): Promise<QState> {
  const staff = await requireStaff("quotations.master");
  const q = await loadQuotation(num(fd));
  if (!q) return { message: "This quotation no longer exists." };
  const name = str(fd, "name", 120);
  if (!name) return { message: BAD, fieldErrors: { name: "Enter a name for the template" } };
  const t = await db.salesQuotationTemplate.create({ data: { name, data: JSON.stringify(toTemplate(editorFrom(q))), sortOrder: ((await db.salesQuotationTemplate.aggregate({ _max: { sortOrder: true } }))._max.sortOrder ?? 0) + 1 } });
  await logActivity(staff.id, "create", "Quotation template", t.id, `Added template ${t.name} from quotation ${q.number}`);
  refresh();
  return { ok: true, message: `Template “${name}” saved. You find it under Quotation Templates.` };
}

export async function deleteTemplateAction(_p: QState, fd: FormData): Promise<QState> {
  const staff = await requireStaff("quotations.master");
  const t = await db.salesQuotationTemplate.findUnique({ where: { id: num(fd) } });
  if (!t) return { message: "Already deleted." };
  await db.salesQuotationTemplate.delete({ where: { id: t.id } });
  await logActivity(staff.id, "delete", "Quotation template", t.id, `Deleted template ${t.name}`);
  refresh();
  redirect(`${BASE}/templates?deleted=${encodeURIComponent(t.name)}`);
}

/* ---------------- Company settings ---------------- */

export async function saveQuotationSettingsAction(_p: QState, fd: FormData): Promise<QState> {
  const staff = await requireStaff("quotations.settings");
  const old = await getQuotationSettings();
  const e: Record<string, string> = {};
  const t = (k: string, max = 200) => str(fd, k, max);
  const gstin = t("gstin", 20).replace(/\s/g, "").toUpperCase();
  const ifsc = t("bankIfsc", 20).replace(/\s/g, "").toUpperCase();
  const validityDays = Number(t("validityDays", 5));
  const numberFormat = t("numberFormat", 60);
  if (!t("companyName")) e.companyName = "Enter the company name";
  if (!isIndianState(t("state"))) e.state = "Choose the state. GST depends on it.";
  if (t("phone") && !isPhone(t("phone"))) e.phone = "Enter a phone number";
  if (t("email") && !isEmail(t("email"))) e.email = "Enter a complete email address";
  if (gstin && !isGstin(gstin)) e.gstin = "This is not a valid GSTIN (15 characters)";
  else if (gstin) {
    if (isIndianState(t("state")) && stateCode(t("state")) !== gstin.slice(0, 2)) e.gstin = `This GSTIN is from another state than ${t("state")}`;
  }
  if (ifsc && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc)) e.bankIfsc = "An IFSC has 11 characters, e.g. ABCD0123456";
  if (t("bankAccountNumber") && !/^[\d ]{6,22}$/.test(t("bankAccountNumber"))) e.bankAccountNumber = "Enter digits only";
  if (!Number.isInteger(validityDays) || validityDays < 1 || validityDays > 365) e.validityDays = "Enter 1 to 365 days";
  const wrong = formatProblem(numberFormat);
  if (wrong) e.numberFormat = wrong;
  const files: { logoFile: string; signatureFile: string } = { logoFile: old.logoFile, signatureFile: fd.get("removeSignature") === "on" ? "" : old.signatureFile };
  if (!Object.keys(e).length) {
    for (const k of ["logoFile", "signatureFile"] as const) {
      const f = fd.get(k);
      if (!(f instanceof File) || f.size === 0) continue;
      const r = await attempt(() => saveQuotationImage(f, "mark"));
      if ("problem" in r) e[k] = r.problem;
      else files[k] = r.value;
    }
  }
  const logoMode = ["website", "own", "none"].includes(t("logoMode")) ? t("logoMode") : "website";
  if (logoMode === "own" && !files.logoFile && !e.logoFile) e.logoFile = "Choose the logo picture";
  if (Object.keys(e).length) return { message: BAD, fieldErrors: e };
  await db.quotationSetting.update({
    where: { id: 1 },
    data: {
      companyName: t("companyName"), address: t("address", 500), state: t("state"), phone: t("phone"), email: t("email"), gstin, logoMode, ...files, signatoryName: t("signatoryName"),
      bankAccountName: t("bankAccountName"), bankName: t("bankName"), bankBranch: t("bankBranch"), bankAccountNumber: t("bankAccountNumber"), bankIfsc: ifsc, bankUpi: t("bankUpi"),
      numberFormat, validityDays, intro: t("intro", 2000), gstTerms: t("gstTerms", 1000), deliveryTerms: t("deliveryTerms", 1000), paymentTerms: t("paymentTerms", 1000), installationTerms: t("installationTerms", 1000),
      otherTerms: t("otherTerms", 4000), subjects: t("subjects", 6000), requireApproval: fd.get("requireApproval") === "on", pdfColour: t("pdfColour") in PDF_COLOURS ? t("pdfColour") : "maroon",
      showItemGst: fd.get("showItemGst") === "on", showBank: fd.get("showBank") === "on", roundOff: fd.get("roundOff") === "on",
    },
  });
  // Account numbers are not written to the activity log.
  await logActivity(staff.id, "update", "Quotation settings", 1, "Changed the company quotation settings");
  refresh();
  return { ok: true, message: "Settings saved. Finalised quotations keep the details they were issued with." };
}

/** Records that staff shared the PDF on WhatsApp. The browser can't tell whether it was delivered. */
export async function whatsappOpenedAction(id: number): Promise<void> {
  const staff = await requireStaff("quotations.edit");
  const q = await db.salesQuotation.findUnique({ where: { id: Number(id) || 0 } });
  if (!q || statusOf(q, today()) === "draft") return;
  await addEvent(db, q.id, staff, "whatsapp", "WhatsApp opened to share the PDF");
  refresh();
}
