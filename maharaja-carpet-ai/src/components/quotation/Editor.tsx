"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, Plus, Save, Sparkles, Stamp, Trash2, UserPlus } from "lucide-react";
import { askApprovalAction, finaliseAction, findCustomersAction, saveQuotationAction, saveTemplateAction, type CustomerHit } from "@/actions/quotations";
import { addDays, isYmd } from "@/lib/booking-dates";
import { formatINR } from "@/lib/money";
import { amountInWords } from "@/lib/order-math";
import { taxTypeOf } from "@/lib/quotation/calc";
import { MAX_ITEMS, emptyCustomer, missingForFinal, moneyTotals, readEditor, readMoney, unprintable, type CustomerState, type EditorCharge, type EditorItem, type EditorState, type Errors } from "@/lib/quotation/editor";
import { BASE, GST_CHOICES, fileNameOf, rateText, subjectFrom } from "@/lib/quotation/labels";
import { Combobox, type Option } from "./Combobox";
import { AreaIn, CheckIn, GstIn, SelectIn, StateIn, TextIn } from "./Inputs";
import { ItemRow, type Catalog } from "./ItemRow";
import { PdfDialog, fetchPdf } from "./PdfTools";

let seq = 0;
const newKey = (kind: "n" | "x" | "c") => `${kind}${Date.now().toString(36)}${++seq}`;
const blankItem = (kind: "n" | "x"): EditorItem => ({ key: newKey(kind), catalogItemId: null, groupName: "", name: "", description: "", kind: "goods", hsnSac: "", unit: "sq ft", quantity: "1", rate: "", discount: "", gstRate: "" });
const CHARGES = ["Transportation charges", "Installation charges", "Other charges"];

