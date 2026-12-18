import type { Metadata } from "next";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { ContentTabs } from "@/components/admin/ContentTabs";
import { FaqForm } from "@/components/admin/ContentForms";

export const metadata: Metadata = { title: "Questions" };
const TOPIC: Record<string, string> = { home: "Home page", services: "Services page", contact: "Contact page" };

export default async function FaqsAdmin() {
  await requireStaff("content.edit");
  const faqs = await db.faq.findMany({ orderBy: [{ topic: "asc" }, { sortOrder: "asc" }, { id: "asc" }] });
  return (
    <div>
      <h1 className="text-4xl">Website content</h1>
      <ContentTabs current="faqs" />
      <section className="panel mt-6 p-6" aria-labelledby="list-title">
        <h2 id="list-title" className="text-2xl">Questions and answers ({faqs.length})</h2>
        {faqs.length === 0 && <p className="mt-2 text-sm text-stone">None yet.</p>}
        <div className="mt-3 divide-y divide-ivory-deep">
          {faqs.map((f) => (
            <details key={f.id} className="py-3">
              <summary className="cursor-pointer text-sm"><span className="font-semibold">{f.question}</span> <span className="text-xs text-stone">{TOPIC[f.topic] ?? `${f.topic} (not shown)`}{!f.isActive && " · hidden"}</span></summary>
              <div className="mt-4 max-w-2xl"><FaqForm faq={f} /></div>
            </details>
          ))}
        </div>
      </section>
      <section className="panel mt-6 p-6" aria-labelledby="new-title">
        <h2 id="new-title" className="text-2xl">Add a question</h2>
        <div className="mt-4 max-w-2xl"><FaqForm /></div>
      </section>
    </div>
  );
}