import { requireAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/permissions";
import { getDb } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import AdminReportsClient from "@/components/admin/AdminReportsClient";

export const dynamic = "force-dynamic";

export default async function AdminReportsPage() {
  await requireAdmin(PERMISSIONS.REPORTS_VIEW);
  const db = await getDb();

  const [catAgg, txAgg, dirAgg, matchCount, teamCount, contestCount, entryCount] = await Promise.all([
    db
      .collection(COLLECTIONS.CONTESTS)
      .aggregate([{ $group: { _id: "$category", count: { $sum: 1 } } }])
      .toArray(),
    db
      .collection(COLLECTIONS.VIRTUAL_TRANSACTIONS)
      .aggregate([{ $group: { _id: "$type", volume: { $sum: "$amount" } } }])
      .toArray(),
    db
      .collection(COLLECTIONS.VIRTUAL_TRANSACTIONS)
      .aggregate([{ $group: { _id: "$direction", total: { $sum: "$amount" } } }])
      .toArray(),
    db.collection(COLLECTIONS.MATCHES).countDocuments(),
    db.collection(COLLECTIONS.FANTASY_TEAMS).countDocuments(),
    db.collection(COLLECTIONS.CONTESTS).countDocuments(),
    db.collection(COLLECTIONS.CONTEST_ENTRIES).countDocuments(),
  ]);

  const totalCredited = dirAgg.find((d) => d._id === "CREDIT")?.total || 0;
  const totalDebited = dirAgg.find((d) => d._id === "DEBIT")?.total || 0;

  return (
    <AdminReportsClient
      contestCategories={catAgg.map((c) => ({ category: c._id || "OTHER", count: c.count }))}
      txBreakdown={txAgg.map((t) => ({ type: (t._id || "OTHER").replaceAll("_", " "), volume: t.volume }))}
      metrics={{
        avgTeamsPerMatch: matchCount ? (teamCount / matchCount).toFixed(1) : "0",
        avgEntriesPerContest: contestCount ? (entryCount / contestCount).toFixed(1) : "0",
        totalCredited,
        totalDebited,
      }}
    />
  );
}
