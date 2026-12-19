import { z } from "zod";
import { isGstin, isIndianState, isPincode, normaliseMobile } from "@/lib/india";

// The Content-Security-Policy forbids code made from text; without this zod tries it once and the browser logs a warning.
z.config({ jitless: true });

/** Delivery address rules, shared by checkout and the saved-address form. */
export const addressSchema = z
  .object({
    fullName: z.string().trim().min(2, "Enter the recipient's full name").max(80),
    phone: z
      .string()
      .trim()
      .transform((v, ctx) => {
        const m = normaliseMobile(v);
        if (!m) ctx.addIssue({ code: "custom", message: "Enter a 10-digit Indian mobile number" });
        return m ?? "";
      }),
    line1: z.string().trim().min(3, "Enter the house / flat number and street").max(120),
    line2: z.string().trim().max(120).default(""),
    landmark: z.string().trim().max(80).default(""),
    city: z.string().trim().min(2, "Enter the city").max(60),
    state: z.string().refine(isIndianState, "Choose a state"),
    pincode: z.string().trim().refine(isPincode, "Enter a 6-digit PIN code"),
    gstin: z
      .string()
      .trim()
      .toUpperCase()
      .default("")
      .refine((v) => v === "" || isGstin(v), "Enter a valid 15-character GSTIN, or leave it empty"),
    companyName: z.string().trim().max(120).default(""),
  })
  .superRefine((a, ctx) => {
    if (a.gstin && a.companyName.length < 2) ctx.addIssue({ code: "custom", path: ["companyName"], message: "Enter the business name registered with this GSTIN" });
  });

export type AddressInput = z.infer<typeof addressSchema>;

export const ADDRESS_FIELDS = ["fullName", "phone", "line1", "line2", "landmark", "city", "state", "pincode", "gstin", "companyName"] as const;

/** Reads the address fields from a form, with an optional name prefix. */
export function addressFromForm(fd: FormData, prefix = "") {
  return Object.fromEntries(ADDRESS_FIELDS.map((k) => [k, String(fd.get(prefix + k) ?? "")]));
}

/** Zod issues -> { field: message } (first message per field). */
export function fieldErrorsOf(error: z.ZodError) {
  const out: Record<string, string> = {};
  for (const issue of error.issues) out[String(issue.path[0] ?? "form")] ??= issue.message;
  return out;
}

export function formatAddressLines(a: { line1: string; line2?: string; landmark?: string; city: string; state: string; pincode: string }) {
  return [a.line1, a.line2, a.landmark ? `Near ${a.landmark}` : "", `${a.city}, ${a.state} ${a.pincode}`].filter(Boolean);
}
