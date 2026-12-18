import "server-only";
import { captureEnquiry } from "@/lib/ai/leads";
import { randomBytes } from "node:crypto";
import { sameToken } from "@/lib/signatures";
import { db } from "@/lib/db";
import { getSiteSettings } from "@/lib/settings";
import { mailConfigured, sendMail, siteUrl } from "@/lib/mail";
import { nextSequence } from "@/lib/orders";
import { formatYmd, isSlotBookable, isYmd, istParts, openDates, parseDays, slotStart, type BookingRules } from "@/lib/booking-dates";
import { BOOKING_NEXT, BOOKING_STATUS_LABEL, VISIT_TYPE_LABEL } from "@/lib/booking-labels";
import { writePhoto } from "@/lib/booking-photos";
import { PROJECT_TYPES, quoteRef } from "@/lib/quote-labels";
import type { Answer } from "@/lib/booking-questions";
import type { AddressInput } from "@/lib/address";
import type { Prisma } from "@/generated/prisma/client";

/**
 * Service bookings.
 *
 * Each slot has a capacity per day (for example, the number of teams). The places taken are
 * counted in BookingSlotUsage and changed with conditional updates inside a transaction, so two
 * customers can never take the last place at the same moment. Cancelling or moving a booking
 * gives its place back.
 */

type Tx = Prisma.TransactionClient;
export class BookingError extends Error {}

export async function bookingRules(): Promise<BookingRules> {
  const s = await getSiteSettings();
  const blackouts = await db.bookingBlackout.findMany({ select: { date: true } });
  return { days: parseDays(s.bookingDays), noticeHours: s.bookingNoticeHours, maxDays: s.bookingMaxDays, blackouts: new Set(blackouts.map((b) => b.date)) };
}

export type DayAvailability = { date: string; label: string; slots: { id: number; label: string; left: number; bookable: boolean }[] };

/** Open dates with each slot's free places, for the booking form. */
export async function availability(now = new Date()): Promise<DayAvailability[]> {
  const rules = await bookingRules();
  const dates = openDates(rules, now);
  if (dates.length === 0) return [];
  const [slots, usage] = await Promise.all([
    db.bookingSlot.findMany({ where: { isActive: true }, orderBy: [{ startMinutes: "asc" }, { sortOrder: "asc" }] }),
    db.bookingSlotUsage.findMany({ where: { date: { gte: dates[0], lte: dates[dates.length - 1] } } }),
  ]);
  const used = new Map(usage.map((u) => [`${u.date}|${u.slotId}`, u.used]));
  return dates
    .map((date) => ({
      date,
      label: formatYmd(date, { year: false }),
      slots: slots.map((s) => {
        const left = Math.max(0, s.capacity - (used.get(`${date}|${s.id}`) ?? 0));
        return { id: s.id, label: s.label, left, bookable: left > 0 && isSlotBookable(date, s.startMinutes, rules, now) };
      }),
    }))
    .filter((d) => d.slots.some((s) => s.bookable));
}

/** Takes one place in a slot. Returns false when it is full (unless `force`, for staff overrides). */
async function takePlace(tx: Tx, date: string, slot: { id: number; capacity: number }, force = false) {
  await tx.bookingSlotUsage.upsert({ where: { date_slotId: { date, slotId: slot.id } }, create: { date, slotId: slot.id, used: 0 }, update: {} });
  const r = await tx.bookingSlotUsage.updateMany({
    where: { date, slotId: slot.id, ...(force ? {} : { used: { lt: slot.capacity } }) },
    data: { used: { increment: 1 } },
  });
  return r.count === 1;
}

async function releasePlace(tx: Tx, date: string, slotId: number | null) {
  if (!slotId) return;
  await tx.bookingSlotUsage.updateMany({ where: { date, slotId, used: { gt: 0 } }, data: { used: { decrement: 1 } } });
}

