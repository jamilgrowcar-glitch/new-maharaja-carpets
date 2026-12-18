/** Pre-filled WhatsApp messages for each kind of enquiry. {brand} is the business name, {about} what the visitor was looking at. */
export const whatsappMessages = {
  general: "Hello {brand}, I visited your website and would like to know more about your products and services. Please assist me.",
  product: "Hello {brand}, I visited your website and would like to know more about this product: {about}. Please assist me.",
  range: "Hello {brand}, I visited your website and would like to know more about this range: {about}. Please assist me.",
  service: "Hello {brand}, I visited your website and would like to know more about this service: {about}. Please assist me.",
  project: "Hello {brand}, I saw this project on your website and would like similar work: {about}. Please assist me.",
  offer: "Hello {brand}, I visited your website and would like to know more about this offer: {about}. Please assist me.",
  bulk: "Hello {brand}, I would like a quotation for a bulk order.",
  booking: "Hello {brand}, I would like to book a service.",
  myBooking: "Hello {brand}, I have a question about my booking.",
  quote: "Hello {brand}, I would like to request a quotation.",
  order: "Hello {brand}, I need help with my order.",
} as const;

export type WhatsAppTopic = keyof typeof whatsappMessages;

/**
 * Builds a click-to-chat link. Returns null when no business number is configured,
 * so the site never shows a WhatsApp button that leads nowhere.
 */
export function whatsappLink(business: { whatsappNumber: string; brandName: string }, topic: WhatsAppTopic = "general", extra?: string) {
  const digits = business.whatsappNumber.replace(/\D/g, "");
  if (digits.length < 10) return null;
  const message: string = whatsappMessages[topic];
  const named = message.includes("{about}");
  const text = (named ? (extra ? message : whatsappMessages.general) : [message, extra].filter(Boolean).join(" "))
    .replace("{brand}", () => business.brandName)
    .replace("{about}", () => extra ?? "");
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

/** Link for staff to start a WhatsApp chat with a customer (adds India's 91 to 10-digit numbers). */
export function whatsappHref(phone: string, text: string) {
  const d = phone.replace(/\D/g, "");
  return `https://wa.me/${d.length === 10 ? `91${d}` : d}?text=${encodeURIComponent(text)}`;
}

/** Builds a tel: link, adding India's +91 to 10-digit numbers. */
export function telHref(raw: string) {
  const d = raw.replace(/\D/g, "");
  return `tel:+${d.length === 10 ? `91${d}` : d}`;
}

/** Formats 919876543210 as +91 9876543210 for display. */
export function formatIndianPhone(raw: string) {
  const d = raw.replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("91")) return `+91 ${d.slice(2)}`;
  if (d.length === 10) return `+91 ${d}`;
  return raw;
}
