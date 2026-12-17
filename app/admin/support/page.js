import { requireAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/permissions";
import { getDb, serializeDoc } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import AdminSupportClient from "@/components/admin/AdminSupportClient";

export const dynamic = "force-dynamic";

export default async function AdminSupportPage() {
  await requireAdmin(PERMISSIONS.USERS_VIEW);
  const db = await getDb();
  const tickets = await db
    .collection(COLLECTIONS.SUPPORT_TICKETS)
    .find({})
    .sort({ status: 1, updatedAt: -1 })
    .limit(100)
    .toArray();

  return <AdminSupportClient tickets={serializeDoc(tickets)} />;
}