export function canViewBooking(b: { userId: number | null; accessToken: string; assignedToId?: number | null }, who: { customerId?: number | null; token?: string | null; staffAll?: boolean; staffId?: number | null }) {
  if (who.staffAll) return true;
  if (who.staffId && b.assignedToId === who.staffId) return true;
  if (who.customerId && b.userId === who.customerId) return true;
  return sameToken(b.accessToken, who.token);
}

export const bookingLink = (b: { number: string; accessToken: string }) => `/booking/${b.number}?t=${b.accessToken}`;

const whenText = (b: { date: string; slotLabel: string }) => `${formatYmd(b.date, { long: true })}, ${b.slotLabel}`;

/** Emails the customer. Records an event only when the email really went out. */
async function tellCustomer(b: { id: number; status: string; email: string; customerName: string; number: string; accessToken: string }, subject: string, body: string) {
  const { brandName } = await getSiteSettings();
  const r = await sendMail(b.email, `${brandName}: ${subject}`, `Hello ${b.customerName},\n\n${body}\n\nSee your booking:\n${siteUrl(bookingLink(b))}\n`);
  if (r.sent) await db.bookingEvent.create({ data: { bookingId: b.id, status: b.status, note: `Email sent to ${b.email}: ${subject}.` } });
}

// ── Creating ────────────────────────────────────────────────

export type NewBooking = {
  serviceId: number;
  date: string;
  slotId: number;
  userId: number | null;
  contact: { name: string; email: string; phone: string };
  address: AddressInput;
  answers: Answer[];
  note: string;
  photos: { data: Buffer; width: number; height: number }[];
};

export async function createBooking(input: NewBooking, now = new Date()) {
  const service = await db.service.findFirst({ where: { id: input.serviceId, isActive: true, category: { isActive: true } }, include: { category: true } });
  if (!service) throw new BookingError("That service is not available for booking. Please choose another.");
  const slot = await db.bookingSlot.findFirst({ where: { id: input.slotId, isActive: true } });
  if (!slot) throw new BookingError("That time slot is no longer offered. Please choose another.");
  const rules = await bookingRules();
  if (!isSlotBookable(input.date, slot.startMinutes, rules, now)) throw new BookingError("That date and time can no longer be booked. Please choose another.");

  const booking = await db.$transaction(async (tx) => {
    if (!(await takePlace(tx, input.date, slot))) throw new BookingError(`Sorry, ${slot.label} on ${formatYmd(input.date)} has just been fully booked. Please choose another time.`);
    const seq = await nextSequence(tx, "booking");
    const b = await tx.booking.create({
      data: {
        number: `BK-${100000 + seq}`,
        accessToken: randomBytes(24).toString("base64url"),
        userId: input.userId,
        serviceId: service.id,
        serviceName: service.name,
        categoryName: service.category.name,
        division: service.category.division,
        visitType: service.bookingMode === "quote" ? "inspection" : "service",
        date: input.date,
        slotId: slot.id,
        slotLabel: slot.label,
        slotStartMinutes: slot.startMinutes,
        customerName: input.contact.name,
        email: input.contact.email,
        phone: input.contact.phone,
        addrLine1: input.address.line1,
        addrLine2: input.address.line2 ?? "",
        addrLandmark: input.address.landmark ?? "",
        addrCity: input.address.city,
        addrState: input.address.state,
        addrPincode: input.address.pincode,
        details: JSON.stringify(input.answers),
        customerNote: input.note,
      },
    });
    await tx.bookingEvent.create({ data: { bookingId: b.id, status: "requested", note: `Booking requested for ${whenText(b)}.` } });
    return b;
  });

  // Photos are written after the booking exists; a failed write does not lose the booking.
  for (const p of input.photos) {
    try {
      const fileName = await writePhoto(booking.id, p);
      await db.bookingPhoto.create({ data: { bookingId: booking.id, fileName, width: p.width, height: p.height, sizeBytes: p.data.length, uploadedBy: "customer" } });
    } catch (e) {
      console.error(`Booking ${booking.number}: a photo could not be saved`, e);
    }
  }

  // AI copy: every website booking also lands in the CRM as a lead (never stops the booking if it fails).
  await captureEnquiry({ name: booking.customerName, phone: booking.phone, email: booking.email, source: "website_booking", interest: booking.serviceName, city: booking.addrCity, bookingId: booking.id, userId: booking.userId });
  await tellCustomer(
    booking,
    `booking ${booking.number} received`,
    `We have received your booking request:\n${booking.serviceName} (${VISIT_TYPE_LABEL[booking.visitType]})\n${whenText(booking)}\n\nWe will call you to confirm it.`,
  );
  const settings = await getSiteSettings();
  if (settings.email && mailConfigured()) {
    await sendMail(settings.email, `New booking ${booking.number}: ${booking.serviceName}`, `${booking.customerName}, ${booking.phone}\n${whenText(booking)}\n${booking.addrCity}\n\n${siteUrl(`/admin/bookings/${booking.id}`)}`);
  }
  return booking;
}

