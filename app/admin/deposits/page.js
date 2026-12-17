import { requireAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/permissions";
import { getDb, serializeDoc } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import AdminDepositsClient from "@/components/admin/AdminDepositsClient";

export const dynamic = "force-dynamic";

export default async function AdminDepositsPage() {
  await requireAdmin(PERMISSIONS.WALLET_VIEW);
  const db = await getDb();
  const requests = await db
    .collection(COLLECTIONS.DEPOSIT_REQUESTS)
    .find()
    .sort({ createdAt: -1 })
    .limit(150)
    .toArray();

  return <AdminDepositsClient requests={serializeDoc(requests)} />;
}
