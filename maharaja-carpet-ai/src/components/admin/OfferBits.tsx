import type { OfferStatus } from "@/lib/admin-offers";

export function OfferBadge({ status }: { status: OfferStatus }) {
  return <span className={`inline-flex whitespace-nowrap rounded-pill px-2.5 py-0.5 text-xs font-semibold ${status.live ? "bg-forest text-white" : "bg-ivory-deep text-charcoal"}`}>{status.label}</span>;
}
