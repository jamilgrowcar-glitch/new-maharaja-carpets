import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { can, requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { BASE } from "@/lib/quotation/labels";
import { getQuotationSettings, readTemplate } from "@/lib/quotation/server";
import { Notice, QuoteHead } from "@/components/quotation/Bits";

export const metadata: Metadata = { title: "Quotation Templates" };

export default async function Templates({ searchParams }: { searchParams: Promise<{ deleted?: string }> }) {
  const staff = await requireStaff("quotations.view");
  const [list, s, sp] = await Promise.all([db.salesQuotationTemplate.findMany({ orderBy: [{ sortOrder: "asc" }, { id: "asc" }] }), getQuotationSettings(), searchParams]);
  const [edit, master] = [can(staff, "quotations.edit"), can(staff, "quotations.master")];
  return (
    <div>
      <QuoteHead title="Quotation Templates" actions={master && <Link href={`${BASE}/templates/new`} className="btn btn-primary btn-sm"><Plus className="size-4" aria-hidden="true" /> New template</Link>}>Starting points for quotations you make often.</QuoteHead>
      {sp.deleted && <Notice>Template “{sp.deleted}” deleted.</Notice>}
      {list.length === 0 && <p className="panel mt-6 p-10 text-center text-stone">No templates yet.</p>}
      <ul className="mt-6 grid gap-4 md:grid-cols-2">
        {list.map((t) => {
          const d = readTemplate(t.data, s);
          return (
            <li key={t.id} className="panel flex flex-col p-5">
              <h2 className="text-2xl">{t.name}</h2>
              {d.subject && <p className="mt-1 text-sm text-stone">{d.subject}</p>}
              <ul className="mt-3 flex-1 list-disc pl-5 text-sm">{d.items.slice(0, 6).map((i, n) => <li key={n}>{i.name}</li>)}{d.items.length > 6 && <li>and {d.items.length - 6} more</li>}{d.items.length === 0 && <li className="list-none text-stone">No items</li>}</ul>
              <div className="mt-4 flex flex-wrap gap-2">
                {edit && <Link href={`${BASE}/new?template=${t.id}`} className="btn btn-primary btn-sm">Use this template</Link>}
                {master && <Link href={`${BASE}/templates/${t.id}`} className="btn btn-outline btn-sm">Change</Link>}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}