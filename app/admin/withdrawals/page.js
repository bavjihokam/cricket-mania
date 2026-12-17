import { requireAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/permissions";
import { getDb, serializeDoc } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import AdminWithdrawalsClient from "@/components/admin/AdminWithdrawalsClient";

export const dynamic = "force-dynamic";

export default async function AdminWithdrawalsPage() {
  await requireAdmin(PERMISSIONS.WALLET_VIEW);
  const db = await getDb();
  const requests = await db
    .collection(COLLECTIONS.WITHDRAWAL_REQUESTS)
    .find()
    .sort({ createdAt: -1 })
    .limit(150)
    .toArray();

  return <AdminWithdrawalsClient requests={serializeDoc(requests)} />;
}
