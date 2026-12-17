import type { Metadata } from "next";
import { requireStaff } from "@/lib/auth";
import { emptyCustomer } from "@/lib/quotation/editor";
import { getQuotationSettings } from "@/lib/quotation/server";
import { QuoteHead } from "@/components/quotation/Bits";
import { ContactForm } from "@/components/quotation/MasterForms";

export const metadata: Metadata = { title: "Add customer" };

export default async function NewCustomer() {
  await requireStaff("quotations.edit");
  const s = await getQuotationSettings();
  return <div><QuoteHead title="Add customer" /><div className="mt-6"><ContactForm id={0} initial={emptyCustomer(s.state)} note="" /></div></div>;
}