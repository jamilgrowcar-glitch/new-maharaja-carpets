"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Check, Copy } from "lucide-react";
import { applyCouponAction, type CartActionState } from "@/actions/cart";
import { keepValuesSubmit } from "@/components/forms/Field";
import type { PublicCode } from "@/lib/campaigns";

/** The campaign's discount code: what it gives, its conditions, and one tap to use or copy it. */
export function CodeTicket({ code }: { code: PublicCode }) {
  const [state, action, pending] = useActionState<CartActionState, FormData>(applyCouponAction, null);
  const [copied, setCopied] = useState("");

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code.code);
      setCopied("Code copied.");
    } catch {
      setCopied("Copying is not allowed in this browser. Please type the code instead.");
    }
  };

  return (
    <section aria-labelledby="code-title" className="rounded-card border border-ivory-deep bg-white">
      <div className="p-7">
        <h2 id="code-title" className="text-3xl">{code.worth}</h2>
        {code.description && <p className="mt-2 text-stone">{code.description}</p>}
        {code.terms.length > 0 && (
          <ul className="mt-4 list-disc space-y-1 pl-5 text-sm text-stone marker:text-gold">
            {code.terms.map((t) => <li key={t}>{t}</li>)}
          </ul>
        )}
      </div>
      <div className="border-t border-dashed border-gold p-7">
        <p className="text-sm text-stone">Your code</p>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <p className="break-all text-2xl font-bold tracking-wide text-forest-deep">{code.code}</p>
          <button type="button" onClick={copy} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-forest hover:underline underline-offset-4">
            {copied === "Code copied." ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />} Copy<span className="sr-only"> the code</span>
          </button>
        </div>
        <p role="status" className="text-sm text-stone empty:hidden">{copied}</p>
        <form action={action} onSubmit={keepValuesSubmit(action)} className="mt-4">
          <input type="hidden" name="code" value={code.code} />
          <button type="submit" disabled={pending} className="btn btn-gold w-full disabled:opacity-60">{pending ? "Adding…" : "Use this code in my cart"}</button>
        </form>
        {state && (
          <p role={state.ok ? "status" : "alert"} className={`mt-3 text-sm ${state.ok ? "text-ok" : "text-red-800"}`}>
            {state.message} {state.ok && <Link href="/cart" className="font-semibold text-forest underline underline-offset-4">Go to cart</Link>}
          </p>
        )}
        <p className="mt-4 text-xs text-stone">For products bought online. One code per order.</p>
      </div>
    </section>
  );
}
