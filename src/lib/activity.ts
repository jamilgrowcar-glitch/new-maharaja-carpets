import "server-only";
import { db } from "@/lib/db";
import { requestMeta } from "@/lib/auth";

/** Records an admin action in the activity log (who, what, when, from where). */
export async function logActivity(
  userId: number | null,
  action: string,
  entityType: string,
  entityId: string | number,
  summary: string,
) {
  const { ip } = await requestMeta();
  await db.activityLog.create({
    data: { userId, action, entityType, entityId: String(entityId), summary: summary.slice(0, 500), ipAddress: ip },
  });
}
