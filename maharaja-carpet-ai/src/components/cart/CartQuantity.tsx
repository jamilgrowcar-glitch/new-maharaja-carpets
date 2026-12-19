"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { updateQuantityAction, type CartActionState } from "@/actions/cart";
import { keepValuesSubmit } from "@/components/forms/Field";

/** Wait this long after the last key press before saving, so "250" is not saved as "2". */
const TYPING_PAUSE_MS = 800;

/**
 * Quantity box for one cart line. It saves by itself shortly after the customer stops typing,
 * or at once on Enter or when they leave the box.
 * The server checks stock; if it refuses, the box goes back to the saved quantity and explains why.
 */
export function CartQuantity({ itemId, quantity, max, label }: { itemId: number; quantity: number; max: number; label: string }) {
  const [state, action, pending] = useActionState<CartActionState, FormData>(updateQuantityAction, null);
  /** What the customer is typing; null = nothing unsaved, show the saved quantity. */
  const [draft, setDraft] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const wasPending = useRef(false);

  useEffect(() => () => clearTimeout(timer.current), []);

  // When a save finishes and nothing newer is being typed, show what the server saved.
  useEffect(() => {
    if (wasPending.current && !pending && timer.current === undefined) setDraft(null);
    wasPending.current = pending;
  }, [pending]);

  const save = () => {
    clearTimeout(timer.current);
    timer.current = undefined;
    // Empty or 0 is not a quantity: go back to the saved one ("Remove" takes an item out).
    if (draft === null) return;
    if (!(Number(draft) >= 1)) return setDraft(null);
    if (Number(draft) === quantity && !pending) return setDraft(null);
    formRef.current?.requestSubmit();
  };
  // The timer must call the newest `save`, which sees the newest text.
  const latestSave = useRef(save);
  useEffect(() => {
    latestSave.current = save;
  });

  return (
    // noValidate: let the server check stock and reply with a clear message
    <form ref={formRef} action={action} onSubmit={keepValuesSubmit(action)} noValidate className="flex flex-col items-start gap-1">
      <input type="hidden" name="itemId" value={itemId} />
      <label htmlFor={`qty-${itemId}`} className="sr-only">Quantity for {label}</label>
      <div className="flex items-center gap-2">
        <input
          id={`qty-${itemId}`}
          name="quantity"
          type="number"
          inputMode="numeric"
          min={1}
          max={Math.max(max, quantity)}
          value={draft ?? String(quantity)}
          onChange={(e) => {
            setDraft(e.currentTarget.value);
            clearTimeout(timer.current);
            timer.current = setTimeout(() => latestSave.current(), TYPING_PAUSE_MS);
          }}
          onBlur={() => timer.current !== undefined && save()}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            save();
          }}
          className="h-10 w-20 rounded border border-ivory-deep bg-white px-2 text-center"
        />
        {pending && <span className="text-xs text-stone">Saving…</span>}
      </div>
      <noscript><button type="submit" className="text-sm font-semibold text-forest underline">Update</button></noscript>
      {state && !state.ok && <p className="max-w-56 text-xs text-red-800" role="alert">{state.message}</p>}
    </form>
  );
}
