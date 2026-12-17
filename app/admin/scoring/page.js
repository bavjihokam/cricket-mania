import { requireAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/permissions";
import { getDb, serializeDoc } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import AdminScoringClient from "@/components/admin/AdminScoringClient";

export const dynamic = "force-dynamic";

export default async function AdminScoringPage() {
  await requireAdmin(PERMISSIONS.SCORING_VIEW);
  const db = await getDb();
  const [scoringVersions, matches, players, recentPlayerPoints] = await Promise.all([
    db.collection(COLLECTIONS.SCORING_VERSIONS).find().sort({ format: 1, createdAt: -1 }).toArray(),
    db.collection(COLLECTIONS.MATCHES).find().sort({ startTime: -1 }).toArray(),
    db.collection(COLLECTIONS.PLAYERS).find().sort({ name: 1 }).toArray(),
    db.collection(COLLECTIONS.PLAYER_POINTS).find().sort({ updatedAt: -1 }).limit(15).toArray(),
  ]);

  return (
    <AdminScoringClient
      scoringVersions={serializeDoc(scoringVersions)}
      matches={serializeDoc(matches)}
      players={serializeDoc(players)}
      recentPlayerPoints={serializeDoc(recentPlayerPoints)}
    />
  );
}
