import Link from "next/link";
import { WhatsAppIcon } from "@/components/ui/WhatsAppIcon";
import { getSiteSettings } from "@/lib/settings";
import { formatIndianPhone, telHref, whatsappLink, type WhatsAppTopic } from "@/lib/whatsapp";

/**
 * WhatsApp / call / email buttons using the configured business details.
 * Shows only the channels that are actually set up.
 */
export async function ContactOptions({ topic = "general", extra, onContactPage = false }: { topic?: WhatsAppTopic; extra?: string; onContactPage?: boolean }) {
  const s = await getSiteSettings();
  const wa = whatsappLink(s, topic, extra);
  const nothing = !wa && !s.phone && !s.email;

  return (
    <div className="flex flex-wrap gap-3">
      {wa && (
        <a href={wa} target="_blank" rel="noopener noreferrer" className="btn btn-primary">
          <WhatsAppIcon /> WhatsApp us
        </a>
      )}
      {s.phone && <a href={telHref(s.phone)} className="btn btn-outline">Call {formatIndianPhone(s.phone)}</a>}
      {s.email && <a href={`mailto:${s.email}`} className="btn btn-outline">Email {s.email}</a>}
      {nothing && (
        <>
          {onContactPage ? (
            <>
              <p className="w-full text-stone">Our phone, email and WhatsApp details will be shown here soon. Until then, send us your request online.</p>
              <Link href="/request-a-quote" className="btn btn-outline">Request a quotation</Link>
              <Link href="/book-a-service" className="btn btn-outline">Book a service</Link>
            </>
          ) : (
            <Link href="/contact" className="btn btn-outline">Contact us</Link>
          )}
          {process.env.NODE_ENV !== "production" && (
            <p className="w-full text-sm text-gold-ink">
              Note shown only on this computer: add the phone, email and WhatsApp number in Admin &gt; Settings to show
              those buttons here.
            </p>
          )}
        </>
      )}
    </div>
  );
}