// ── Changing ────────────────────────────────────────────────

/** Moves a booking to another date or slot. Customers' changes need confirming again. */
export async function rescheduleBooking(id: number, to: { date: string; slotId: number }, by: { staffId?: number; force?: boolean; note?: string }, now = new Date()) {
  const b = await db.booking.findUnique({ where: { id } });
  if (!b) throw new BookingError("Booking not found.");
  if (!["requested", "confirmed"].includes(b.status)) throw new BookingError(`A booking that is “${BOOKING_STATUS_LABEL[b.status]}” cannot be moved.`);
  const slot = await db.bookingSlot.findUnique({ where: { id: to.slotId } });
  if (!slot || (!slot.isActive && !by.staffId)) throw new BookingError("Choose a time slot.");
  if (!isYmd(to.date)) throw new BookingError("Choose a date.");
  if (by.staffId) {
    if (to.date < istParts(now).ymd) throw new BookingError("Choose today or a later date.");
  } else {
    if (!isSlotBookable(to.date, slot.startMinutes, await bookingRules(), now)) throw new BookingError("That date and time can no longer be booked. Please choose another.");
    if (slotStart(b.date, b.slotStartMinutes).getTime() <= now.getTime()) throw new BookingError("This booking has already started. Please contact us to change it.");
  }
  if (b.date === to.date && b.slotId === slot.id) throw new BookingError("That is the current date and time.");

  const updated = await db.$transaction(async (tx) => {
    if (!(await takePlace(tx, to.date, slot, by.force))) throw new BookingError(`${slot.label} on ${formatYmd(to.date)} is fully booked.${by.staffId ? " Tick “book even if full” to add it anyway." : " Please choose another time."}`);
    await releasePlace(tx, b.date, b.slotId);
    const status = by.staffId ? b.status : "requested";
    // Moved only if nobody changed it in the meantime, so the old place is never given back twice.
    const same = await tx.booking.updateMany({ where: { id, date: b.date, slotId: b.slotId, status: b.status }, data: { status } });
    if (same.count === 0) throw new BookingError("This booking was just changed. Please reload the page.");
    const u = await tx.booking.update({ where: { id }, data: { date: to.date, slotId: slot.id, slotLabel: slot.label, slotStartMinutes: slot.startMinutes, status } });
    const who = by.staffId ? "by our team" : "by the customer";
    await tx.bookingEvent.create({
      data: { bookingId: id, status, byUserId: by.staffId ?? null, note: `Moved ${who} from ${whenText(b)} to ${whenText(u)}.${!by.staffId && b.status === "confirmed" ? " Waiting for confirmation again." : ""}${by.note ? ` ${by.note}` : ""}` },
    });
    return u;
  });
  await tellCustomer(updated, `booking ${b.number} moved`, `Your booking for ${b.serviceName} is now on ${whenText(updated)}.${updated.status === "requested" ? "\nWe will call you to confirm the new time." : ""}`);
  return updated;
}

