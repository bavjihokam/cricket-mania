import { requireAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/permissions";
import { getDb, serializeDoc } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import AdminUsersClient from "@/components/admin/AdminUsersClient";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  await requireAdmin(PERMISSIONS.USERS_VIEW);
  const db = await getDb();

  const [users, wallets, teamCounts, entryCounts] = await Promise.all([
    db.collection(COLLECTIONS.USERS).find({}, { projection: { passwordHash: 0 } }).sort({ createdAt: -1 }).limit(100).toArray(),
    db.collection(COLLECTIONS.VIRTUAL_WALLETS).find().toArray(),
    db.collection(COLLECTIONS.FANTASY_TEAMS).aggregate([{ $group: { _id: "$userId", n: { $sum: 1 } } }]).toArray(),
    db.collection(COLLECTIONS.CONTEST_ENTRIES).aggregate([{ $group: { _id: "$userId", n: { $sum: 1 } } }]).toArray(),
  ]);

  const wMap = new Map(wallets.map((w) => [w.userId.toString(), w.totalCoins]));
  const tMap = new Map(teamCounts.map((t) => [t._id.toString(), t.n]));
  const eMap = new Map(entryCounts.map((e) => [e._id.toString(), e.n]));

  const enriched = users.map((u) => ({
    ...u,
    walletCoins: wMap.get(u._id.toString()) || 0,
    teamsCount: tMap.get(u._id.toString()) || 0,
    entriesCount: eMap.get(u._id.toString()) || 0,
  }));

  return <AdminUsersClient users={serializeDoc(enriched)} />;
}
