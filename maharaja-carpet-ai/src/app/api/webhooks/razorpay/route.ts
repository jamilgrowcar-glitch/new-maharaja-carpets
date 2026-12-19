import { db } from "@/lib/db";
import { hmacHex, signaturesMatch } from "@/lib/payments";
import { markOrderPaid, markPaymentFailed } from "@/lib/orders";

/**
 * Razorpay webhook: Razorpay calls this address directly (server to server) when a payment
 * is captured or fails, so orders are confirmed even if the customer closes the browser.
 *
 * Set up in the Razorpay Dashboard → Webhooks:
 *   URL:    https://YOUR-DOMAIN/api/webhooks/razorpay
 *   Events: payment.captured, payment.failed, order.paid
 *   Secret: the same value as RAZORPAY_WEBHOOK_SECRET in .env
 */

type PaymentEntity = { id: string; order_id: string; amount: number; currency: string; status: string; method?: string; error_description?: string | null };

export async function POST(req: Request) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim();
  if (!secret) return new Response("Webhook secret not configured", { status: 503 });

  const raw = await req.text();
  const signature = req.headers.get("x-razorpay-signature") ?? "";
  if (!signaturesMatch(hmacHex(raw, secret), signature)) return new Response("Invalid signature", { status: 400 });

  let body: { event?: string; payload?: { payment?: { entity?: PaymentEntity } } };
  try {
    body = JSON.parse(raw);
  } catch {
    return new Response("Bad JSON", { status: 400 });
  }
  const event = body.event ?? "";
  const eventId = req.headers.get("x-razorpay-event-id") ?? `${event}:${hmacHex(raw, "dedupe")}`;

  // Each event is processed once, even if Razorpay sends it again.
  const seen = await db.paymentWebhookEvent.findUnique({ where: { eventId } });
  if (seen?.processedAt) return Response.json({ ok: true, duplicate: true });
  const record = seen ?? (await db.paymentWebhookEvent.create({ data: { eventId, event, payload: raw.slice(0, 20000) } }));

  const p = body.payload?.payment?.entity;
  if (p?.order_id) {
    const pay = await db.payment.findUnique({ where: { providerOrderId: p.order_id } });
    if (pay && pay.provider === "razorpay") {
      if ((event === "payment.captured" || event === "order.paid") && p.status === "captured") {
        if (Number(p.amount) === pay.amountPaise && p.currency === "INR") {
          await markOrderPaid(pay.id, { providerPaymentId: p.id, method: p.method, via: "webhook" });
        } else {
          console.warn(`Webhook amount mismatch for ${p.order_id}`);
        }
      } else if (event === "payment.failed") {
        await markPaymentFailed(pay.id, p.error_description || "Payment failed");
      }
    }
  }
  await db.paymentWebhookEvent.update({ where: { id: record.id }, data: { processedAt: new Date() } });
  return Response.json({ ok: true });
}
