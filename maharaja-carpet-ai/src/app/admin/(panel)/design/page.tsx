import type { Metadata } from "next";
import { ExternalLink } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { getDesign } from "@/lib/design";
import { DESIGNS } from "@/lib/designs";
import { DesignPicker } from "@/components/admin/DesignPicker";

export const metadata: Metadata = { title: "Website design" };

export default async function DesignAdmin() {
  await requireStaff("content.edit");
  const current = await getDesign();
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl">Website design</h1>
          <p className="measure mt-1 text-stone">Choose how your website looks. Your customers see the new design straight away, and you can change back at any time. Products, prices, texts and orders stay the same.</p>
        </div>
        <a href="/" target="_blank" className="btn btn-outline">Open website <ExternalLink className="size-4" aria-hidden="true" /></a>
      </div>
      <div className="mt-6"><DesignPicker designs={DESIGNS} current={current} /></div>
    </div>
  );
}
