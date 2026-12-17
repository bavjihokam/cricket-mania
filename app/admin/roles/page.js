import { requireAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/permissions";
import { getDb, serializeDoc } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import AdminRolesClient from "@/components/admin/AdminRolesClient";

export const dynamic = "force-dynamic";

export default async function AdminRolesPage() {
  await requireAdmin(PERMISSIONS.ROLES_MANAGE);
  const db = await getDb();
  const users = await db
    .collection(COLLECTIONS.USERS)
    .find({}, { projection: { username: 1, email: 1, role: 1 } })
    .sort({ role: 1, username: 1 })
    .toArray();

  return <AdminRolesClient users={serializeDoc(users)} />;
}
