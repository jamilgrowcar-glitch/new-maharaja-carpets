import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, TicketPercent } from "lucide-react";
import { formatYmd } from "@/lib/booking-dates";
import { publicCode, type CampaignView } from "@/lib/campaigns";

/** "Until Thu, 31 Dec 2026" */
export const untilText = (c: { endsOn: string }) => (c.endsOn ? `Until ${formatYmd(c.endsOn)}` : "");

/** Campaign banners: the first one large, the others side by side below it. Used on the home page and /offers. */
export function CampaignBanners({ campaigns, headingLevel = "h3" }: { campaigns: CampaignView[]; headingLevel?: "h2" | "h3" }) {
  const Heading = headingLevel;
  return (
    <ul className="grid gap-5 md:grid-cols-2 md:gap-6">
      {campaigns.map((c, i) => {
        const code = publicCode(c);
        const large = i === 0;
        // A lone banner in the last row takes the full width too.
        const wide = large || (i === campaigns.length - 1 && i % 2 === 1);
        return (
          <li key={c.id} className={wide ? "md:col-span-2" : ""}>
            <article className={`campaign group relative flex h-full flex-col overflow-hidden rounded-card bg-forest text-ivory ${wide && c.imageUrl ? "md:grid md:grid-cols-2" : ""}`}>
              {c.imageUrl && (
                <div className={`relative overflow-hidden ${wide ? "aspect-[16/9] md:order-2 md:aspect-auto md:min-h-80" : "aspect-[16/9]"}`}>
                  <Image src={c.imageUrl} alt={c.imageAlt} fill sizes={wide ? "(min-width: 768px) 50vw, 100vw" : "(min-width: 768px) 50vw, 100vw"} preload={large} className="object-cover transition-transform duration-500 group-hover:scale-[1.02]" />
                </div>
              )}
              <div className={`flex flex-1 flex-col items-start justify-center gap-4 p-7 ${large ? "md:p-12" : "md:p-9"}`}>
                <Heading className={`text-ivory ${large ? "text-4xl md:text-5xl" : "text-3xl"}`}>
                  <Link href={`/offers/${c.slug}`} className="after:absolute after:inset-0">{c.title}</Link>
                </Heading>
                {c.summary && <p className={`measure text-ivory/85 ${large ? "text-lg" : ""}`}>{c.summary}</p>}
                <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
                  {code && (
                    <span className="inline-flex items-center gap-2 rounded border border-dashed border-gold-soft px-3 py-1.5 text-sm">
                      <TicketPercent className="size-4 text-gold-soft" aria-hidden="true" />
                      <span>{code.worth} with code <strong className="break-all text-gold-soft">{code.code}</strong></span>
                    </span>
                  )}
                  {c.endsOn && <span className="text-sm text-ivory/75">{untilText(c)}</span>}
                </div>
                <span className="mt-1 inline-flex items-center gap-1.5 font-semibold text-gold-soft underline-offset-4 group-hover:underline" aria-hidden="true">
                  See the offer <ArrowUpRight className="size-4" />
                </span>
              </div>
            </article>
          </li>
        );
      })}
    </ul>
  );
}
