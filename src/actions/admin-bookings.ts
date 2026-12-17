"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { can, requireStaff, type StaffUser } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { assignBooking, BookingError, cancelBooking, rescheduleBooking, setBookingStatus } from "@/lib/bookings";
import { isYmd, parseTime, formatYmd } from "@/lib/booking-dates";
import { BOOKING_STATUS_LABEL } from "@/lib/booking-labels";
import { MAX_BOOKING_PHOTOS, PhotoError, photoFiles, preparePhotos, writePhoto } from "@/lib/booking-photos";

export type AdminBookingState = { ok?: boolean; message?: string; fieldErrors?: Record<string, string> } | null;

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

/** Staff who may act on this booking: everyone with bookings.edit, or the assigned technician. */
async function staffFor(bookingId: number) {
  const staff = await requireStaff();
  const b = await db.booking.findUnique({ where: { id: bookingId } });
  if (!b) return { staff, b: null, full: false };
  const full = can(staff, "bookings.edit");
  const mine = can(staff, "bookings.assigned") && b.assignedToId === staff.id;
  if (!full && !mine) redirect("/admin?denied=1");
  return { staff, b, full };
}

const done = (id: number) => {
  revalidatePath(`/admin/bookings/${id}`);
  revalidatePath("/admin/bookings");
};

async function run(fn: () => Promise<unknown>, ok: string): Promise<AdminBookingState> {
  try {
    await fn();
  } catch (e) {
    if (e instanceof BookingError || e instanceof PhotoError) return { message: e.message };
    throw e;
  }
  return { ok: true, message: ok };
}

export async function bookingStatusAction(_p: AdminBookingState, fd: FormData): Promise<AdminBookingState> {
  const id = Number(fd.get("bookingId"));
  const { staff, b, full } = await staffFor(id);
  if (!b) return { message: "Booking not found." };
  const to = str(fd, "status");
  const r = await run(() => setBookingStatus(id, to, { staffId: staff.id, note: str(fd, "note").slice(0, 500), onlyAssigned: !full }), `Booking is now “${BOOKING_STATUS_LABEL[to]}”.`);
  if (r?.ok) await logActivity(staff.id, "update", "Booking", id, `Booking ${b.number}: ${BOOKING_STATUS_LABEL[b.status]} → ${BOOKING_STATUS_LABEL[to]}`);
  done(id);
  return r;
}

export async function bookingCancelAction(_p: AdminBookingState, fd: FormData): Promise<AdminBookingState> {
  const id = Number(fd.get("bookingId"));
  const staff = await requireStaff("bookings.edit");
  const reason = str(fd, "reason").slice(0, 300);
  if (reason.length < 3) return { message: "Please give a reason (the customer sees it).", fieldErrors: { reason: "Required" } };
  const r = await run(() => cancelBooking(id, { staffId: staff.id, reason }), "Booking cancelled. Its time slot is free again.");
  if (r?.ok) await logActivity(staff.id, "cancel", "Booking", id, `Cancelled booking: ${reason}`);
  done(id);
  return r;
}

export async function bookingRescheduleAction(_p: AdminBookingState, fd: FormData): Promise<AdminBookingState> {
  const id = Number(fd.get("bookingId"));
  const staff = await requireStaff("bookings.edit");
  const date = str(fd, "date");
  const slotId = Number(fd.get("slotId"));
  if (!isYmd(date) || !slotId) return { message: "Choose a date and a slot.", fieldErrors: { date: !isYmd(date) ? "Choose a date" : "", slotId: !slotId ? "Choose a slot" : "" } };
  const r = await run(
    () => rescheduleBooking(id, { date, slotId }, { staffId: staff.id, force: fd.get("force") === "on", note: str(fd, "note").slice(0, 300) }),
    `Moved to ${formatYmd(date)}.`,
  );
  if (r?.ok) await logActivity(staff.id, "update", "Booking", id, `Rescheduled booking to ${date}`);
  done(id);
  return r;
}

export async function bookingAssignAction(_p: AdminBookingState, fd: FormData): Promise<AdminBookingState> {
  const id = Number(fd.get("bookingId"));
  const staff = await requireStaff("bookings.edit");
  const to = Number(fd.get("assignedToId")) || null;
  const r = await run(() => assignBooking(id, to, { staffId: staff.id }), to ? "Assigned." : "Unassigned.");
  done(id);
  return r;
}

export async function bookingNoteAction(_p: AdminBookingState, fd: FormData): Promise<AdminBookingState> {
  const id = Number(fd.get("bookingId"));
  const { b } = await staffFor(id);
  if (!b) return { message: "Booking not found." };
  await db.booking.update({ where: { id }, data: { adminNote: str(fd, "adminNote").slice(0, 2000) } });
  done(id);
  return { ok: true, message: "Note saved." };
}

export async function bookingStaffPhotosAction(_p: AdminBookingState, fd: FormData): Promise<AdminBookingState> {
  const id = Number(fd.get("bookingId"));
  const { b } = await staffFor(id);
  if (!b) return { message: "Booking not found." };
  const files = photoFiles(fd);
  if (!files.length) return { message: "Choose at least one photo." };
  const have = await db.bookingPhoto.count({ where: { bookingId: id, uploadedBy: "staff" } });
  const r = await run(async () => {
    const photos = await preparePhotos(files, MAX_BOOKING_PHOTOS * 2 - have);
    for (const p of photos) {
      const fileName = await writePhoto(id, p);
      await db.bookingPhoto.create({ data: { bookingId: id, fileName, width: p.width, height: p.height, sizeBytes: p.data.length, uploadedBy: "staff" } });
    }
  }, "Photos added. The customer can see them on their booking page.");
  done(id);
  return r;
}

