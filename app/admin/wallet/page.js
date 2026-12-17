import { requireAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/permissions";
import { getDb, serializeDoc } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import AdminWalletClient from "@/components/admin/AdminWalletClient";

export const dynamic = "force-dynamic";

export default async function AdminWalletPage() {
  const admin = await requireAdmin(PERMISSIONS.WALLET_VIEW);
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
            depositBalance: { $sum: "$depositBalance" },
            winningsBalance: { $sum: "$winningsBalance" },
            availableCoins: { $sum: "$availableCoins" },
            promotionalCoins: { $sum: "$promotionalCoins" },
            lockedBalance: { $sum: "$lockedBalance" },
            dreamCoins: { $sum: "$dreamCoins" },
          },
        },
      ])
      .toArray(),
  ]);

  const wMap = new Map(wallets.map((w) => [w.userId.toString(), w]));
  const enriched = users.map((u) => {
    const w = wMap.get(u._id.toString()) || {};
    return {
      ...u,
      totalCoins: w.totalCoins || 0,
      depositBalance: w.depositBalance || 0,
      winningsBalance: w.winningsBalance || 0,
      promotionalCoins: w.promotionalCoins || 0,
      lockedBalance: w.lockedBalance || 0,
      dreamCoins: w.dreamCoins || 0,
    };
  });

  return (
    <AdminWalletClient
      adminRole={admin.role}
      users={serializeDoc(enriched)}
      summary={
        agg[0] || {
          totalCoins: 0,
          depositBalance: 0,
          winningsBalance: 0,
          availableCoins: 0,
          promotionalCoins: 0,
          lockedBalance: 0,
          dreamCoins: 0,
        }
      }
    />
  );
}
