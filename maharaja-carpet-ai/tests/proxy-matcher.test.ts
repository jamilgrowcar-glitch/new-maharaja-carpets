import { describe, expect, it } from "vitest";
import { config } from "@/proxy";

/** Which paths the "too large" filter applies to. Next.js matches each source against the whole path. */
const [bySize, chunked] = config.matcher.map((m) => new RegExp(`^${m.source}$`));

describe("the size filter in front of the site", () => {
  it("lets chunked requests reach the WhatsApp webhook only", () => {
    expect(chunked.test("/api/webhooks/whatsapp")).toBe(false);
    expect(chunked.test("/api/webhooks/whatsappx")).toBe(true);
    expect(chunked.test("/api/webhooks/whatsapp/other")).toBe(true);
    expect(chunked.test("/api/webhooks/razorpay")).toBe(true);
    expect(chunked.test("/api/cron/automation")).toBe(true);
    expect(chunked.test("/shop")).toBe(true);
  });
  it("still refuses requests that announce 1 MB or more, the webhook included", () => {
    expect(bySize.test("/api/webhooks/whatsapp")).toBe(true);
    expect(chunked.test("/admin/products")).toBe(false);
    expect(bySize.test("/admin/products")).toBe(false);
  });
});
