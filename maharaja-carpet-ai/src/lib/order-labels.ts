/** Plain-language names for order and payment states (safe to use in any component). */
export const ORDER_STATUS_LABEL: Record<string, string> = {
  pending_payment: "Awaiting payment",
  confirmed: "Confirmed",
  processing: "Being prepared",
  shipped: "Dispatched",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export const PAYMENT_STATUS_LABEL: Record<string, string> = { unpaid: "Not paid", paid: "Paid", failed: "Payment failed", refunded: "Refunded" };

/** Status changes staff can make next, in order of the normal flow. */
export const NEXT_STATUSES: Record<string, string[]> = {
  confirmed: ["processing", "shipped"],
  processing: ["shipped"],
  shipped: ["delivered"],
};
