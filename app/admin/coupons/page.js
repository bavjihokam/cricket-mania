import { requireAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/permissions";
import { getDb, serializeDoc } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import AdminCouponsClient from "@/components/admin/AdminCouponsClient";

export const dynamic = "force-dynamic";

export default async function AdminCouponsPage() {
  await requireAdmin(PERMISSIONS.CONTESTS_MANAGE);
  const db = await getDb();
  const coupons = await db
    .collection(COLLECTIONS.COUPONS)
    .find({})
    .sort({ createdAt: -1 })
    .limit(100)
    .toArray();

  return <AdminCouponsClient coupons={serializeDoc(coupons)} />;
}
