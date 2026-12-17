import { requireAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/permissions";
import { getDb, serializeDoc } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import AdminWalletClient from "@/components/admin/AdminWalletClient";

export const dynamic = "force-dynamic";

export default async function AdminWalletPage() {
  await requireAdmin(PERMISSIONS.WALLET_VIEW);
  const db = await getDb();

  const [users, wallets, agg] = await Promise.all([
    db.collection(COLLECTIONS.USERS).find({}, { projection: { username: 1, email: 1 } }).sort({ username: 1 }).toArray(),
    db.collection(COLLECTIONS.VIRTUAL_WALLETS).find().toArray(),
    db
      .collection(COLLECTIONS.VIRTUAL_WALLETS)
      .aggregate([
        {
          $group: {
            _id: null,
            totalCoins: { $sum: "$totalCoins" },
            availableCoins: { $sum: "$availableCoins" },
            promotionalCoins: { $sum: "$promotionalCoins" },
          },
        },
      ])
      .toArray(),
  ]);

  const wMap = new Map(wallets.map((w) => [w.userId.toString(), w.totalCoins]));
  const enriched = users.map((u) => ({
    ...u,
    totalCoins: wMap.get(u._id.toString()) || 0,
  }));

  return (
    <AdminWalletClient
      users={serializeDoc(enriched)}
      summary={agg[0] || { totalCoins: 0, availableCoins: 0, promotionalCoins: 0 }}
    />
  );
}
