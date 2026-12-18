import type { Viewport } from "next";
import { SiteFrame } from "@/components/layout/SiteFrame";
import { getDesign } from "@/lib/design";
import { DESIGNS } from "@/lib/designs";

/** Colour of the browser bar on phones. */
export async function generateViewport(): Promise<Viewport> {
  const design = await getDesign();
  return { themeColor: DESIGNS.find((d) => d.id === design)!.themeColor };
}

/** Frame for every public page: announcement bar, header, menus and footer. */
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return <SiteFrame>{children}</SiteFrame>;
}
