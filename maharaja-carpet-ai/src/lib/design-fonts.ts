import { Albert_Sans, Anek_Latin, Bricolage_Grotesque, Gabarito, Hind, Jost, Rozha_One, Schibsted_Grotesk, Tenor_Sans, Young_Serif } from "next/font/google";
import type { DesignId } from "@/lib/designs";

// Lettering of the extra designs. A browser downloads only the fonts of the design in use, so none are preloaded.
const rozha = Rozha_One({ subsets: ["latin"], weight: "400", variable: "--font-rozha", display: "swap", preload: false });
const hind = Hind({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-hind", display: "swap", preload: false });
const schibsted = Schibsted_Grotesk({ subsets: ["latin"], variable: "--font-schibsted", display: "swap", preload: false });
const jost = Jost({ subsets: ["latin"], variable: "--font-jost", display: "swap", preload: false });
const anek = Anek_Latin({ subsets: ["latin"], axes: ["wdth"], variable: "--font-anek", display: "swap", preload: false });
const gabarito = Gabarito({ subsets: ["latin"], variable: "--font-gabarito", display: "swap", preload: false });
const young = Young_Serif({ subsets: ["latin"], weight: "400", variable: "--font-young", display: "swap", preload: false });
const albert = Albert_Sans({ subsets: ["latin"], variable: "--font-albert", display: "swap", preload: false });
const bricolage = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-bricolage", display: "swap", preload: false });
const tenor = Tenor_Sans({ subsets: ["latin"], weight: "400", variable: "--font-tenor", display: "swap", preload: false });

export const designFonts: Record<DesignId, string> = {
  classic: "",
  royal: `${rozha.variable} ${hind.variable}`,
  showroom: schibsted.variable,
  gallery: jost.variable,
  tiles: anek.variable,
  cinema: anek.variable,
  build: gabarito.variable,
  house: `${young.variable} ${albert.variable}`,
  doors: bricolage.variable,
  ring: `${tenor.variable} ${albert.variable}`,
};
