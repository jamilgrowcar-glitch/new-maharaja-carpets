import { describe, expect, it, vi } from "vitest";
import { createHmac } from "node:crypto";

vi.mock("server-only", () => ({}));

import { amountsIn, insideWindow, languageOf, ungroundedAmounts, waNumber, wantsHuman } from "@/lib/ai/grounding";
import { inboundMessages, signatureValid } from "@/lib/ai/whatsapp-cloud";

describe("language of a customer message", () => {
  it("knows English, Hindi and Bengali by their script", () => {
    expect(languageOf("Hello, do you have carpet tiles?")).toBe("en");
    expect(languageOf("क्या आपके पास कालीन है?")).toBe("hi");
    expect(languageOf("আপনাদের কাছে কার্পেট আছে?")).toBe("bn");
    expect(languageOf("carpet ka rate kya hai")).toBe("en");
  });
});

describe("handing a chat to a person", () => {
  it("always reacts to complaints and refunds, in three languages", () => {
    expect(wantsHuman("I want a REFUND now", "")).toBe("refund");
    expect(wantsHuman("मुझे शिकायत करनी है", "")).toBe("शिकायत");
    expect(wantsHuman("আমার অভিযোগ আছে", "")).toBe("অভিযোগ");
  });
  it("uses the owner's own words, as whole words only", () => {
    expect(wantsHuman("can I talk to the manager", "manager,human")).toBe("manager");
    expect(wantsHuman("I need management software", "manager")).toBeNull();
    expect(wantsHuman("What is the price of the carpet?", "manager,human")).toBeNull();
  });
});

describe("rupee amounts", () => {
  it("reads ₹, Rs, INR and /- amounts, ignoring sizes and dates", () => {
    expect(amountsIn("Roller carpet is ₹55 per sq ft, installation Rs. 1,200 and 450/-")).toEqual([5500, 120000, 45000]);
    expect(amountsIn("A 12 x 10 ft room is 120 sq ft, visit on 2026-12-20")).toEqual([]);
    expect(amountsIn("दाम ₹2,499.50 है")).toEqual([249950]);
  });
  it("flags an amount that the shop data does not contain", () => {
    const evidence = [JSON.stringify([{ name: "Carpet tiles", price: "₹1,299 per piece (GST included)" }])];
    expect(ungroundedAmounts("Carpet tiles cost ₹1,299 each.", evidence)).toEqual([]);
    expect(ungroundedAmounts("Carpet tiles cost ₹1,299, or ₹1,100 for you.", evidence)).toEqual([110000]);
    expect(ungroundedAmounts("It costs about Rs 500.", [])).toEqual([50000]);
  });
  it("also catches prices written without ₹ in a reply, but not sizes or counts", () => {
    const evidence = [JSON.stringify([{ name: "Wall-to-wall carpet", rate: "₹55 per sq ft before GST" }])];
    // Made up, no rupee sign: still caught, so the reply waits for approval.
    expect(ungroundedAmounts("Wall-to-wall carpet costs 1299 per sq ft, installation 15000 extra.", evidence)).toEqual([129900, 1500000]);
    expect(ungroundedAmounts("The price is 15000 for the whole room.", evidence)).toEqual([1500000]);
    expect(ungroundedAmounts("कीमत 800 प्रति वर्ग फुट", evidence)).toEqual([80000]);
    expect(ungroundedAmounts("দাম 700 প্রতি স্কয়ার ফুট", evidence)).toEqual([70000]);
    // No price word near it, Hindi or Bengali digits, and round words are caught too.
    expect(ungroundedAmounts("Installation 15000 extra.", evidence)).toEqual([1500000]);
    expect(ungroundedAmounts("दाम ₹१,२९९ है", evidence)).toEqual([129900]);
    expect(ungroundedAmounts("দাম ৳ নয়, ₹৮০০", evidence)).toEqual([80000]);
    expect(ungroundedAmounts("Around 15 thousand for the room.", evidence)).toEqual([1500000]);
    expect(ungroundedAmounts("₹५५ प्रति वर्ग फुट", evidence)).toEqual([]);
    // A number the customer or the model brought up is not backed by the shop's phone number or stock.
    const shop = [JSON.stringify({ phone: "+91 98304 41961", stock: 250, nextVisit: "2026-12-20" })];
    expect(ungroundedAmounts("Call 98304-41961. We have 250 in stock. Visit on 20 December 2026.", shop)).toEqual([]);
    expect(ungroundedAmounts("Yes, 961 is fine for you.", shop)).toEqual([96100]);
    // Backed by the shop data: fine without the sign too.
    expect(ungroundedAmounts("It is 55 per sq ft plus GST.", evidence)).toEqual([]);
    // Sizes, rooms, dates and times are not prices.
    expect(ungroundedAmounts("For a 12 x 10 ft room (120 sq ft), we can come on 20 Dec at 10 am. 2 rooms take 3 hours.", evidence)).toEqual([]);
  });
});

describe("WhatsApp rules", () => {
  it("allows free text only within 24 hours of the customer's last message", () => {
    const now = new Date("2026-12-18T12:00:00Z");
    expect(insideWindow(new Date("2026-12-18T00:00:00Z"), now)).toBe(true);
    expect(insideWindow(new Date("2026-12-17T11:59:00Z"), now)).toBe(false);
    expect(insideWindow(null, now)).toBe(false);
  });
  it("writes Indian numbers with the country code", () => {
    expect(waNumber("098300 41961")).toBe("919830041961");
    expect(waNumber("+91 98300-41961")).toBe("919830041961");
  });
  it("accepts only webhook calls signed with the app secret", () => {
    const body = '{"entry":[]}';
    const sig = `sha256=${createHmac("sha256", "s3cret").update(body).digest("hex")}`;
    expect(signatureValid(body, sig, "s3cret")).toBe(true);
    expect(signatureValid(`${body} `, sig, "s3cret")).toBe(false);
    expect(signatureValid(body, sig, "other")).toBe(false);
    expect(signatureValid(body, null, "s3cret")).toBe(false);
    expect(signatureValid(body, sig, "")).toBe(false);
  });
  it("reads customer messages out of a webhook call", () => {
    const payload = {
      entry: [{ changes: [{ value: {
        contacts: [{ wa_id: "919800000001", profile: { name: "Asha" } }],
        messages: [
          { from: "919800000001", id: "wamid.1", timestamp: "1766059200", type: "text", text: { body: "Hi, carpet price?" } },
          { from: "919800000001", id: "wamid.2", timestamp: "1766059260", type: "image" },
        ],
      } }] }],
    };
    const m = inboundMessages(payload);
    expect(m).toHaveLength(2);
    expect(m[0]).toMatchObject({ from: "919800000001", name: "Asha", id: "wamid.1", text: "Hi, carpet price?" });
    expect(m[1].text).toContain("image");
    expect(inboundMessages({ entry: [{ changes: [{ value: { statuses: [{ id: "x" }] } }] }] })).toEqual([]);
    expect(inboundMessages(null)).toEqual([]);
  });
});
