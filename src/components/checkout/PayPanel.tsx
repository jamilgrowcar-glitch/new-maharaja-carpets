"use client";

import Script from "next/script";
import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import { FlaskConical, Lock } from "lucide-react";
import {
  beginRazorpayPaymentAction, confirmRazorpayPaymentAction, reportRazorpayFailureAction, testGatewayPayAction, type CheckoutState,
} from "@/actions/checkout";
import { FormMessage } from "@/components/forms/Field";

type Props = {
  number: string;
  token: string;
  amountLabel: string;
  provider: "razorpay" | "test_gateway";
  brandName: string;
  prefill: { name: string; email: string; contact: string };
};

type RazorpayResponse = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };
type RazorpayInstance = { open: () => void; on: (event: string, cb: (r: { error?: { description?: string } }) => void) => void };
declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

/** The "Pay" step: Razorpay Checkout, or the built-in test gateway in development. */
export function PayPanel(props: Props) {
  return props.provider === "razorpay" ? <RazorpayPay {...props} /> : <TestGateway {...props} />;
}

function RazorpayPay({ number, token, amountLabel, brandName, prefill }: Props) {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok?: boolean; message?: string } | null>(null);

  async function pay() {
    setBusy(true);
    setMsg(null);
    const start = await beginRazorpayPaymentAction(number, token);
    if (!start.ok) {
      setBusy(false);
      if (start.redirectTo) router.push(start.redirectTo);
      setMsg({ message: start.message });
      return;
    }
    if (!window.Razorpay) {
      setBusy(false);
      setMsg({ message: "The payment window could not load. Check your connection and try again." });
      return;
    }
    const rzp = new window.Razorpay({
      key: start.keyId,
      order_id: start.providerOrderId,
      amount: start.amount,
      currency: "INR",
      name: brandName,
      description: `Order ${number}`,
      prefill,
      theme: { color: getComputedStyle(document.querySelector("[data-design]") ?? document.body).getPropertyValue("--color-forest").trim() || "#315548" },
      handler: async (r: RazorpayResponse) => {
        setMsg({ ok: true, message: "Payment received. Confirming with the bank…" });
        const res = await confirmRazorpayPaymentAction({ number, token, orderId: r.razorpay_order_id, paymentId: r.razorpay_payment_id, signature: r.razorpay_signature });
        if (res.ok && res.redirectTo) router.push(res.redirectTo);
        else {
          setBusy(false);
          setMsg({ message: res.message });
        }
      },
      modal: { ondismiss: () => setBusy(false) },
    });
    rzp.on("payment.failed", (r) => {
      void reportRazorpayFailureAction({ number, token, orderId: start.providerOrderId, reason: r.error?.description ?? "" });
      setMsg({ message: `Payment failed: ${r.error?.description ?? "please try again"}. Nothing was charged.` });
    });
    rzp.open();
  }

  return (
    <div className="space-y-4">
      <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="afterInteractive" onReady={() => setReady(true)} />
      <FormMessage state={msg} />
      <button type="button" onClick={pay} disabled={!ready || busy} className="btn btn-gold h-13 w-full text-base disabled:opacity-60">
        <Lock className="size-4" aria-hidden="true" /> {busy ? "Waiting for payment…" : ready ? `Pay ${amountLabel}` : "Loading secure payment…"}
      </button>
      <p className="text-center text-xs text-stone">UPI, cards, net banking and wallets, through Razorpay.</p>
    </div>
  );
}

function TestGateway({ number, token, amountLabel }: Props) {
  const [state, action, pending] = useActionState<CheckoutState, FormData>(testGatewayPayAction, null);
  return (
    <div className="rounded-card border-2 border-dashed border-gold p-5">
      <p className="flex items-center gap-2 font-semibold text-gold-ink">
        <FlaskConical className="size-5" aria-hidden="true" /> Test payment gateway
      </p>
      <p className="mt-1 text-sm text-stone">
        For trying the shop on this computer. No real money moves. Once Razorpay test keys are added, the real Razorpay test checkout appears here instead.
      </p>
      <div className="mt-4"><FormMessage state={state} /></div>
      <form action={action} className="mt-4 grid gap-3 sm:grid-cols-2">
        <input type="hidden" name="number" value={number} />
        <input type="hidden" name="t" value={token} />
        <button type="submit" name="outcome" value="success" disabled={pending} className="btn btn-gold disabled:opacity-60">
          {pending ? "Processing…" : `Pay ${amountLabel} (test)`}
        </button>
        <button type="submit" name="outcome" value="fail" disabled={pending} className="btn btn-outline disabled:opacity-60">
          Simulate a failed payment
        </button>
      </form>
    </div>
  );
}
