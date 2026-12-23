/** Booking status names and allowed moves. Safe to use in browser code. */

export const BOOKING_STATUS_LABEL: Record<string, string> = {
  requested: "Awaiting confirmation",
  confirmed: "Confirmed",
  in_progress: "In progress",
  completed: "Completed",
  cancelled: "Cancelled",
};

/** Moves staff can make. Cancelling has its own form (needs a reason). */
export const BOOKING_NEXT: Record<string, string[]> = {
  requested: ["confirmed"],
  confirmed: ["in_progress"],
  in_progress: ["completed"],
};

export const BOOKING_ACTION_LABEL: Record<string, string> = {
  confirmed: "Confirm booking",
  in_progress: "Mark as started (team on site)",
  completed: "Mark as completed",
};

/** Bookings that still hold a place in their slot. */
export const ACTIVE_BOOKING_STATUSES = ["requested", "confirmed", "in_progress"];

export const VISIT_TYPE_LABEL: Record<string, string> = {
  service: "Service visit",
  inspection: "Site visit for inspection and quotation",
  project: "Work from your approved quotation",
};
