import { requireAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/permissions";
import { getDb, serializeDoc } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import { getSportsProviderStatus } from "@/lib/sports/provider";
import AdminLiveMonitorClient from "@/components/admin/AdminLiveMonitorClient";

export const dynamic = "force-dynamic";

export default async function AdminLeaderboardsPage() {
  await requireAdmin(PERMISSIONS.LEADERBOARDS_MONITOR);
  const db = await getDb();

  const [liveMatches, activeContests, topLeaderboards, apiLogs] = await Promise.all([
    db.collection(COLLECTIONS.MATCHES).find({ status: "LIVE" }).toArray(),
    db
      .collection(COLLECTIONS.CONTESTS)
      .find({ status: { $in: ["OPEN", "LIVE", "PAUSED"] } })
      .sort({ joinedCount: -1 })
      .limit(25)
      .toArray(),
    db.collection(COLLECTIONS.LEADERBOARDS).find().sort({ totalPoints: -1 }).limit(12).toArray(),
    db.collection(COLLECTIONS.SPORTS_API_LOGS).find().sort({ createdAt: -1 }).limit(12).toArray(),
  ]);

  return (
    <AdminLiveMonitorClient
      liveMatches={serializeDoc(liveMatches)}
      activeContests={serializeDoc(activeContests)}
      topLeaderboards={serializeDoc(topLeaderboards)}
      sportsStatus={getSportsProviderStatus()}
      apiLogs={serializeDoc(apiLogs)}
    />
  );
}
