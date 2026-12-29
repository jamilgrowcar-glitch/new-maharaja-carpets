import type { Metadata } from "next";
import Link from "next/link";
import { Heart } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { ProductCard } from "@/components/shop/ProductCard";
import { getCurrentCustomer } from "@/lib/customer-auth";
import { cardSelect } from "@/lib/catalog";
import { db } from "@/lib/db";
import { toggleWishlistAction } from "@/actions/account";
import { FOR_SALE } from "@/lib/for-sale";

export const metadata: Metadata = { title: "Wishlist", robots: { index: false } };

function Empty({ signedIn }: { signedIn: boolean }) {
  return (
    <div className="container-site py-16 text-center">
      <Heart className="mx-auto size-10 text-gold" strokeWidth={1.3} aria-hidden="true" />
      <h2 className="mt-4 text-3xl">{signedIn ? "Your wishlist is empty" : "Save products you like"}</h2>
      <p className="mx-auto mt-2 max-w-md text-stone">
        {signedIn ? "Tap “Save to wishlist” on any product to keep it here." : "Sign in to keep a wishlist you can come back to from any device."}
      </p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        {!signedIn && <Link href="/account/login?next=/wishlist" className="btn btn-primary">Sign in</Link>}
        <Link href="/shop" className={signedIn ? "btn btn-primary" : "btn btn-outline"}>Browse products</Link>
      </div>
    </div>
  );
}

export default async function WishlistPage() {
  const me = await getCurrentCustomer();
  const items = me
    ? await db.wishlistItem.findMany({
        where: { userId: me.id, product: FOR_SALE },
        orderBy: { createdAt: "desc" },
        include: { product: { select: cardSelect } },
      })
    : [];

  return (
    <>
      <PageHeader title="Wishlist" crumbs={[{ label: "Wishlist" }]} />
      {items.length === 0 ? (
        <Empty signedIn={Boolean(me)} />
      ) : (
        <div className="container-site py-10">
          <p className="text-stone">{items.length} saved {items.length === 1 ? "product" : "products"}</p>
          <ul className="mt-6 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 md:gap-x-6 lg:grid-cols-4">
            {items.map(({ product }) => (
              <li key={product.id} className="flex flex-col">
                <ProductCard product={product} />
                <form action={toggleWishlistAction} className="relative z-10 mt-2">
                  <input type="hidden" name="productId" value={product.id} />
                  <input type="hidden" name="back" value="/wishlist" />
                  <button type="submit" className="text-sm text-stone hover:text-red-800 hover:underline underline-offset-4" aria-label={`Remove ${product.name} from wishlist`}>
                    Remove
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
