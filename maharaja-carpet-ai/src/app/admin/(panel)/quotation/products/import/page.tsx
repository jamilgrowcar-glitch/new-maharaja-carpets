import type { Metadata } from "next";
import Link from "next/link";
import { Download } from "lucide-react";
import { can, requireStaff } from "@/lib/auth";
import { BASE } from "@/lib/quotation/labels";
import { QuoteHead } from "@/components/quotation/Bits";
import { ImportForm } from "@/components/quotation/MasterForms";

export const metadata: Metadata = { title: "Import products" };

export default async function ImportPage() {
  const staff = await requireStaff("quotations.master");
  return (
    <div>
      <QuoteHead title="Import products" actions={<Link href={`${BASE}/products`} className="btn btn-outline btn-sm">Back to the products</Link>}>Add or change many products at once with Excel or CSV.</QuoteHead>
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <section className="panel p-5 md:p-6"><h2 className="mb-4 text-2xl">Choose the file</h2><ImportForm /></section>
        <section className="panel p-5 text-sm md:p-6">
          <h2 className="text-2xl">How it works</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5">
            <li>Download the current list. It has the right columns.<span className="mt-2 flex gap-2"><a href={`${BASE}/export/products`} download className="btn btn-outline btn-sm"><Download className="size-4" aria-hidden="true" /> Excel</a><a href={`${BASE}/export/products?as=csv`} download className="btn btn-outline btn-sm"><Download className="size-4" aria-hidden="true" /> CSV</a></span></li>
            <li>Change rows or add new ones. Leave the ID empty for a new product.</li>
            <li>Choose the file here and press “Check the file”. Nothing is saved yet.</li>
            <li>If the result looks right, press “Import”.</li>
          </ol>
          <p className="mt-4 text-stone">“Category” and “Name” are needed; a column you leave out stays as it is. Products missing from the file are not deleted. Pictures are added on the product&rsquo;s own page.{!can(staff, "quotations.cost") && " Purchase costs are not in the file, because your account can't see them."}</p>
        </section>
      </div>
    </div>
  );
}