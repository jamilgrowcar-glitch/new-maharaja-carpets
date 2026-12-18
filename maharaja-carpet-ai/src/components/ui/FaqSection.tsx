import { db } from "@/lib/db";

/** Questions for a page, managed in Admin > Website content > Questions. Shows nothing when there are none. */
export async function FaqSection({ topic }: { topic: "services" | "contact" }) {
  const faqs = await db.faq.findMany({ where: { isActive: true, topic }, orderBy: { sortOrder: "asc" } });
  if (faqs.length === 0) return null;
  const jsonLd = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.question, acceptedAnswer: { "@type": "Answer", text: f.answer } })) };
  return (
    <section aria-labelledby="faq-title" className="container-site pb-16">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <h2 id="faq-title" className="text-3xl md:text-4xl">Questions, answered</h2>
      <div className="mt-6 max-w-3xl divide-y divide-ivory-deep border-y border-ivory-deep">
        {faqs.map((f) => (
          <details key={f.id} className="group">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 font-display text-[1.4rem] font-semibold text-forest-deep [&::-webkit-details-marker]:hidden">
              {f.question}
              <span className="grid size-8 shrink-0 place-items-center rounded-full border border-gold text-gold transition-transform group-open:rotate-45" aria-hidden="true">+</span>
            </summary>
            <p className="measure whitespace-pre-line pb-6 text-stone">{f.answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}