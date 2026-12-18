import { SiteHeader } from "./SiteHeader";
import { SiteFooter } from "./SiteFooter";
import { WhatsAppFloat } from "./WhatsAppFloat";
import { getDesign } from "@/lib/design";
import { designFonts } from "@/lib/design-fonts";

/** Frame for every public page: announcement bar, header, menus and footer, in the design chosen in Admin > Website design. */
export async function SiteFrame({ children }: { children: React.ReactNode }) {
  const design = await getDesign();
  return (
    <div data-design={design} className={`flex min-h-dvh flex-1 flex-col ${designFonts[design]}`}>
      <SiteHeader />
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter />
      <WhatsAppFloat />
    </div>
  );
}
