"use client";

import { useActionState, useState } from "react";
import { saveQuotationSettingsAction } from "@/actions/quotations";
import { CheckBox, SelectBox, TextArea } from "@/components/admin/FormKit";
import { Field, FormMessage, StateSelect, keepValuesSubmit } from "@/components/forms/Field";
import { PDF_COLOURS, fillNumber, formatProblem, numberSeries } from "@/lib/quotation/labels";
import { FileInput } from "@/components/forms/FileInput";

export type QuoteSettings = {
  companyName: string; address: string; state: string; phone: string; email: string; gstin: string; logoMode: string; logoFile: string; signatureFile: string; signatoryName: string;
  bankAccountName: string; bankName: string; bankBranch: string; bankAccountNumber: string; bankIfsc: string; bankUpi: string;
  numberFormat: string; validityDays: number; intro: string; gstTerms: string; deliveryTerms: string; paymentTerms: string; installationTerms: string; otherTerms: string; subjects: string;
  requireApproval: boolean; pdfColour: string; showItemGst: boolean; showBank: boolean; roundOff: boolean;
};
const FILE = "block w-full text-sm file:mr-3 file:min-h-11 file:rounded-pill file:border-0 file:bg-forest file:px-4 file:font-semibold file:text-white";

function Part({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="panel p-5 md:p-6">
      <h2 className="text-2xl">{title}</h2>
      {hint && <p className="mt-1 text-sm text-stone">{hint}</p>}
      <div className="mt-4 grid gap-4 md:grid-cols-6">{children}</div>
    </section>
  );
}

