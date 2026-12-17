"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requestMeta, takeTurn } from "@/lib/auth";
import { getCurrentCustomer } from "@/lib/customer-auth";
import { addressFromForm, addressSchema, fieldErrorsOf, type AddressInput } from "@/lib/address";
import { normaliseMobile } from "@/lib/india";
import { questionsFor, readAnswers } from "@/lib/booking-questions";
import { BookingError, bookingLink, cancelBooking, canViewBooking, createBooking, rescheduleBooking } from "@/lib/bookings";
import { MAX_BOOKING_PHOTOS, PhotoError, photoFiles, preparePhotos, writePhoto } from "@/lib/booking-photos";

export type BookingFormState = { ok?: boolean; message?: string; fieldErrors?: Record<string, string> } | null;

const contactSchema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(80),
  email: z.string().trim().toLowerCase().email("Enter a valid email address").max(200),
  phone: z.string().trim().transform((v, ctx) => {
    const m = normaliseMobile(v);
    if (!m) ctx.addIssue({ code: "custom", message: "Enter a 10-digit Indian mobile number" });
    return m ?? "";
  }),
});

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "");

/** "Request booking": checks everything on the server, takes a place in the slot and saves the photos. */
export async function createBookingAction(_prev: BookingFormState, fd: FormData): Promise<BookingFormState> {
  const customer = await getCurrentCustomer();
  const errors: Record<string, string> = {};

  const serviceId = Number(fd.get("serviceId"));
  const service = serviceId ? await db.service.findFirst({ where: { id: serviceId, isActive: true }, include: { category: true } }) : null;
  if (!service) errors.serviceId = "Choose a service";

  const date = str(fd, "date");
  const slotId = Number(fd.get("slotId"));
  if (!date || !slotId) errors.slot = "Choose a date and time";

  const contact = contactSchema.safeParse({ name: str(fd, "contactName"), email: customer?.email ?? str(fd, "contactEmail"), phone: str(fd, "contactPhone") });
  if (!contact.success) for (const [k, v] of Object.entries(fieldErrorsOf(contact.error))) errors[`contact${k[0].toUpperCase()}${k.slice(1)}`] = v;

  let address: AddressInput | null = null;
  const savedId = Number(fd.get("savedAddressId")) || null;
  if (customer && savedId) {
    const saved = await db.address.findFirst({ where: { id: savedId, userId: customer.id } });
    const parsed = saved ? addressSchema.safeParse(saved) : null;
    if (!parsed?.success) return { message: "That saved address is incomplete or missing. Please enter the address." };
    address = parsed.data;
  } else {
    const parsed = addressSchema.safeParse(addressFromForm(fd));
    if (parsed.success) address = parsed.data;
    else Object.assign(errors, fieldErrorsOf(parsed.error));
  }

  const { answers, errors: qErrors } = service ? readAnswers(questionsFor(service.category.slug, service.slug), (k) => str(fd, k)) : { answers: [], errors: {} };
  Object.assign(errors, qErrors);
  const note = str(fd, "note").trim().slice(0, 1000);
  if (fd.get("agree") !== "on") errors.agree = "Please confirm";

  if (Object.keys(errors).length || !service || !contact.success || !address) {
    return { message: "Please correct the highlighted fields.", fieldErrors: errors };
  }

  // Slow down automated requests: at most 10 bookings per hour from one connection.
  const { ip } = await requestMeta();
  const turn = await takeTurn("booking", ip);
  if (!turn) return { message: "Too many bookings from this connection. Please call or message us instead." };

  let photos;
  try {
    photos = await preparePhotos(photoFiles(fd), MAX_BOOKING_PHOTOS);
  } catch (e) {
    await turn.giveBack();
    if (e instanceof PhotoError) return { message: e.message, fieldErrors: { photos: e.message } };
    throw e;
  }

  let booking;
  try {
    booking = await createBooking({ serviceId: service.id, date, slotId, userId: customer?.id ?? null, contact: contact.data, address, answers, note, photos });
  } catch (e) {
    await turn.giveBack();
    if (e instanceof BookingError) {
      revalidatePath("/book-a-service");
      return { message: e.message, fieldErrors: { slot: e.message } };
    }
    throw e;
  }

  if (customer && !savedId && fd.get("saveAddress") === "on") {
    const count = await db.address.count({ where: { userId: customer.id } });
    if (count < 10) await db.address.create({ data: { ...address, userId: customer.id, isDefault: count === 0 } });
  }
  redirect(`${bookingLink(booking)}&new=1`);
}

// ── Customer changes to their booking ───────────────────────

async function ownBooking(number: string, token: string) {
  const [b, customer] = await Promise.all([db.booking.findUnique({ where: { number } }), getCurrentCustomer()]);
  if (!b || !canViewBooking(b, { customerId: customer?.id, token })) return null;
  return b;
}

export async function customerCancelBookingAction(_prev: BookingFormState, fd: FormData): Promise<BookingFormState> {
  const b = await ownBooking(str(fd, "number"), str(fd, "t"));
  if (!b) return { message: "Booking not found." };
  try {
    await cancelBooking(b.id, { customer: true, reason: str(fd, "reason").trim().slice(0, 300) });
  } catch (e) {
    if (e instanceof BookingError) return { message: e.message };
    throw e;
  }
  revalidatePath(`/booking/${b.number}`);
  return { ok: true, message: "Your booking has been cancelled." };
}

export async function customerRescheduleBookingAction(_prev: BookingFormState, fd: FormData): Promise<BookingFormState> {
  const b = await ownBooking(str(fd, "number"), str(fd, "t"));
  if (!b) return { message: "Booking not found." };
  const date = str(fd, "date");
  const slotId = Number(fd.get("slotId"));
  if (!date || !slotId) return { message: "Choose a new date and time.", fieldErrors: { slot: "Choose a date and time" } };
  try {
    await rescheduleBooking(b.id, { date, slotId }, {});
  } catch (e) {
    if (e instanceof BookingError) {
      revalidatePath(`/booking/${b.number}`);
      return { message: e.message };
    }
    throw e;
  }
  revalidatePath(`/booking/${b.number}`);
  return { ok: true, message: "Your booking has been moved. We will call you to confirm the new time." };
}

export async function customerAddPhotosAction(_prev: BookingFormState, fd: FormData): Promise<BookingFormState> {
  const b = await ownBooking(str(fd, "number"), str(fd, "t"));
  if (!b) return { message: "Booking not found." };
  if (!["requested", "confirmed"].includes(b.status)) return { message: "Photos can be added until the visit starts." };
  const have = await db.bookingPhoto.count({ where: { bookingId: b.id, uploadedBy: "customer" } });
  const files = photoFiles(fd);
  if (files.length === 0) return { message: "Choose at least one photo." };
  try {
    const photos = await preparePhotos(files, MAX_BOOKING_PHOTOS - have);
    for (const p of photos) {
      const fileName = await writePhoto(b.id, p);
      await db.bookingPhoto.create({ data: { bookingId: b.id, fileName, width: p.width, height: p.height, sizeBytes: p.data.length, uploadedBy: "customer" } });
    }
    await db.bookingEvent.create({ data: { bookingId: b.id, status: b.status, note: `Customer added ${photos.length} ${photos.length === 1 ? "photo" : "photos"}.` } });
  } catch (e) {
    if (e instanceof PhotoError) return { message: e.message };
    throw e;
  }
  revalidatePath(`/booking/${b.number}`);
  return { ok: true, message: "Photos added." };
}
