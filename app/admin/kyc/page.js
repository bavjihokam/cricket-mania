import { requireAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/permissions";
import { getDb, serializeDoc } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import AdminKycClient from "@/components/admin/AdminKycClient";

export const dynamic = "force-dynamic";

export default async function AdminKycPage() {
  await requireAdmin(PERMISSIONS.USERS_MANAGE);
  const db = await getDb();
  const requests = await db
    .collection(COLLECTIONS.KYC_REQUESTS)
    .find({})
    .sort({ status: 1, updatedAt: -1 })
    .limit(100)
    .toArray();

  return <AdminKycClient requests={serializeDoc(requests)} />;
}