type Props = {
  initial: EditorState; catalog: Catalog; subjects: string[]; sellerState: string;
  /** A saved draft, or null for a new quotation */
  saved: { id: number; number: string; stamp: number } | null;
  nextNumber?: string;
  validityDays: number;
  /** This person has to ask a manager before finalising */
  mustAsk?: boolean;
  template?: { id: number | null; name: string };
};

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="panel p-5 md:p-6">
      <h2 className="text-2xl">{title}</h2>
      {hint && <p className="mt-1 text-sm text-stone">{hint}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function QuotationEditor({ initial, catalog, subjects, sellerState, saved: opened, nextNumber, validityDays, mustAsk, template }: Props) {
  const router = useRouter();
  const form = useRef<HTMLDivElement>(null);
  const [s, setState] = useState(initial);
  const now = useRef(s);
  const [saved, setSaved] = useState(opened);
  const [templateName, setTemplateName] = useState(template?.name ?? "");
  const [errors, setErrors] = useState<Errors>({});
  const [message, setMessage] = useState<{ ok: boolean; text: string; list?: string[] } | null>(null);
  const [busy, setBusy] = useState("");
  const [dirty, setDirty] = useState(false);
  const [pdf, setPdf] = useState<Blob | null>(null);
  const isTemplate = Boolean(template);

  const update = useCallback((fn: (s: EditorState) => EditorState) => {
    now.current = fn(now.current);
    setState(now.current);
    setDirty(true);
  }, []);
  const clear = useCallback((...keys: string[]) => setErrors((e) => (keys.some((k) => e[k]) ? Object.fromEntries(Object.entries(e).filter(([k]) => !keys.includes(k))) : e)), []);
  const set = (patch: Partial<EditorState>) => {
    update((x) => ({ ...x, ...patch }));
    clear(...Object.keys(patch), "total");
  };
  const setCustomer = (patch: Partial<CustomerState>) => {
    update((x) => ({ ...x, customer: { ...x.customer, ...patch } }));
    clear(...Object.keys(patch).map((k) => `customer.${k}`));
  };

  /* ---- Unsaved work: ask before leaving ---- */
  useEffect(() => {
    if (!dirty) return;
    const unload = (e: BeforeUnloadEvent) => e.preventDefault();
    const click = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.hasAttribute("download") || e.ctrlKey || e.metaKey || a.getAttribute("href")!.startsWith("#")) return;
      if (!window.confirm("Leave without saving? Your latest changes will be lost.")) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", unload);
    document.addEventListener("click", click, true);
    return () => {
      window.removeEventListener("beforeunload", unload);
      document.removeEventListener("click", click, true);
    };
  }, [dirty]);

  /* ---- Items ---- */
  const focusRow = useRef("");
  useEffect(() => {
    if (!focusRow.current) return;
    const row = form.current?.querySelector<HTMLElement>(`[data-row="${focusRow.current}"]`);
    focusRow.current = "";
    row?.scrollIntoView({ block: "center" });
    (row?.querySelector<HTMLElement>("[data-first]") ?? row?.querySelectorAll<HTMLElement>('[role="combobox"]')[1])?.focus({ preventScroll: true });
  }, [s.items.length]);
  const setItems = useCallback((fn: (items: EditorItem[]) => EditorItem[]) => {
    update((x) => ({ ...x, items: fn(x.items) }));
    // Row numbers shift, so marks on single rows would point to the wrong one.
    setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !k.startsWith("items"))));
  }, [update]);
  const changeItem = useCallback((key: string, patch: Partial<EditorItem>) => {
    const i = now.current.items.findIndex((x) => x.key === key);
    update((x) => ({ ...x, items: x.items.map((it) => (it.key === key ? { ...it, ...patch } : it)) }));
    clear(...Object.keys(patch).map((k) => `items.${i}.${k}`), "total");
  }, [update, clear]);
  const moveItem = useCallback((key: string, by: number) => setItems((items) => {
    const i = items.findIndex((x) => x.key === key);
    const to = i + by;
    if (i < 0 || to < 0 || to >= items.length) return items;
    const next = [...items];
    [next[i], next[to]] = [next[to], next[i]];
    return next;
  }), [setItems]);
  const copyItem = useCallback((key: string) => setItems((items) => {
    const i = items.findIndex((x) => x.key === key);
    const copy = { ...items[i], key: newKey(items[i].catalogItemId ? "n" : "x") };
    return items.length >= MAX_ITEMS ? items : [...items.slice(0, i + 1), copy, ...items.slice(i + 1)];
  }), [setItems]);
  const removeItem = useCallback((key: string) => {
    const it = now.current.items.find((x) => x.key === key);
    if (it && (it.name || it.rate) && !window.confirm(`Delete “${it.name || "this item"}” from the list?`)) return;
    setItems((items) => items.filter((x) => x.key !== key));
  }, [setItems]);
  const addItem = (kind: "n" | "x") => {
    const it = blankItem(kind);
    focusRow.current = it.key;
    setItems((items) => [...items, it]);
  };
  const setCharge = (key: string, patch: Partial<EditorCharge>) => {
    const i = s.charges.findIndex((c) => c.key === key);
    update((x) => ({ ...x, charges: x.charges.map((c) => (c.key === key ? { ...c, ...patch } : c)) }));
    clear(...Object.keys(patch).map((k) => `charges.${i}.${k}`));
  };

  /* ---- Totals, worked out again after every change ---- */
  const money = useMemo(() => readMoney(s), [s]);
  const taxType = isTemplate ? "intra" : taxTypeOf(s.taxMode, sellerState, s.customer.billState, s.customer.shipSame, s.customer.shipState);
  const totals = useMemo(() => moneyTotals(money, { priceMode: s.priceMode, taxType, roundOff: s.roundOff }), [money, s.priceMode, s.roundOff, taxType]);
  const rowErrors = useMemo(() => s.items.map((_, i) => Object.fromEntries(Object.entries(errors).filter(([k]) => k.startsWith(`items.${i}.`)).map(([k, v]) => [k.split(".")[2], v]))), [errors, s.items]);
  const strange = useMemo(() => unprintable(s.subject, s.intro, s.gstTerms, s.deliveryTerms, s.paymentTerms, s.installationTerms, s.otherTerms, s.reference, s.customerRef, ...Object.values(s.customer).map(String), ...s.items.flatMap((i) => [i.name, i.description, i.unit]), ...s.charges.map((c) => c.label)), [s]);
  const noGst = s.items.filter((i) => !i.gstRate.trim()).length;

  /* ---- Customer search ---- */
  const [hits, setHits] = useState<(Option & { hit: CustomerHit })[]>([]);
  const [searching, setSearching] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const search = useCallback((q: string) => {
    clearTimeout(timer.current);
    setSearching(true);
    timer.current = setTimeout(async () => {
      const found = await findCustomersAction(q).catch(() => []);
      setHits(found.map((h) => ({ key: h.key, label: h.label, detail: h.detail, hit: h })));
      setSearching(false);
    }, q ? 250 : 0);
  }, []);

  /* ---- Saving ---- */
  const showErrors = (e: Errors, text = "Please correct the highlighted fields.") => {
    setErrors(e);
    setMessage({ ok: false, text });
    setTimeout(() => form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(), 30);
  };
  const check = () => {
    const e = isTemplate ? readMoney(now.current).errors : readEditor(now.current, sellerState).errors;
    if (!Object.keys(e).length) return true;
    showErrors(e);
    return false;
  };

  const save = async (then: "stay" | "final" | "approval") => {
    setMessage(null);
    if (!check()) return;
    const state = now.current;
    if (then !== "stay") {
      const missing = missingForFinal(readEditor(state, sellerState));
      if (missing.length) return setMessage({ ok: false, text: "Not ready yet:", list: missing });
      if (then === "final" && !window.confirm("Finalise this quotation? After that it can no longer be edited. Changes are made in a revision, and the original is kept.")) return;
    }
    setBusy(then);
    try {
      const r = await saveQuotationAction({ id: saved?.id ?? null, stamp: saved?.stamp ?? null, state });
      if (!r.ok) {
        if (r.errors) showErrors(r.errors, r.message);
        else setMessage({ ok: false, text: r.message });
        return;
      }
      const unchanged = now.current === state;
      setDirty(false);
      setErrors({});
      if (then === "stay") {
        if (!saved) return router.replace(`${BASE}/${r.id}/edit?new=saved`);
        setSaved({ id: r.id, number: r.number, stamp: r.stamp });
        update((x) => ({ ...x, contactId: r.contactId, websiteUserId: null }));
        // Anything typed while it was being saved still has to be saved.
        setDirty(!unchanged);
        return setMessage({ ok: true, text: `Draft ${r.number} saved.` });
      }
      const fd = new FormData();
      fd.set("id", String(r.id));
      const f = await (then === "final" ? finaliseAction : askApprovalAction)(null, fd);
      if (f?.ok) return router.push(`${BASE}/${r.id}?done=${then}`);
      if (!saved) router.replace(`${BASE}/${r.id}/edit?new=saved`);
      setSaved({ id: r.id, number: r.number, stamp: r.stamp });
      setMessage({ ok: false, text: `The draft is saved, but not finalised. ${f?.message ?? ""}` });
    } catch {
      setMessage({ ok: false, text: "Not saved. Check the internet connection and that you are still signed in, then try again. Your text is still here." });
    } finally {
      setBusy("");
    }
  };
  const saveTemplate = async () => {
    setMessage(null);
    if (!templateName.trim()) return showErrors({ templateName: "Enter a name for the template" });
    if (!check()) return;
    setBusy("stay");
    try {
      const r = await saveTemplateAction({ id: template!.id, name: templateName, state: now.current });
      if (!r.ok) return r.errors ? showErrors(r.errors, r.message) : setMessage({ ok: false, text: r.message });
      setDirty(false);
      setErrors({});
      if (!template!.id) return router.replace(`${BASE}/templates/${r.id}?saved=1`);
      setMessage({ ok: true, text: r.message });
    } catch {
      setMessage({ ok: false, text: "Not saved. Check the connection and try again. Your text is still here." });
    } finally {
      setBusy("");
    }
  };
  const preview = async () => {
    setMessage(null);
    if (!check()) return;
    setBusy("preview");
    const r = await fetchPdf(`${BASE}/preview`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ state: now.current, number: saved?.number }) });
    setBusy("");
    if ("blob" in r) setPdf(r.blob);
    else if (r.errors) showErrors(r.errors, r.message);
    else setMessage({ ok: false, text: r.message });
  };

  const c = s.customer;
  const gstRows = totals.byRate.filter((r) => r.rate > 0);
  const incl = s.priceMode === "inclusive";
  const line = (label: React.ReactNode, value: string, strong = false) => <div className={`flex justify-between gap-4 ${strong ? "border-t-2 border-forest pt-2 font-display text-2xl font-semibold text-forest-deep" : "text-sm"}`}><dt>{label}</dt><dd className="whitespace-nowrap tabular-nums">{value}</dd></div>;

  return (
    <div ref={form} className="space-y-6 pb-28">
      <fieldset disabled={busy !== "" && busy !== "preview"} className="min-w-0 space-y-6">
        {isTemplate ? (
          <Section title="Template" hint="Everything here is filled in when someone starts a quotation from this template, and can still be changed there.">
            <div className="grid gap-4 md:grid-cols-2">
              <TextIn label="Template name" required value={templateName} onChange={(v) => { setTemplateName(v); setDirty(true); clear("templateName"); }} error={errors.templateName} maxLength={120} />
              <Subject value={s.subject} onChange={(v) => set({ subject: v })} subjects={subjects} items={s.items} />
            </div>
          </Section>
        ) : (
          <>
            <Section title="Customer">
              <div className="grid items-end gap-4 md:grid-cols-[minmax(0,1fr)_auto]">
                <Combobox
                  label="Choose a saved customer" value={s.contactId ? c.name : ""} placeholder="Search by name, phone, email or city" options={hits} onQuery={search} busy={searching} empty="No saved customer found. Fill in the details below to add a new one."
                  onPick={(o) => { update((x) => ({ ...x, contactId: o.hit.contactId, websiteUserId: o.hit.websiteUserId, customer: o.hit.customer, saveCustomer: !o.hit.contactId })); setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !k.startsWith("customer")))); }}
                />
                <button type="button" className="btn btn-outline btn-sm min-h-[2.6rem]" onClick={() => { if (c.name && !window.confirm("Clear the customer details below?")) return; set({ contactId: null, websiteUserId: null, saveCustomer: true, customer: emptyCustomer(sellerState) }); }}><UserPlus className="size-4" aria-hidden="true" /> New customer</button>
              </div>
              <CustomerFields c={c} errors={errors} prefix="customer." onChange={setCustomer} />
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <TextIn label="Customer's reference number" value={s.customerRef} onChange={(v) => set({ customerRef: v })} maxLength={100} placeholder="Optional, e.g. their enquiry number" />
                <div className="self-end pb-2"><CheckIn label={s.contactId ? "Also update this customer in the customer database" : "Save this customer in the customer database"} checked={s.saveCustomer} onChange={(v) => set({ saveCustomer: v })} /></div>
              </div>
            </Section>

            <Section title="Quotation details">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <p className="field-label">Quotation number</p>
                  <p className="flex min-h-[2.6rem] items-center font-semibold tabular-nums text-forest-deep [overflow-wrap:anywhere]">{saved?.number ?? nextNumber}</p>
                  {!saved && <p className="field-hint">Given for good when you save.</p>}
                </div>
                <TextIn label="Date" required type="date" value={s.date} onChange={(v) => set({ date: v, ...(isYmd(v) && s.validUntil === (isYmd(s.date) ? addDays(s.date, validityDays) : "") ? { validUntil: addDays(v, validityDays) } : {}) })} error={errors.date} />
                <TextIn label="Valid until" required type="date" value={s.validUntil} onChange={(v) => set({ validUntil: v })} error={errors.validUntil} />
                <TextIn label="Prepared by" value={s.preparedBy} onChange={(v) => set({ preparedBy: v })} maxLength={120} />
              </div>
              <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,1fr)]">
                <Subject value={s.subject} onChange={(v) => set({ subject: v })} subjects={subjects} items={s.items} />
                <TextIn label="Our reference" value={s.reference} onChange={(v) => set({ reference: v })} maxLength={100} placeholder="Optional" />
              </div>
            </Section>
          </>
        )}

        <Section title="Products and services" hint="Choose from the list or type your own. Descriptions, quantities, prices and GST can be changed for this quotation without changing the product master.">
          {s.items.length === 0 ? (
            <p className="rounded-md border border-dashed border-gold p-8 text-center text-stone">No items yet. Add the first one below.</p>
          ) : (
            <ol className="space-y-4">
              {s.items.map((it, i) => <ItemRow key={it.key} item={it} index={i} count={s.items.length} catalog={catalog} total={totals.lines[i]} errors={rowErrors[i]} onChange={changeItem} onMove={moveItem} onCopy={copyItem} onRemove={removeItem} />)}
            </ol>
          )}
          {errors.items && <p className="field-error">{errors.items}</p>}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button type="button" className="btn btn-primary" onClick={() => addItem("n")}><Plus className="size-4" aria-hidden="true" /> Add product or service</button>
            <button type="button" className="btn btn-gold" onClick={() => addItem("x")}><Plus className="size-4" aria-hidden="true" /> ADD CUSTOM ITEM</button>
            {noGst > 1 && (
              <label className="ml-auto flex items-center gap-2 text-sm">
                {noGst} items have no GST rate. Use for all of them:
                <select className="input w-auto" value="" onChange={(e) => { const g = e.target.value; setItems((items) => items.map((i) => (i.gstRate.trim() ? i : { ...i, gstRate: g }))); }}>
                  <option value="">Choose</option>
                  {GST_CHOICES.map((g) => <option key={g} value={g}>{g}%</option>)}
                </select>
              </label>
            )}
          </div>
        </Section>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <Section title="GST, charges and discount">
            <div className="grid gap-4 sm:grid-cols-2">
              <SelectIn label="Prices are" value={s.priceMode} onChange={(v) => set({ priceMode: v as EditorState["priceMode"] })} options={[["exclusive", "Without GST (added on top)"], ["inclusive", "Including GST"]]} />
              {!isTemplate && <SelectIn label="Type of GST" value={s.taxMode} onChange={(v) => set({ taxMode: v as EditorState["taxMode"] })} options={[["auto", `Automatic: ${taxType === "intra" ? "CGST + SGST" : "IGST"}`], ["intra", "CGST + SGST"], ["inter", "IGST"]]} hint={s.taxMode === "auto" ? (taxType === "intra" ? `Within ${sellerState || "the same state"}` : `From ${sellerState} to ${(!c.shipSame && c.shipState) || c.billState}`) : "Chosen by hand"} />}
              <SelectIn label="Discount on all items" value={s.discountKind} onChange={(v) => set({ discountKind: v as EditorState["discountKind"], discountValue: "" })} options={[["percent", "Percentage (%)"], ["amount", "Amount (Rs.)"]]} />
              <TextIn label={s.discountKind === "percent" ? "Discount in %" : "Discount in Rs."} value={s.discountValue} onChange={(v) => set({ discountValue: v })} error={errors.discountValue} inputMode="decimal" maxLength={20} placeholder="0" hint="Taken off before GST" />
            </div>
            <h3 className="mt-5 font-sans text-sm font-semibold text-forest-deep">Additional charges</h3>
            <ul className="mt-2 space-y-3">
              {s.charges.map((ch, i) => (
                <li key={ch.key} className="grid grid-cols-[minmax(0,1fr)_2.6rem] items-start gap-3 rounded-md border border-ivory-deep p-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <TextIn className="sm:col-span-2" label="Charge for" value={ch.label} onChange={(v) => setCharge(ch.key, { label: v })} error={errors[`charges.${i}.label`]} maxLength={100} />
                    <TextIn label="Amount (Rs.)" value={ch.amount} onChange={(v) => setCharge(ch.key, { amount: v })} error={errors[`charges.${i}.amount`]} inputMode="decimal" maxLength={20} />
                    <GstIn label="GST rate" value={ch.gstRate} onChange={(v) => setCharge(ch.key, { gstRate: v })} error={errors[`charges.${i}.gstRate`]} />
                  </div>
                  <button type="button" className="mt-7 grid size-10 place-items-center rounded-md border border-ivory-deep text-forest hover:text-red-800" aria-label={`Remove ${ch.label || "this charge"}`} onClick={() => { set({ charges: s.charges.filter((x) => x.key !== ch.key) }); setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !k.startsWith("charges")))); }}><Trash2 className="size-4" aria-hidden="true" /></button>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex flex-wrap gap-2">
              {CHARGES.map((l) => <button key={l} type="button" className="btn btn-outline btn-sm" disabled={s.charges.length >= 20} onClick={() => set({ charges: [...s.charges, { key: newKey("c"), label: l === "Other charges" ? "" : l, amount: "", gstRate: "" }] })}><Plus className="size-3.5" aria-hidden="true" /> {l}</button>)}
            </div>
          </Section>

          <section className="panel h-fit border-forest/30 p-5 md:p-6 lg:sticky lg:top-6" aria-label="Totals">
            <h2 className="text-2xl">Totals</h2>
            <dl className="mt-4 space-y-2">
              {line(incl ? "Subtotal (including GST)" : "Subtotal", formatINR(totals.subtotal))}
              {totals.discount > 0 && line("Discount", `− ${formatINR(totals.discount)}`)}
              {money.charges.map((ch, i) => <Fragment key={i}>{line(ch.label || "Charge", formatINR(ch.amountPaise))}</Fragment>)}
              {(totals.discount > 0 || money.charges.length > 0 || incl) && line("Taxable value", formatINR(totals.taxable))}
              {gstRows.map((r) => (taxType === "intra" ? (
                <Fragment key={r.rate}>{line(<>CGST {rateText(r.rate / 2)} <span className="text-stone">on {formatINR(r.taxable)}</span></>, formatINR(r.cgst))}{line(<>SGST {rateText(r.rate / 2)} <span className="text-stone">on {formatINR(r.taxable)}</span></>, formatINR(r.sgst))}</Fragment>
              ) : <Fragment key={r.rate}>{line(<>IGST {rateText(r.rate)} <span className="text-stone">on {formatINR(r.taxable)}</span></>, formatINR(r.igst))}</Fragment>))}
              {totals.roundOff !== 0 && line("Round off", `${totals.roundOff < 0 ? "−" : "+"} ${formatINR(Math.abs(totals.roundOff))}`)}
              {line("Grand total", formatINR(totals.total), true)}
            </dl>
            {totals.total > 0 && <p className="mt-2 text-sm text-stone">{amountInWords(totals.total)}</p>}
            {noGst > 0 && <p className="mt-3 text-sm text-gold-ink">{noGst === 1 ? "1 item has" : `${noGst} items have`} no GST rate yet. It counts as 0% until you choose one.</p>}
            {errors.total && <p role="alert" className="field-error">{errors.total}</p>}
            <div className="mt-4 border-t border-ivory-deep pt-4"><CheckIn label="Round the grand total to the nearest rupee" checked={s.roundOff} onChange={(v) => set({ roundOff: v })} /></div>
          </section>
        </div>

        <Section title="Opening words and terms" hint="Filled in from your company settings. Changes here only apply to this one.">
          <div className="grid gap-4 md:grid-cols-2">
            <AreaIn className="md:col-span-2" label="Words after “Dear Sir/Madam,”" rows={2} value={s.intro} onChange={(v) => set({ intro: v })} maxLength={2000} />
            <AreaIn label="Payment terms" rows={2} value={s.paymentTerms} onChange={(v) => set({ paymentTerms: v })} maxLength={1000} />
            <AreaIn label="Delivery terms" rows={2} value={s.deliveryTerms} onChange={(v) => set({ deliveryTerms: v })} maxLength={1000} />
            <AreaIn label="GST terms" rows={2} value={s.gstTerms} onChange={(v) => set({ gstTerms: v })} maxLength={1000} />
            <AreaIn label="Installation terms" rows={2} value={s.installationTerms} onChange={(v) => set({ installationTerms: v })} maxLength={1000} />
            <AreaIn className="md:col-span-2" label="Other conditions" hint="One per line. The validity date is added by itself." rows={3} value={s.otherTerms} onChange={(v) => set({ otherTerms: v })} maxLength={4000} />
            {!isTemplate && <AreaIn className="md:col-span-2" label="Internal note" hint="Only for your team. Never printed." rows={2} value={s.internalNote} onChange={(v) => set({ internalNote: v })} maxLength={2000} />}
          </div>
          <div className="mt-4 flex flex-wrap gap-x-8 gap-y-2">
            <CheckIn label="Print the GST of each item under its description" checked={s.showItemGst} onChange={(v) => set({ showItemGst: v })} />
            <CheckIn label="Print our bank details" checked={s.showBank} onChange={(v) => set({ showBank: v })} />
          </div>
        </Section>
      </fieldset>

      {strange && <p role="status" className="rounded-md border border-gold bg-gold-soft/25 p-4 text-sm">The PDF can only print English (Latin) letters. These would come out as “?”: <strong>{strange}</strong></p>}

      <div className="fixed inset-x-0 bottom-0 z-30 border-t-2 border-forest bg-white shadow-[0_-6px_20px_rgb(0_0_0/0.08)] lg:left-64">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2 sm:px-5 sm:py-3 md:px-8">
          <div className="min-w-0 flex-1 basis-56" aria-live="polite">
            {message ? (
              <div role={message.ok ? "status" : "alert"} className={`text-sm ${message.ok ? "text-forest-deep" : "text-red-900"}`}><strong className="font-semibold">{message.text}</strong>{message.list && <ul className="list-disc pl-5">{message.list.map((m) => <li key={m}>{m}</li>)}</ul>}</div>
            ) : (
              <p className="flex items-baseline justify-between text-sm text-stone sm:block">Grand total <strong className="block font-display text-2xl font-semibold leading-none text-forest-deep tabular-nums">{formatINR(totals.total)}</strong>{dirty && <span className="sr-only">Not saved yet</span>}</p>
            )}
          </div>
          <div className="flex w-full gap-2 max-sm:[&_svg]:hidden max-sm:[&>button]:flex-1 sm:w-auto">
            {isTemplate ? (
              <button type="button" className="btn btn-primary btn-sm min-h-11" disabled={busy !== ""} onClick={saveTemplate}><Save className="size-4" aria-hidden="true" /> {busy ? "Saving…" : "Save template"}</button>
            ) : (
              <>
                <button type="button" className="btn btn-outline btn-sm min-h-11" disabled={busy !== ""} onClick={preview}><Eye className="size-4" aria-hidden="true" /> {busy === "preview" ? "Making PDF…" : "Preview"}</button>
                <button type="button" className="btn btn-outline btn-sm min-h-11" disabled={busy !== ""} onClick={() => save("stay")}><Save className="size-4" aria-hidden="true" /> {busy === "stay" ? "Saving…" : "Save draft"}</button>
                <button type="button" className="btn btn-primary btn-sm min-h-11" disabled={busy !== ""} onClick={() => save(mustAsk ? "approval" : "final")}><Stamp className="size-4" aria-hidden="true" /> {busy === "final" || busy === "approval" ? "Working…" : mustAsk ? "Ask for approval" : <span>Finalise<span className="max-sm:sr-only"> quotation</span></span>}</button>
              </>
            )}
          </div>
        </div>
      </div>
      {pdf && <PdfDialog blob={pdf} title="Preview (not issued yet)" filename={fileNameOf(`${saved?.number ?? "new"} draft`)} onClose={() => setPdf(null)} />}
    </div>
  );
}