/** Staff status changes (confirm, start, complete). Technicians may only start or complete their own jobs. */
export async function setBookingStatus(id: number, to: string, by: { staffId: number; note?: string; onlyAssigned?: boolean }) {
  const b = await db.booking.findUnique({ where: { id } });
  if (!b) throw new BookingError("Booking not found.");
  if (by.onlyAssigned && (b.assignedToId !== by.staffId || to === "confirmed")) throw new BookingError("You can only update jobs assigned to you.");
  if (!(BOOKING_NEXT[b.status] ?? []).includes(to)) throw new BookingError(`A booking that is “${BOOKING_STATUS_LABEL[b.status]}” cannot be moved to “${BOOKING_STATUS_LABEL[to] ?? to}”.`);
  const now = new Date();
  const u = await db.booking.update({
    where: { id },
    data: { status: to, ...(to === "confirmed" ? { confirmedAt: now } : to === "in_progress" ? { startedAt: now } : to === "completed" ? { completedAt: now } : {}) },
  });
  await db.bookingEvent.create({ data: { bookingId: id, status: to, byUserId: by.staffId, note: [`${BOOKING_STATUS_LABEL[to]}.`, by.note].filter(Boolean).join(" ") } });
  if (to === "confirmed") await tellCustomer(u, `booking ${b.number} confirmed`, `Your booking is confirmed:\n${b.serviceName}\n${whenText(b)}${by.note ? `\n\n${by.note}` : ""}`);
  if (to === "completed") await tellCustomer(u, `booking ${b.number} completed`, `Our work for ${b.serviceName} is complete. Thank you for choosing us.`);
  return u;
}

/** Cancels a booking and gives its slot place back. */
export async function cancelBooking(id: number, by: { staffId?: number; customer?: boolean; reason: string }, now = new Date()) {
  const b = await db.booking.findUnique({ where: { id } });
  if (!b) throw new BookingError("Booking not found.");
  if (!["requested", "confirmed"].includes(b.status) && !(by.staffId && b.status === "in_progress")) {
    throw new BookingError(`A booking that is “${BOOKING_STATUS_LABEL[b.status]}” cannot be cancelled.`);
  }
  if (by.customer && slotStart(b.date, b.slotStartMinutes).getTime() <= now.getTime()) throw new BookingError("This booking has already started. Please contact us.");
  const u = await db.$transaction(async (tx) => {
    const r = await tx.booking.updateMany({ where: { id, status: b.status }, data: { status: "cancelled", cancelledAt: now, cancelReason: by.reason } });
    if (r.count === 0) throw new BookingError("This booking was just changed. Please reload the page.");
    await releasePlace(tx, b.date, b.slotId);
    await tx.bookingEvent.create({
      data: { bookingId: id, status: "cancelled", byUserId: by.staffId ?? null, note: `Cancelled ${by.customer ? "by the customer" : "by our team"}${by.reason ? `: ${by.reason}` : "."}` },
    });
    return tx.booking.findUniqueOrThrow({ where: { id } });
  });
  await tellCustomer(u, `booking ${b.number} cancelled`, `Your booking for ${b.serviceName} on ${whenText(b)} has been cancelled.${by.reason && !by.customer ? `\nReason: ${by.reason}` : ""}`);
  return u;
}

/**
 * Schedules work from an approved quotation as a confirmed job (staff only; the time has been agreed
 * with the customer). A request can have several jobs, e.g. one per day of installation.
 */
