import { requireAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/permissions";
import { getDb, serializeDoc } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import AdminMatchesClient from "@/components/admin/AdminMatchesClient";

export const dynamic = "force-dynamic";

export default async function AdminMatchesPage() {
  const admin = await requireAdmin(PERMISSIONS.MATCHES_VIEW);
  const db = await getDb();

  const [matches, tournaments, teams, players, playingXIs] = await Promise.all([
    db.collection(COLLECTIONS.MATCHES).find().sort({ startTime: -1 }).limit(60).toArray(),
    db.collection(COLLECTIONS.TOURNAMENTS).find().sort({ createdAt: -1 }).toArray(),
    db.collection(COLLECTIONS.REAL_TEAMS).find().sort({ name: 1 }).toArray(),
    db.collection(COLLECTIONS.PLAYERS).find().sort({ name: 1 }).toArray(),
    db.collection(COLLECTIONS.PLAYING_XIS).find().toArray(),
  ]);

  return (
    <AdminMatchesClient
      adminRole={admin.role}
      matches={serializeDoc(matches)}
      tournaments={serializeDoc(tournaments)}
      teams={serializeDoc(teams)}
      players={serializeDoc(players)}
      playingXIs={serializeDoc(playingXIs)}
    />
  );
}
