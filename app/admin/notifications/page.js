import { requireAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/permissions";
import { getDb, serializeDoc } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import AdminNotificationsClient from "@/components/admin/AdminNotificationsClient";

export const dynamic = "force-dynamic";

export default async function AdminNotificationsPage() {
  await requireAdmin(PERMISSIONS.NOTIFICATIONS_BROADCAST);
  const db = await getDb();
  const broadcasts = await db
    .collection(COLLECTIONS.AUDIT_LOGS)
    .find({ action: "ADMIN_NOTIFICATION_BROADCAST" })
    .sort({ createdAt: -1 })
    .limit(25)
    .toArray();

  return <AdminNotificationsClient recentBroadcasts={serializeDoc(broadcasts)} />;
}
