import { PageNotFound } from "@/components/layout/PageNotFound";
import { SiteFrame } from "@/components/layout/SiteFrame";

/** Addresses that match no page at all. */
export default function NotFound() {
  return (
    <SiteFrame>
      <PageNotFound />
    </SiteFrame>
  );
}
