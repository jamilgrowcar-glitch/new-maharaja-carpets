import { WhatsAppIcon } from "@/components/ui/WhatsAppIcon";
import { getSiteSettings } from "@/lib/settings";
import { whatsappLink, type WhatsAppTopic } from "@/lib/whatsapp";

/**
 * Round WhatsApp button at the bottom right of every public page (added by SiteFrame).
 * A page that knows what the visitor is looking at adds its own with `topic` and `about`;
 * the general one then hides itself (see .wa-float in globals.css), so there is always one button.
 */
export async function WhatsAppFloat({ topic, about }: { topic?: WhatsAppTopic; about?: string }) {
  const s = await getSiteSettings();
  const href = whatsappLink(s, topic, about);
  if (!href) return null;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={`wa-float ${topic ? "wa-float-page" : "wa-float-general"}`} aria-label={`Chat with ${s.brandName}`}>
      <WhatsAppIcon className="size-8" />
    </a>
  );
}