export async function createJobFromQuote(
  requestId: number,
  input: { date: string; slotId: number; title: string; assigneeId: number | null; note: string; force: boolean },
  by: { staffId: number },
) {
  const r = await db.quoteRequest.findUnique({
    where: { id: requestId },
    include: { quotations: { where: { status: "approved" }, include: { items: { orderBy: { sortOrder: "asc" } } }, orderBy: { version: "desc" }, take: 1 } },
  });
  if (!r) throw new BookingError("Quotation request not found.");
  const q = r.quotations[0];
  if (!q) throw new BookingError("There is no approved quotation to schedule.");
  if (!isYmd(input.date) || input.date < istParts(new Date()).ymd) throw new BookingError("Choose today or a later date.");
  const slot = await db.bookingSlot.findUnique({ where: { id: input.slotId } });
  if (!slot) throw new BookingError("Choose a time slot.");
  if (input.assigneeId && !(await db.user.findFirst({ where: { id: input.assigneeId, kind: "staff", isActive: true }, select: { id: true } }))) {
    throw new BookingError("Choose an active staff member.");
  }
  const type = PROJECT_TYPES[r.projectType];
  const ref = quoteRef(r.number, q.version);
  const answers = q.items.map((it) => ({ label: it.description, value: `${Number.isInteger(it.quantity) ? it.quantity : it.quantity.toFixed(2)} ${it.unit}${it.details ? `: ${it.details}` : ""}` }));

  const booking = await db.$transaction(async (tx) => {
    if (!(await takePlace(tx, input.date, slot, input.force))) throw new BookingError(`${slot.label} on ${formatYmd(input.date)} is fully booked. Tick “book even if full” to add it anyway.`);
    const seq = await nextSequence(tx, "booking");
    const now = new Date();
    const b = await tx.booking.create({
      data: {
        number: `BK-${100000 + seq}`,
        accessToken: randomBytes(24).toString("base64url"),
        userId: r.userId,
        serviceName: input.title || q.title || type?.label || "Project work",
        categoryName: type?.label ?? "Project",
        division: type?.division ?? "interiors",
        visitType: "project",
        date: input.date,
        slotId: slot.id,
        slotLabel: slot.label,
        slotStartMinutes: slot.startMinutes,
        status: "confirmed",
        confirmedAt: now,
        customerName: r.customerName,
        email: r.email,
        phone: r.phone,
        addrLine1: r.siteLine1,
        addrLine2: r.siteLine2,
        addrLandmark: r.siteLandmark,
        addrCity: r.siteCity,
        addrState: r.siteState,
        addrPincode: r.sitePincode,
        details: JSON.stringify(answers),
        customerNote: input.note,
        adminNote: `From quotation ${ref}.`,
        assignedToId: input.assigneeId,
        quoteRequestId: r.id,
      },
    });
    await tx.bookingEvent.create({ data: { bookingId: b.id, status: "confirmed", byUserId: by.staffId, note: `Work scheduled for ${whenText(b)} from quotation ${ref}.` } });
    await tx.quoteRequest.update({ where: { id: r.id }, data: { status: "converted" } });
    await tx.quoteEvent.create({ data: { requestId: r.id, status: "converted", byUserId: by.staffId, note: `Work scheduled: booking ${b.number}, ${whenText(b)}.` } });
    return b;
  });
  await tellCustomer(booking, `work scheduled: ${booking.number}`, `We have scheduled the work from your approved quotation ${ref}:\n${booking.serviceName}\n${whenText(booking)}${input.note ? `\n\n${input.note}` : ""}`);
  return booking;
}

export async function assignBooking(id: number, assigneeId: number | null, by: { staffId: number }) {
  const b = await db.booking.findUnique({ where: { id } });
  if (!b) throw new BookingError("Booking not found.");
  let name = "nobody";
  if (assigneeId) {
    const u = await db.user.findFirst({ where: { id: assigneeId, kind: "staff", isActive: true }, select: { name: true } });
    if (!u) throw new BookingError("Choose an active staff member.");
    name = u.name;
  }
  await db.booking.update({ where: { id }, data: { assignedToId: assigneeId } });
  // Kept in the staff note area of history only: customers see the timeline without staff names.
  await db.bookingEvent.create({ data: { bookingId: id, status: b.status, byUserId: by.staffId, note: `[staff] Assigned to ${name}.` } });
}
