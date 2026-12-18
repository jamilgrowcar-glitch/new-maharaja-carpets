import type { Metadata } from "next";
import { requireStaff, can } from "@/lib/auth";
import { getSiteSettings } from "@/lib/settings";
import { paiseToRupeesInput } from "@/lib/money";
import { paymentMode } from "@/lib/payments";
import { mailConfigured } from "@/lib/mail";
import { LogoForm, SettingsForm } from "@/components/admin/SettingsForm";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const staff = await requireStaff("dashboard.view");
  const s = await getSiteSettings();
  const mode = paymentMode();
  const readOnly = !can(staff, "settings.edit");

  const status = [
    {
      label: "Payments",
      ok: mode.provider === "razorpay",
      text:
        mode.provider === "razorpay"
          ? `Razorpay, ${mode.isTest ? "TEST mode (no real money)" : "LIVE mode"}`
          : mode.provider === "test_gateway"
            ? "Built-in test gateway (this computer only). Add Razorpay test keys to .env to use Razorpay."
            : mode.reason,
    },
    { label: "Payment webhook", ok: Boolean(process.env.RAZORPAY_WEBHOOK_SECRET), text: process.env.RAZORPAY_WEBHOOK_SECRET ? "Secret set" : "Not set (RAZORPAY_WEBHOOK_SECRET). Payments still confirm in the browser flow; the webhook is a back-up." },
    { label: "Email", ok: mailConfigured(), text: mailConfigured() ? "SMTP set up" : "Not set up: order and password emails are not sent" },
  ];

  return (
    <div>
      <h1 className="text-4xl">Settings</h1>
      {readOnly && <p className="mt-2 text-sm text-stone">You can view these settings. Changing them needs the “settings” permission.</p>}

      <section className="panel mt-6 p-6" aria-labelledby="int-title">
        <h2 id="int-title" className="text-2xl">Connections</h2>
        <p className="field-hint">Keys and passwords are kept in the server&apos;s .env file, never on this page.</p>
        <dl className="mt-3 space-y-2 text-sm">
          {status.map((x) => (
            <div key={x.label} className="grid gap-1 sm:grid-cols-[10rem_1fr]">
              <dt className="font-semibold">{x.label}</dt>
              <dd className={x.ok ? "text-forest" : "text-stone"}>{x.text}</dd>
            </div>
          ))}
        </dl>
      </section>

      {!readOnly && (
        <section className="panel mt-6 p-6" aria-labelledby="logo-title">
          <h2 id="logo-title" className="text-2xl">Logo</h2>
          <LogoForm logoUrl={s.logoUrl} />
        </section>
      )}

      <SettingsForm
        readOnly={readOnly}
        values={{
          brandName: s.brandName, tagline: s.tagline, phone: s.phone, email: s.email, whatsappNumber: s.whatsappNumber, addressLine: s.addressLine,
          city: s.city, state: s.state, pincode: s.pincode, gstin: s.gstin, businessHours: s.businessHours,
          deliveryFee: paiseToRupeesInput(s.deliveryFeePaise) || "0",
          freeDeliveryAbove: paiseToRupeesInput(s.freeDeliveryAbovePaise),
          invoicePrefix: s.invoicePrefix,
          socialFacebook: s.socialFacebook, socialInstagram: s.socialInstagram, socialYoutube: s.socialYoutube, socialLinkedin: s.socialLinkedin,
        }}
      />
    </div>
  );
}
