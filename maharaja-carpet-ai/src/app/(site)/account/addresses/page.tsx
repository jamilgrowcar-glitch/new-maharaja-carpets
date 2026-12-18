import type { Metadata } from "next";
import Link from "next/link";
import { AccountShell } from "@/components/account/AccountShell";
import { AddressForm } from "@/components/account/ProfileForms";
import { ConfirmButton } from "@/components/admin/ConfirmButton";
import { requireCustomer } from "@/lib/customer-auth";
import { formatAddressLines } from "@/lib/address";
import { db } from "@/lib/db";
import { deleteAddressAction } from "@/actions/account";

export const metadata: Metadata = { title: "My addresses", robots: { index: false } };

type Props = { searchParams: Promise<{ edit?: string; add?: string; saved?: string }> };

export default async function AddressesPage({ searchParams }: Props) {
  const me = await requireCustomer("/account/addresses");
  const sp = await searchParams;
  const addresses = await db.address.findMany({ where: { userId: me.id }, orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }] });
  const editing = sp.edit ? addresses.find((a) => a.id === Number(sp.edit)) : undefined;
  const showForm = Boolean(editing) || sp.add === "1" || addresses.length === 0;

  return (
    <AccountShell title="My addresses" current="/account/addresses">
      {sp.saved && <p role="status" className="mb-6 rounded-md border border-forest/30 bg-forest/5 p-4 text-sm text-forest-deep">Address saved.</p>}

      {showForm ? (
        <section className="panel p-6" aria-labelledby="form-title">
          <h2 id="form-title" className="mb-4 text-2xl">{editing ? "Edit address" : "Add an address"}</h2>
          <AddressForm key={editing?.id ?? "new"} address={editing} />
          {addresses.length > 0 && <Link href="/account/addresses" className="mt-4 inline-block text-sm text-stone hover:text-forest">Cancel</Link>}
        </section>
      ) : (
        <Link href="/account/addresses?add=1" className="btn btn-outline">Add an address</Link>
      )}

      {addresses.length > 0 && (
        <ul className="mt-6 grid gap-4 sm:grid-cols-2">
          {addresses.map((a) => (
            <li key={a.id} className="panel p-5">
              <p className="flex items-center gap-2 font-semibold text-forest-deep">
                {a.label || a.fullName}
                {a.isDefault && <span className="rounded-pill bg-forest/10 px-2 py-0.5 text-xs font-semibold text-forest-deep">Default</span>}
              </p>
              <address className="mt-2 not-italic text-sm leading-relaxed">
                {a.fullName}<br />
                {a.companyName && <>{a.companyName}<br /></>}
                {formatAddressLines(a).map((l) => <span key={l}>{l}<br /></span>)}
                {a.phone}
                {a.gstin && <><br />GSTIN {a.gstin}</>}
              </address>
              <div className="mt-3 flex gap-4 text-sm">
                <Link href={`/account/addresses?edit=${a.id}`} className="font-semibold text-forest hover:underline underline-offset-4">Edit</Link>
                <form action={deleteAddressAction}>
                  <input type="hidden" name="id" value={a.id} />
                  <ConfirmButton message="Delete this address?" className="font-semibold text-red-800 hover:underline underline-offset-4">Delete</ConfirmButton>
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}
    </AccountShell>
  );
}
