import "server-only";
import nodemailer, { type Transporter } from "nodemailer";

/**
 * Sends email through the SMTP server set in .env (SMTP_HOST, SMTP_PORT, SMTP_USER,
 * SMTP_PASSWORD, SMTP_FROM). Returns sent: true only when the mail server accepted the
 * message, so the site never claims an email was sent when it was not.
 */

export function mailConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_FROM);
}

let transport: Transporter | null = null;

export type MailFile = { filename: string; content: Buffer; contentType: string };

export async function sendMail(to: string, subject: string, text: string, attachments?: MailFile[]): Promise<{ sent: boolean; error?: string }> {
  if (!mailConfigured()) {
    if (process.env.NODE_ENV !== "production") {
      // Development only: show the message in the server console so links can be tested.
      console.info(`[email not sent: SMTP not set up]\nTo: ${to}\nSubject: ${subject}${attachments?.length ? `\nAttached: ${attachments.map((a) => a.filename).join(", ")}` : ""}\n\n${text}\n`);
    }
    return { sent: false, error: "Email is not set up" };
  }
  try {
    transport ??= nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: Number(process.env.SMTP_PORT) === 465,
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD } : undefined,
    });
    await transport.sendMail({ from: process.env.SMTP_FROM, to, subject, text, attachments });
    return { sent: true };
  } catch (e) {
    console.error("Email failed:", e);
    return { sent: false, error: "The mail server did not accept the message" };
  }
}

export function siteUrl(path = "") {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "") + path;
}