function Subject({ value, onChange, subjects, items }: { value: string; onChange: (v: string) => void; subjects: string[]; items: EditorItem[] }) {
  return (
    <div className="grid gap-x-4 gap-y-2 sm:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <TextIn label="Subject" value={value} onChange={onChange} maxLength={250} placeholder="Type a subject, or choose a ready-made one" />
      <SelectIn label="Ready-made subjects" value={subjects.includes(value) ? value : ""} onChange={(v) => v && onChange(v)} options={[["", "Choose"], ...subjects.map((x): [string, string] => [x, x])]} />
      {items.some((i) => i.name.trim()) && <button type="button" className="inline-flex items-center gap-1.5 justify-self-start text-sm font-semibold text-forest underline underline-offset-4 sm:col-span-2" onClick={() => onChange(subjectFrom(items).slice(0, 250))}><Sparkles className="size-3.5" aria-hidden="true" /> Write the subject from the items</button>}
    </div>
  );
}

/** Name, contact and addresses. Also used in the customer database. */
export function CustomerFields({ c, errors, prefix = "", onChange }: { c: CustomerState; errors: Errors; prefix?: string; onChange: (patch: Partial<CustomerState>) => void }) {
  const f = (k: keyof CustomerState) => ({ value: String(c[k]), onChange: (v: string) => onChange({ [k]: v }), error: errors[prefix + k], name: k });
  return (
    <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
      <TextIn className="sm:col-span-2 lg:col-span-3" label="Customer or company name" required {...f("name")} maxLength={200} autoComplete="off" />
      <TextIn className="lg:col-span-3" label="Contact person" {...f("contactPerson")} maxLength={120} autoComplete="off" />
      <TextIn className="lg:col-span-2" label="Mobile number" {...f("phone")} type="tel" maxLength={40} autoComplete="off" />
      <TextIn className="lg:col-span-2" label="Email" {...f("email")} type="email" maxLength={200} autoComplete="off" />
      <TextIn className="lg:col-span-2" label="GSTIN" {...f("gstin")} maxLength={20} placeholder="Optional" autoCapitalize="characters" autoComplete="off" />
      <AreaIn className="sm:col-span-2 lg:col-span-6" label="Billing address" rows={2} {...f("billAddress")} maxLength={500} />
      <TextIn className="lg:col-span-2" label="City" {...f("billCity")} maxLength={100} autoComplete="off" />
      <div className="lg:col-span-2"><StateIn label="State" required {...f("billState")} /></div>
      <TextIn className="lg:col-span-2" label="PIN code" {...f("billPincode")} inputMode="numeric" maxLength={6} autoComplete="off" />
      <div className="sm:col-span-2 lg:col-span-6"><CheckIn label="Delivery or site address is the same as the billing address" checked={c.shipSame} onChange={(v) => onChange({ shipSame: v, ...(!v && !c.shipState ? { shipState: c.billState } : {}) })} /></div>
      {!c.shipSame && (
        <>
          <AreaIn className="sm:col-span-2 lg:col-span-6" label="Delivery or site address" rows={2} required {...f("shipAddress")} maxLength={500} />
          <TextIn className="lg:col-span-2" label="Delivery city" {...f("shipCity")} maxLength={100} autoComplete="off" />
          <div className="lg:col-span-2"><StateIn label="Delivery state" required {...f("shipState")} /></div>
          <TextIn className="lg:col-span-2" label="Delivery PIN code" {...f("shipPincode")} inputMode="numeric" maxLength={6} autoComplete="off" />
        </>
      )}
    </div>
  );
}
