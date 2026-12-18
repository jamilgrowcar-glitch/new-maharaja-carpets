import "server-only";
import { getContent } from "@/lib/content";
import { DESIGN_KEY, toDesign, type DesignId } from "@/lib/designs";

/** The design the public website uses now. */
export async function getDesign(): Promise<DesignId> {
  return toDesign((await getContent())(DESIGN_KEY));
}
