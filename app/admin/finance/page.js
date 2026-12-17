import { requireAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/permissions";
import { getDb, serializeDoc } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import AdminFinanceClient from "@/components/admin/AdminFinanceClient";

export const dynamic = "force-dynamic";

export default async function AdminFinancePage() {
  await requireAdmin(PERMISSIONS.REPORTS_VIEW);
  const db = await getDb();

  const [depositAgg, withdrawAgg, entryAgg, walletAgg, topWinners] = await Promise.all([
    db.collection(COLLECTIONS.DEPOSIT_REQUESTS).aggregate([
      { $group: { _id: "$status", total: { $sum: "$amount" }, count: { $sum: 1 } } },
    ]).toArray(),
    db.collection(COLLECTIONS.WITHDRAWAL_REQUESTS).aggregate([
      { $group: { _id: "$status", total: { $sum: "$amount" }, count: { $sum: 1 } } },
    ]).toArray(),
    db.collection(COLLECTIONS.CONTEST_ENTRIES).aggregate([
      { $match: { status: { $nin: ["CANCELLED", "REFUNDED"] } } },
      {
        $group: {
          _id: null,
          totalEntryFees: { $sum: "$entryCoinsPaid" },
          totalPrizesWon: { $sum: "$prizeWonCoins" },
          entriesCount: { $sum: 1 },
        },
      },
    ]).toArray(),
    db.collection(COLLECTIONS.VIRTUAL_WALLETS).aggregate([
      {
        $group: {
          _id: null,
          depositBalance: { $sum: "$depositBalance" },
          winningsBalance: { $sum: "$winningsBalance" },
          promotionalCoins: { $sum: "$promotionalCoins" },
          lockedBalance: { $sum: "$lockedBalance" },
          dreamCoins: { $sum: "$dreamCoins" },
        },
      },
    ]).toArray(),
    db.collection(COLLECTIONS.CONTEST_ENTRIES).aggregate([
      { $match: { status: { $nin: ["CANCELLED", "REFUNDED"] } } },
      {
        $group: {
          _id: "$userId",
          totalSpent: { $sum: "$entryCoinsPaid" },
          totalWon: { $sum: "$prizeWonCoins" },
        },
      },
      { $addFields: { netWinnings: { $subtract: ["$totalWon", "$totalSpent"] } } },
      { $match: { netWinnings: { $gt: 0 } } },
      { $sort: { netWinnings: -1 } },
      { $limit: 30 },
    ]).toArray(),
  ]);

  const userIds = topWinners.map((w) => w._id).filter(Boolean);
  const users = userIds.length
    ? await db.collection(COLLECTIONS.USERS).find({ _id: { $in: userIds } }, { projection: { username: 1, email: 1 } }).toArray()
    : [];
  const uMap = new Map(users.map((u) => [u._id.toString(), u]));

  const depMap = Object.fromEntries(depositAgg.map((d) => [d._id, { total: d.total, count: d.count }]));
  const wdMap = Object.fromEntries(withdrawAgg.map((w) => [w._id, { total: w.total, count: w.count }]));
  const eStats = entryAgg[0] || { totalEntryFees: 0, totalPrizesWon: 0, entriesCount: 0 };
  const wStats = walletAgg[0] || { depositBalance: 0, winningsBalance: 0, promotionalCoins: 0, lockedBalance: 0, dreamCoins: 0 };

  const tdsRows = topWinners.map((row) => {
    const u = uMap.get(row._id.toString());
    const estimatedTds = Math.round(row.netWinnings * 0.3);
    return {
      userId: row._id.toString(),
      username: u?.username || "user",
      email: u?.email || "",
      totalSpent: row.totalSpent,
      totalWon: row.totalWon,
      netWinnings: row.netWinnings,
      estimatedTds,
    };
  });

  return (
    <AdminFinanceClient
      finance={{
        depositsApproved: depMap.APPROVED?.total || 0,
        depositsApprovedCount: depMap.APPROVED?.count || 0,
        depositsPending: depMap.PENDING?.total || 0,
        depositsPendingCount: depMap.PENDING?.count || 0,
        withdrawalsPaid: wdMap.APPROVED?.total || 0,
        withdrawalsPaidCount: wdMap.APPROVED?.count || 0,
        withdrawalsPending: wdMap.PENDING?.total || 0,
        withdrawalsPendingCount: wdMap.PENDING?.count || 0,
        totalEntryFees: eStats.totalEntryFees || 0,
        totalPrizesWon: eStats.totalPrizesWon || 0,
        entriesCount: eStats.entriesCount || 0,
        ggr: (eStats.totalEntryFees || 0) - (eStats.totalPrizesWon || 0),
        wallets: serializeDoc(wStats),
      }}
      tdsRows={tdsRows}
    />
  );
}