// ── Slots, days and closures ────────────────────────────────

async function settingsStaff(): Promise<StaffUser> {
  return requireStaff("bookings.edit");
}

export async function saveSlotAction(_p: AdminBookingState, fd: FormData): Promise<AdminBookingState> {
  const staff = await settingsStaff();
  const id = Number(fd.get("id")) || null;
  const start = parseTime(str(fd, "start"));
  const end = parseTime(str(fd, "end"));
  const capacity = Number(fd.get("capacity"));
  const errors: Record<string, string> = {};
  if (start == null) errors.start = "Enter a start time";
  if (end == null) errors.end = "Enter an end time";
  if (start != null && end != null && end <= start) errors.end = "End must be after start";
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 100) errors.capacity = "1 to 100";
  const label = str(fd, "label").slice(0, 40);
  if (label.length < 2) errors.label = "Enter a label, e.g. 9 am – 12 pm";
  if (Object.keys(errors).length) return { message: "Please correct the highlighted fields.", fieldErrors: errors };
  const data = { label, startMinutes: start!, endMinutes: end!, capacity, isActive: fd.get("isActive") === "on" };
  if (id) await db.bookingSlot.update({ where: { id }, data });
  else await db.bookingSlot.create({ data: { ...data, sortOrder: (await db.bookingSlot.count()) + 1 } });
  await logActivity(staff.id, id ? "update" : "create", "BookingSlot", id ?? "new",`${id ? "Updated" : "Added"} booking slot ${label} (${capacity} per day${data.isActive ? "" : ", off"})`);
  revalidatePath("/admin/bookings/slots");
  revalidatePath("/book-a-service");
  return { ok: true, message: id ? "Slot saved." : "Slot added." };
}

export async function deleteSlotAction(fd: FormData) {
  const staff = await settingsStaff();
  const id = Number(fd.get("id"));
  const used = await db.booking.count({ where: { slotId: id } });
  // A slot with bookings is switched off instead of deleted, so those bookings keep their link.
  if (used) await db.bookingSlot.update({ where: { id }, data: { isActive: false } });
  else await db.bookingSlot.delete({ where: { id } });
  await logActivity(staff.id, "delete", "BookingSlot", id, used ? "Switched off a booking slot (it has bookings)" : "Deleted a booking slot");
  revalidatePath("/admin/bookings/slots");
  revalidatePath("/book-a-service");
}

export async function saveBookingRulesAction(_p: AdminBookingState, fd: FormData): Promise<AdminBookingState> {
  const staff = await settingsStaff();
  const days = fd.getAll("days").map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n <= 6);
  const notice = Number(fd.get("noticeHours"));
  const maxDays = Number(fd.get("maxDays"));
  const errors: Record<string, string> = {};
  if (days.length === 0) errors.days = "Choose at least one day";
  if (!Number.isInteger(notice) || notice < 0 || notice > 720) errors.noticeHours = "0 to 720 hours";
  if (!Number.isInteger(maxDays) || maxDays < 1 || maxDays > 365) errors.maxDays = "1 to 365 days";
  if (Object.keys(errors).length) return { message: "Please correct the highlighted fields.", fieldErrors: errors };
  await db.siteSetting.update({ where: { id: 1 }, data: { bookingDays: [...new Set(days)].sort().join(","), bookingNoticeHours: notice, bookingMaxDays: maxDays } });
  await logActivity(staff.id, "update", "Settings", 1, `Booking days and notice changed`);
  revalidatePath("/", "layout");
  return { ok: true, message: "Saved." };
}

export async function addBlackoutAction(_p: AdminBookingState, fd: FormData): Promise<AdminBookingState> {
  const staff = await settingsStaff();
  const date = str(fd, "date");
  if (!isYmd(date)) return { message: "Choose a date.", fieldErrors: { date: "Choose a date" } };
  const reason = str(fd, "reason").slice(0, 100);
  await db.bookingBlackout.upsert({ where: { date }, create: { date, reason }, update: { reason } });
  const affected = await db.booking.count({ where: { date, status: { in: ["requested", "confirmed"] } } });
  await logActivity(staff.id, "create", "BookingBlackout", date,`Closed ${date} for bookings${reason ? `: ${reason}` : ""}`);
  revalidatePath("/admin/bookings/slots");
  revalidatePath("/book-a-service");
  return {
    ok: true,
    message: affected
      ? `${formatYmd(date)} is closed for new bookings. ${affected} existing ${affected === 1 ? "booking is" : "bookings are"} still on that day; move or cancel ${affected === 1 ? "it" : "them"} in Bookings.`
      : `${formatYmd(date)} is closed for new bookings.`,
  };
}

export async function removeBlackoutAction(fd: FormData) {
  const staff = await settingsStaff();
  const id = Number(fd.get("id"));
  await db.bookingBlackout.delete({ where: { id } }).catch(() => null);
  await logActivity(staff.id, "delete", "BookingBlackout", id, "Re-opened a closed day for bookings");
  revalidatePath("/admin/bookings/slots");
  revalidatePath("/book-a-service");
}
