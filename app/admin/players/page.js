import { requireAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/permissions";
import { getDb, serializeDoc } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import AdminPlayersClient from "@/components/admin/AdminPlayersClient";

export const dynamic = "force-dynamic";

export default async function AdminPlayersPage() {
  await requireAdmin(PERMISSIONS.PLAYERS_MANAGE);
  const db = await getDb();
  const [players, teams] = await Promise.all([
    db.collection(COLLECTIONS.PLAYERS).find().sort({ teamShortName: 1, credits: -1 }).toArray(),
    db.collection(COLLECTIONS.REAL_TEAMS).find().sort({ name: 1 }).toArray(),
  ]);
  return <AdminPlayersClient players={serializeDoc(players)} teams={serializeDoc(teams)} />;
}
