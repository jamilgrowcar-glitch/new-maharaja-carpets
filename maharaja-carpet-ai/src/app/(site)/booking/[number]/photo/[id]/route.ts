import { db } from "@/lib/db";
import { getCurrentCustomer } from "@/lib/customer-auth";
import { can, getCurrentStaff } from "@/lib/auth";
import { canViewBooking } from "@/lib/bookings";
import { readPhoto } from "@/lib/booking-photos";

/** A booking photo. Only for the booking's customer, someone with its private link, or staff. */
export async function GET(req: Request, { params }: { params: Promise<{ number: string; id: string }> }) {
  const { number, id } = await params;
  const token = new URL(req.url).searchParams.get("t");
  const [photo, customer, staff] = await Promise.all([
    db.bookingPhoto.findFirst({ where: { id: Number(id) || 0, booking: { number } }, include: { booking: true } }),
    getCurrentCustomer(),
    getCurrentStaff(),
  ]);
  const notFound = new Response("Not found", { status: 404 });
  if (!photo) return notFound;
  const allowed = canViewBooking(photo.booking, {
    customerId: customer?.id,
    token,
    staffAll: Boolean(staff && can(staff, "bookings.view")),
    staffId: staff && can(staff, "bookings.assigned") ? staff.id : null,
  });
  if (!allowed) return notFound;
  const data = await readPhoto(photo.bookingId, photo.fileName);
  if (!data) return notFound;
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
