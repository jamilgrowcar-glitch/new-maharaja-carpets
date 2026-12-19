import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { getSiteSettings } from "@/lib/settings";
import { QuoteSettingsForm } from "@/components/admin/QuoteActions";

export const metadata: Metadata = { title: "Quotation settings" };

export default async function QuoteSettingsPage() {
  await requireStaff("quotes.edit");
  const s = await getSiteSettings();
  return (
    <div className="max-w-3xl">
      <Link href="/admin/quotes" className="inline-flex items-center gap-1 text-sm text-forest hover:underline"><ArrowLeft className="size-4" aria-hidden="true" /> Quotations</Link>
      <h1 className="mt-3 text-4xl">Quotation settings</h1>
      <p className="mt-1 text-stone">Defaults for new quotations. The business name, address, state and GSTIN printed on quotations come from <Link href="/admin/settings" className="text-forest underline">Settings</Link>.</p>
      {!s.state && <p className="mt-4 rounded-md border border-gold/40 bg-gold/10 p-3 text-sm">Your business state isn’t set, so quotations can’t show CGST/SGST or IGST correctly. Set it in Settings first.</p>}
      <section className="panel mt-6 p-6">
        <QuoteSettingsForm days={s.quoteValidityDays} terms={s.quoteTerms} />
      </section>
    </div>
  );
}
