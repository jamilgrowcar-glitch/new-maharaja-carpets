import type { Metadata } from "next";
import { requireStaff } from "@/lib/auth";
import { mailConfigured } from "@/lib/mail";
import { getQuotationSettings, today } from "@/lib/quotation/server";
import { Notice, QuoteHead } from "@/components/quotation/Bits";
import { QuotationSettingsForm } from "@/components/quotation/SettingsForm";

export const metadata: Metadata = { title: "Company Quotation Settings" };

export default async function SettingsPage() {
  await requireStaff("quotations.settings");
  const { id: _id, updatedAt, ...s } = await getQuotationSettings();
  const todo = [!s.gstin && "your GSTIN", !s.bankAccountNumber && "your bank details", !s.signatureFile && "the authorised signature"].filter(Boolean) as string[];
  return (
    <div>
      <QuoteHead title="Company Quotation Settings">Only for quotations. The website&rsquo;s own settings are separate.</QuoteHead>
      {todo.length > 0 && <Notice tone="warn">Still empty: {todo.join(", ")}. Quotations work without them; they are simply left out.</Notice>}
      {!mailConfigured() && <Notice tone="warn">The website&rsquo;s email is not set up yet, so quotations can&rsquo;t be emailed from here directly. Downloading, printing and WhatsApp work.</Notice>}
      <QuotationSettingsForm key={updatedAt.getTime()} s={s} today={today()} />
    </div>
  );
}