export function QuotationSettingsForm({ s, today }: { s: QuoteSettings; today: string }) {
  const [state, act, pending] = useActionState(saveQuotationSettingsAction, null);
  const e = state?.fieldErrors ?? {};
  const [format, setFormat] = useState(s.numberFormat);
  const [logo, setLogo] = useState(s.logoMode);
  const example = formatProblem(format.trim()) ? "" : fillNumber(numberSeries(format.trim(), today), 1);
  const pic = (name: string, alt: string) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={`/admin/quotation/file/${name}`} alt={alt} className="mb-3 h-20 w-auto max-w-full rounded-md border border-ivory-deep bg-white p-1" />
  );
  return (
    <form onSubmit={keepValuesSubmit(act)} className="mt-6 space-y-6">
      <Part title="Company on the quotation" hint="Printed at the top of every new quotation. Quotations that are already finalised keep the details they were issued with.">
        <Field className="md:col-span-6" name="companyName" label="Company name" required maxLength={200} defaultValue={s.companyName} error={e.companyName} />
        <TextArea className="md:col-span-6" name="address" label="Address" rows={2} maxLength={500} defaultValue={s.address} />
        <div className="md:col-span-2"><StateSelect name="state" label="State" required defaultValue={s.state} error={e.state} /></div>
        <Field className="md:col-span-2" name="phone" label="Contact number" maxLength={200} defaultValue={s.phone} error={e.phone} hint="Several numbers: separate them with a comma." />
        <Field className="md:col-span-2" name="email" label="Email" type="email" maxLength={200} defaultValue={s.email} error={e.email} />
        <Field className="md:col-span-2" name="gstin" label="GSTIN" maxLength={20} autoCapitalize="characters" defaultValue={s.gstin} error={e.gstin} hint="Left out of the quotation while empty." />
        <SelectBox className="md:col-span-2" name="logoMode" label="Logo" value={logo} onChange={(x) => setLogo(x.target.value)} options={[{ value: "website", label: "Same as the website" }, { value: "own", label: "Another picture" }, { value: "none", label: "No logo" }]} />
        <SelectBox className="md:col-span-2" name="pdfColour" label="Colour of the headings" defaultValue={s.pdfColour} options={Object.entries(PDF_COLOURS).map(([value, c]) => ({ value, label: c.label }))} />
        <div className="md:col-span-6" hidden={logo !== "own"}>
          <label htmlFor="q-logo" className="field-label">Logo picture</label>
          {s.logoFile && pic(s.logoFile, "Logo on the quotation")}
          <FileInput share={0.5} id="q-logo" name="logoFile" accept="image/jpeg,image/png,image/webp" className={FILE} aria-describedby="q-logo-h" />
          <p id="q-logo-h" className="field-hint">PNG with a see-through background looks best.</p>
          {e.logoFile && <p className="field-error">{e.logoFile}</p>}
        </div>
      </Part>

      <Part title="Signature" hint="Printed above “Authorised Signatory” on every new quotation. Only add it if everyone who can finalise quotations may use it.">
        <Field className="md:col-span-3" name="signatoryName" label="Name under the signature" maxLength={200} defaultValue={s.signatoryName} placeholder="Optional" />
        <div className="md:col-span-3">
          <label htmlFor="q-sign" className="field-label">Picture of the signature</label>
          {s.signatureFile && <>{pic(s.signatureFile, "Signature")}<div className="mb-3"><CheckBox name="removeSignature" label="Remove the signature" /></div></>}
          <FileInput share={0.5} id="q-sign" name="signatureFile" accept="image/jpeg,image/png,image/webp" className={FILE} />
          {e.signatureFile && <p className="field-error">{e.signatureFile}</p>}
        </div>
      </Part>

      <Part title="Number and validity">
        <div className="md:col-span-3">
          <Field name="numberFormat" label="Number format" required maxLength={60} value={format} onChange={(x) => setFormat(x.target.value)} error={e.numberFormat} hint="{FY} = financial year, {YYYY} = year, {0000} = running number" />
          {example && <p className="mt-1 text-sm">Looks like <strong className="tabular-nums">{example}</strong></p>}
        </div>
        <Field className="md:col-span-3" name="validityDays" label="Valid for how many days" required inputMode="numeric" maxLength={3} defaultValue={s.validityDays} error={e.validityDays} />
      </Part>

      <Part title="Standard words and terms" hint="Filled in on every new quotation, where they can still be changed. Empty terms are left out.">
        <TextArea className="md:col-span-6" name="intro" label="Words after “Dear Sir/Madam,”" rows={2} maxLength={2000} defaultValue={s.intro} />
        <TextArea className="md:col-span-3" name="paymentTerms" label="Payment terms" rows={2} maxLength={1000} defaultValue={s.paymentTerms} />
        <TextArea className="md:col-span-3" name="deliveryTerms" label="Delivery terms" rows={2} maxLength={1000} defaultValue={s.deliveryTerms} />
        <TextArea className="md:col-span-3" name="gstTerms" label="GST terms" rows={2} maxLength={1000} defaultValue={s.gstTerms} />
        <TextArea className="md:col-span-3" name="installationTerms" label="Installation terms" rows={2} maxLength={1000} defaultValue={s.installationTerms} />
        <TextArea className="md:col-span-6" name="otherTerms" label="Other conditions, one per line" rows={4} maxLength={4000} defaultValue={s.otherTerms} />
        <TextArea className="md:col-span-6" name="subjects" label="Ready-made subjects, one per line" rows={8} maxLength={6000} defaultValue={s.subjects} />
      </Part>

      <Part title="Bank details" hint="Only printed on quotations where “Print our bank details” is ticked.">
        <Field className="md:col-span-3" name="bankAccountName" label="Account name" maxLength={200} defaultValue={s.bankAccountName} autoComplete="off" />
        <Field className="md:col-span-3" name="bankName" label="Bank" maxLength={200} defaultValue={s.bankName} autoComplete="off" />
        <Field className="md:col-span-3" name="bankBranch" label="Branch" maxLength={200} defaultValue={s.bankBranch} autoComplete="off" />
        <Field className="md:col-span-3" name="bankAccountNumber" label="Account number" inputMode="numeric" maxLength={22} defaultValue={s.bankAccountNumber} error={e.bankAccountNumber} autoComplete="off" />
        <Field className="md:col-span-3" name="bankIfsc" label="IFSC" maxLength={11} autoCapitalize="characters" defaultValue={s.bankIfsc} error={e.bankIfsc} autoComplete="off" />
        <Field className="md:col-span-3" name="bankUpi" label="UPI ID" maxLength={200} defaultValue={s.bankUpi} autoComplete="off" />
      </Part>

      <section className="panel space-y-3 p-5 md:p-6">
        <h2 className="text-2xl">Standard choices</h2>
        <CheckBox name="showItemGst" label="Print the GST of each item under its description" defaultChecked={s.showItemGst} />
        <CheckBox name="showBank" label="Print our bank details" defaultChecked={s.showBank} />
        <CheckBox name="roundOff" label="Round the grand total to the nearest rupee" defaultChecked={s.roundOff} />
        <CheckBox name="requireApproval" label="Sales staff need a manager's approval before they can finalise a quotation" hint="People with the “approve quotations” permission can always finalise." defaultChecked={s.requireApproval} />
      </section>

      <div className="space-y-4">
        <FormMessage state={state} />
        <button type="submit" disabled={pending} className="btn btn-primary">{pending ? "Saving…" : "Save settings"}</button>
      </div>
    </form>
  );
}
