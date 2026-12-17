import { requireAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/permissions";
import { getDb, serializeDoc } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import AdminTeamsClient from "@/components/admin/AdminTeamsClient";

export const dynamic = "force-dynamic";

export default async function AdminTeamsPage() {
  await requireAdmin(PERMISSIONS.TEAMS_MANAGE);
  const db = await getDb();
  const [teams, counts] = await Promise.all([
    db.collection(COLLECTIONS.REAL_TEAMS).find().sort({ name: 1 }).toArray(),
    db.collection(COLLECTIONS.PLAYERS).aggregate([{ $group: { _id: "$realTeamId", n: { $sum: 1 } } }]).toArray(),
  ]);
  const cMap = new Map(counts.map((c) => [c._id.toString(), c.n]));
  return (
    <AdminTeamsClient
      teams={serializeDoc(teams.map((t) => ({ ...t, playerCount: cMap.get(t._id.toString()) || 0 })))}
    />
  );
}
