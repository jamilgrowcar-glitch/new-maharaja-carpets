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
