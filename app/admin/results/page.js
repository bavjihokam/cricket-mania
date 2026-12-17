import { requireAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/permissions";
import { getDb, serializeDoc } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import AdminResultsClient from "@/components/admin/AdminResultsClient";

export const dynamic = "force-dynamic";

export default async function AdminResultsPage() {
  const admin = await requireAdmin(PERMISSIONS.RESULTS_FINALIZE);
  const db = await getDb();

  const [matches, ppAgg, cAgg, eAgg] = await Promise.all([
    db.collection(COLLECTIONS.MATCHES).find().sort({ status: 1, startTime: -1 }).toArray(),
    db.collection(COLLECTIONS.PLAYER_POINTS).aggregate([{ $group: { _id: "$matchId", n: { $sum: 1 } } }]).toArray(),
    db.collection(COLLECTIONS.CONTESTS).aggregate([{ $group: { _id: "$matchId", n: { $sum: 1 } } }]).toArray(),
    db.collection(COLLECTIONS.CONTEST_ENTRIES).aggregate([{ $group: { _id: "$matchId", n: { $sum: 1 } } }]).toArray(),
  ]);

  const ppMap = new Map(ppAgg.map((x) => [x._id.toString(), x.n]));
  const cMap = new Map(cAgg.map((x) => [x._id.toString(), x.n]));
  const eMap = new Map(eAgg.map((x) => [x._id.toString(), x.n]));

  const enriched = matches.map((m) => ({
    ...m,
    scoredPlayersCount: ppMap.get(m._id.toString()) || 0,
    contestsCount: cMap.get(m._id.toString()) || 0,
    entriesCount: eMap.get(m._id.toString()) || 0,
  }));

  return <AdminResultsClient matches={serializeDoc(enriched)} adminRole={admin.role} />;
}
