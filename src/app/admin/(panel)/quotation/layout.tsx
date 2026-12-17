import type { CSSProperties } from "react";
import type { Metadata } from "next";
import { requireStaff } from "@/lib/auth";

export const metadata: Metadata = { title: { default: "Quotation Management", template: "%s | Quotation Management" } };

/** Maroon instead of green, only inside Quotation Management. Buttons, links and fields follow by themselves. */
const maroon = {
  "--color-forest": "#6b1f2a",
  "--color-forest-deep": "#451218",
  "--color-ivory-deep": "#eadfcf",
  // The heading font's own figures look like letters (1 as I, 0 as o). These stand up straight.
  fontFeatureSettings: '"lnum"',
} as CSSProperties;

export default async function QuotationLayout({ children }: { children: React.ReactNode }) {
  await requireStaff("quotations.view");
  return <div style={maroon}>{children}</div>;
}
