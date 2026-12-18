"use client";

import { useFormStatus } from "react-dom";
import { Heart } from "lucide-react";
import { toggleWishlistAction } from "@/actions/account";

function Inner({ saved }: { saved: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-pressed={saved}
      className={`inline-flex min-h-11 items-center gap-2 rounded-pill border px-4 text-sm font-semibold transition-colors disabled:opacity-60 ${saved ? "border-forest bg-forest/5 text-forest" : "border-ivory-deep bg-white text-charcoal hover:border-forest"}`}
    >
      <Heart className={`size-4 ${saved ? "fill-current" : ""}`} aria-hidden="true" />
      {saved ? "Saved to wishlist" : "Save to wishlist"}
    </button>
  );
}

/** Adds or removes the product from the wishlist. Guests are taken to sign in first. */
export function WishlistButton({ productId, saved, back }: { productId: number; saved: boolean; back: string }) {
  return (
    <form action={toggleWishlistAction}>
      <input type="hidden" name="productId" value={productId} />
      <input type="hidden" name="back" value={back} />
      <Inner saved={saved} />
    </form>
  );
}
