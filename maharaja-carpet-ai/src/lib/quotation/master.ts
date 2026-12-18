import "server-only";
import { db } from "@/lib/db";
import { paiseToRupeesInput, rupeesToPaise } from "@/lib/money";
import { readGst } from "./editor";
import type { Cell } from "./sheet";

/** Products and services that can be put on a quotation. */

export type PickGroup = { id: number; name: string; /** "Carpets › Tiles" */ path: string; topId: number };
export type PickItem = { id: number; groupId: number; topId: number; topName: string; path: string; name: string; description: string; kind: "goods" | "service"; hsnSac: string; unit: string; gstRate: number | null; rate: string };

type GroupRow = { id: number; name: string; parentId: number | null; gstRate: number | null; sortOrder: number; isActive: boolean };

/** Groups in display order: each main category followed by its subcategories. */
export function groupTree<T extends GroupRow>(groups: T[]) {
  const order = (a: T, b: T) => a.sortOrder - b.sortOrder || a.id - b.id;
  const tops = groups.filter((g) => !g.parentId).sort(order);
  return tops.flatMap((top) => [{ ...top, path: top.name, top, depth: 0 }, ...groups.filter((g) => g.parentId === top.id).sort(order).map((g) => ({ ...g, path: `${top.name} › ${g.name}`, top, depth: 1 }))]);
}

/** GST rate of an item: its own, else its subcategory's, else its main category's, else not set. */
export const effectiveGst = (own: number | null, group: { gstRate: number | null; top: { gstRate: number | null } }) => own ?? group.gstRate ?? group.top.gstRate;

/** Everything active, for the dropdowns on the quotation form. Purchase costs are never included. */
export async function pickList(): Promise<{ groups: PickGroup[]; items: PickItem[] }> {
  const [rows, items] = await Promise.all([
    db.quoteGroup.findMany(),
    db.quoteCatalogItem.findMany({ where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }], omit: { costPaise: true } }),
  ]);
  const tree = groupTree(rows).filter((g) => g.isActive && g.top.isActive);
  const byId = new Map(tree.map((g) => [g.id, g]));
  const place = new Map(tree.map((g, i) => [g.id, i]));
  return {
    groups: tree.map((g) => ({ id: g.id, name: g.name, path: g.path, topId: g.top.id })),
    items: items
      .filter((i) => byId.has(i.groupId))
      .sort((a, b) => place.get(a.groupId)! - place.get(b.groupId)!)
      .map((i) => {
        const g = byId.get(i.groupId)!;
        return { id: i.id, groupId: i.groupId, topId: g.top.id, topName: g.top.name, path: g.path, name: i.name, description: i.description, kind: i.kind === "service" ? "service" : "goods", hsnSac: i.hsnSac, unit: i.unit, gstRate: effectiveGst(i.gstRate, g), rate: paiseToRupeesInput(i.pricePaise) };
      }),
  };
}

/* ---------------- Excel / CSV ---------------- */

const COLUMNS = ["ID", "Category", "Subcategory", "Name", "Description", "Type", "Unit", "GST %", "HSN/SAC", "Price (Rs.)", "Active"] as const;
const COST = "Purchase cost (Rs.)";

export async function exportRows(withCost: boolean): Promise<Cell[][]> {
  const [groups, items] = await Promise.all([db.quoteGroup.findMany(), db.quoteCatalogItem.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] })]);
  const tree = groupTree(groups);
  const rupees = (p: number | null) => (p == null ? null : p / 100);
  return [
    [...COLUMNS, ...(withCost ? [COST] : [])],
    ...tree.flatMap((g) =>
      items.filter((i) => i.groupId === g.id).map((i) => [
        i.id, g.top.name, g.depth ? g.name : "", i.name, i.description, i.kind === "service" ? "Service" : "Goods", i.unit, i.gstRate, i.hsnSac, rupees(i.pricePaise), i.isActive ? "Yes" : "No", ...(withCost ? [rupees(i.costPaise)] : []),
      ])),
  ];
}

type Change = { id: number | null; category: string; subcategory: string; data: { name: string; description?: string; kind?: string; unit?: string; gstRate?: number | null; hsnSac?: string; pricePaise?: number | null; costPaise?: number | null; isActive?: boolean } };
export type ImportCheck = { errors: string[]; created: number; changed: number; same: number; newCategories: string[]; changes: Change[] };

const key = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();
const header = (s: string) => key(s).replace(/[^a-z]/g, "");
const NAMES: Record<string, string> = {
  id: "id", category: "category", subcategory: "subcategory", name: "name", productname: "name", product: "name", productservicename: "name", item: "name", description: "description", type: "type", unit: "unit", gst: "gst", gstrate: "gst",
  hsnsac: "hsn", hsn: "hsn", sac: "hsn", pricers: "price", price: "price", unitprice: "price", rate: "price", active: "active", purchasecostrs: "cost", purchasecost: "cost", cost: "cost",
};

/**
 * Compares a table with the product master without changing anything. Rows are matched by ID, or else by
 * category and name. A column that is missing from the file is left as it is; an empty cell empties the field.
 */
