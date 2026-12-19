"use client";

import { useActionState } from "react";
import { TicketPercent } from "lucide-react";
import { applyCouponAction, removeCouponAction, type CartActionState } from "@/actions/cart";
import { keepValuesSubmit } from "@/components/forms/Field";
import type { CartCoupon } from "@/lib/cart";

/** Enter a discount code, or see and remove the one in use. Shown in the cart and at checkout. */
export function CouponBox({ coupon }: { coupon: CartCoupon | null }) {
  const [state, action, pending] = useActionState<CartActionState, FormData>(applyCouponAction, null);

  if (coupon) {
    return (
      <div className={`rounded-md border border-dashed p-4 text-sm ${coupon.problem ? "border-gold bg-ivory" : "border-forest/50 bg-forest/5"}`}>
        <div className="flex items-start justify-between gap-3">
          <p className="min-w-0">
            <span className="flex items-center gap-2 font-semibold text-forest-deep">
              <TicketPercent className="size-4 shrink-0" aria-hidden="true" />
              <span className="sr-only">Discount code</span> <span className="break-all">{coupon.code}</span>
            </span>
            <span className="mt-0.5 block text-stone">{coupon.description || coupon.worth}</span>
          </p>
          <form action={removeCouponAction}>
            <button type="submit" className="-my-2 inline-flex min-h-10 items-center font-semibold text-forest underline underline-offset-4 hover:text-red-800" aria-label={`Remove code ${coupon.code}`}>Remove</button>
          </form>
        </div>
        <p role="status" className={`mt-2 ${coupon.problem ? "text-charcoal" : "font-semibold text-forest-deep"}`}>
          {coupon.problem ?? (coupon.freeDelivery ? "Delivery is free with this code." : "Applied to your order.")}
        </p>
      </div>
    );
  }

  return (
    // noValidate: the server answers with a clear message
    <form action={action} onSubmit={keepValuesSubmit(action)} noValidate>
      <label htmlFor="coupon-code" className="field-label">Discount code</label>
      <div className="flex gap-2">
        <input
          id="coupon-code"
          name="code"
          className="input min-w-0 flex-1 uppercase placeholder:normal-case"
          maxLength={40}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          placeholder="Enter code"
          aria-invalid={state && !state.ok ? true : undefined}
          aria-describedby={state && !state.ok ? "coupon-error" : undefined}
        />
        <button type="submit" disabled={pending} className="btn btn-outline btn-sm min-h-[2.6rem] disabled:opacity-60">{pending ? "Checking…" : "Apply"}</button>
      </div>
      {state && !state.ok && <p id="coupon-error" role="alert" className="field-error">{state.message}</p>}
    </form>
  );
}
