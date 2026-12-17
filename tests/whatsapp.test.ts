import { describe, expect, it } from "vitest";
import { formatIndianPhone, telHref, whatsappLink, whatsappMessages, type WhatsAppTopic } from "@/lib/whatsapp";

const shop = { whatsappNumber: "919830441961", brandName: "NEW MAHARAJA CARPETS" };
const read = (...a: [WhatsAppTopic?, string?]) => new URL(whatsappLink(shop, ...a)!);

describe("WhatsApp links", () => {
  it("opens the shop's number with the standard message", () => {
    const u = read();
    expect(u.origin + u.pathname).toBe("https://wa.me/919830441961");
    expect(u.searchParams.get("text")).toBe("Hello NEW MAHARAJA CARPETS, I visited your website and would like to know more about your products and services. Please assist me.");
  });
  it("names what the visitor was looking at, also with special characters", () => {
    expect(read("product", "Rug & Runner $& 100% (SKU A-1)").searchParams.get("text")).toBe("Hello NEW MAHARAJA CARPETS, I visited your website and would like to know more about this product: Rug & Runner $& 100% (SKU A-1). Please assist me.");
    expect(read("myBooking", "(Booking B-1)").searchParams.get("text")).toBe("Hello NEW MAHARAJA CARPETS, I have a question about my booking. (Booking B-1)");
  });
  it("never leaves a blank to fill in, in any message", () => {
    for (const t of Object.keys(whatsappMessages) as WhatsAppTopic[]) for (const x of [undefined, "Something"]) expect(read(t, x).searchParams.get("text")).not.toMatch(/[{}]|undefined/);
  });
  it("shows no link without a number", () => expect(whatsappLink({ ...shop, whatsappNumber: "" })).toBeNull());
  it("writes and dials the phone number the same way everywhere", () => {
    for (const p of ["+91 9830441961", "9830441961", "919830441961"]) expect([formatIndianPhone(p), telHref(p)]).toEqual(["+91 9830441961", "tel:+919830441961"]);
  });
});