export async function checkImport(rows: string[][], canCost: boolean): Promise<ImportCheck> {
  const out: ImportCheck = { errors: [], created: 0, changed: 0, same: 0, newCategories: [], changes: [] };
  const at = rows.findIndex((r) => r.some((c) => c));
  if (at < 0) return { ...out, errors: ["The file is empty."] };
  const col = new Map<string, number>();
  rows[at].forEach((h, i) => { const n = NAMES[header(h)]; if (n && !col.has(n)) col.set(n, i); });
  if (!col.has("name") || !col.has("category")) return { ...out, errors: ["The first row must have the column names. “Category” and “Name” are needed. Download the list first to see the layout."] };
  if (col.has("cost") && !canCost) return { ...out, errors: ["Your account can't change purchase costs. Remove that column from the file."] };
  if (rows.length - at - 1 > 5000) return { ...out, errors: ["Import at most 5,000 rows at a time."] };

  const [groups, items] = await Promise.all([db.quoteGroup.findMany(), db.quoteCatalogItem.findMany()]);
  const tree = groupTree(groups);
  const groupOf = (c: string, s: string) => tree.find((g) => key(g.top.name) === key(c) && (s ? g.depth === 1 && key(g.name) === key(s) : g.depth === 0));
  const seen = new Map<string, number>();
  const newGroups = new Map<string, string>();

  for (let n = at + 1; n < rows.length; n++) {
    const r = rows[n];
    if (!r.some((c) => c)) continue;
    const line = n + 1;
    const get = (k: string) => (col.has(k) ? (r[col.get(k)!] ?? "").trim() : undefined);
    const bad = (m: string) => void out.errors.push(`Row ${line}: ${m}`);
    const before = out.errors.length;
    const [category, subcategory, name] = [get("category") ?? "", get("subcategory") ?? "", get("name") ?? ""];
    if (!category) bad("the category is missing");
    if (!name) bad("the name is missing");
    for (const [label, v, max] of [["category", category, 100], ["subcategory", subcategory, 100], ["name", name, 200], ["description", get("description") ?? "", 2000], ["unit", get("unit") ?? "", 30]] as const) if (v.length > max) bad(`the ${label} is longer than ${max} characters`);
    const data: Change["data"] = { name };
    if (get("description") !== undefined) data.description = get("description")!;
    const type = get("type");
    if (type) {
      if (/^(goods?|product)$/i.test(type)) data.kind = "goods";
      else if (/^services?$/i.test(type)) data.kind = "service";
      else bad(`type must be Goods or Service, not “${type}”`);
    }
    if (get("unit")) data.unit = get("unit")!;
    const gst = get("gst");
    if (gst !== undefined) {
      const g = readGst(gst);
      if (g === undefined) bad(`“${gst}” is not a GST rate`);
      else data.gstRate = g;
    }
    const hsn = get("hsn");
    if (hsn !== undefined) {
      if (hsn && !/^\d{4,8}$/.test(hsn)) bad("an HSN or SAC code has 4 to 8 digits");
      else data.hsnSac = hsn;
    }
    for (const [k, field, label] of [["price", "pricePaise", "price"], ["cost", "costPaise", "purchase cost"]] as const) {
      const v = get(k);
      if (v === undefined) continue;
      const p = v === "" ? null : rupeesToPaise(/^\d+\.\d{3,}$/.test(v) ? Number(v).toFixed(2) : v);
      if (v !== "" && p == null) bad(`“${v}” is not a ${label} in rupees`);
      else data[field] = p;
    }
    const active = get("active");
    if (active) {
      if (/^(yes|y|true|1|active)$/i.test(active)) data.isActive = true;
      else if (/^(no|n|false|0|archived)$/i.test(active)) data.isActive = false;
      else bad("Active must be Yes or No");
    }
    const idText = get("id");
    const group = groupOf(category, subcategory);
    let found = idText ? items.find((i) => String(i.id) === idText) : group && items.find((i) => i.groupId === group.id && key(i.name) === key(name));
    if (idText && !found) {
      bad(`there is no product with ID ${idText}. Leave the ID empty for a new product`);
      found = undefined;
    }
    const unique = found ? `#${found.id}` : `${key(category)}|${key(subcategory)}|${key(name)}`;
    if (seen.has(unique)) bad(`this is the same product as in row ${seen.get(unique)}`);
    else seen.set(unique, line);
    if (out.errors.length > before) continue;

    if (!groupOf(category, "")) newGroups.set(key(category), category);
    if (subcategory && !group) newGroups.set(`${key(category)}|${key(subcategory)}`, `${category} › ${subcategory}`);
    if (!found) out.created++;
    else if (found.groupId !== group?.id || Object.entries(data).some(([k, v]) => found[k as keyof typeof found] !== v)) out.changed++;
    else {
      out.same++;
      continue;
    }
    out.changes.push({ id: found?.id ?? null, category, subcategory, data });
  }
  out.newCategories = [...newGroups.values()];
  if (!out.errors.length && !out.changes.length && !out.same) out.errors.push("The file has no products below the column names.");
  return out;
}

/** Saves a checked import in one go: all of it, or nothing. */
export async function applyImport(changes: Change[]) {
  await db.$transaction(
    async (tx) => {
      const groups = await tx.quoteGroup.findMany();
      let last = Math.max(0, ...groups.map((g) => g.sortOrder));
      const groupId = async (name: string, parentId: number | null) => {
        const g = groups.find((x) => x.parentId === parentId && key(x.name) === key(name));
        if (g) return g.id;
        const made = await tx.quoteGroup.create({ data: { name, parentId, sortOrder: ++last } });
        groups.push(made);
        return made.id;
      };
      let order = (await tx.quoteCatalogItem.aggregate({ _max: { sortOrder: true } }))._max.sortOrder ?? 0;
      for (const c of changes) {
        const top = await groupId(c.category, null);
        const g = c.subcategory ? await groupId(c.subcategory, top) : top;
        if (c.id) await tx.quoteCatalogItem.update({ where: { id: c.id }, data: { ...c.data, groupId: g } });
        else await tx.quoteCatalogItem.create({ data: { ...c.data, groupId: g, sortOrder: ++order } });
      }
    },
    { timeout: 60_000 },
  );
}
