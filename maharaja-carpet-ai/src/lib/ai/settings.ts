import "server-only";
import { db } from "@/lib/db";

/** The switches in Admin > AI Business Centre > Automation. The row is made by the AI migration. */
export async function automationSettings() {
  return (await db.automationSetting.findUnique({ where: { id: 1 } })) ?? (await db.automationSetting.create({ data: { id: 1 } }));
}
export type AutomationSettings = Awaited<ReturnType<typeof automationSettings>>;

/** Which outside services have their keys set. Only yes/no is ever shown, never a key. */
export function integrationStatus() {
  const has = (k: string) => Boolean(process.env[k]?.trim());
  return {
    claude: has("ANTHROPIC_API_KEY"),
    whatsapp: has("WHATSAPP_TOKEN") && has("WHATSAPP_PHONE_NUMBER_ID"),
    whatsappWebhook: has("WHATSAPP_VERIFY_TOKEN") && has("WHATSAPP_APP_SECRET"),
    email: has("SMTP_HOST") && has("SMTP_FROM"),
    cron: has("CRON_SECRET"),
    n8n: has("N8N_WEBHOOK_URL"),
  };
}
