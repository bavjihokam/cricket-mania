import { requireUser } from "@/lib/auth";
import { getDb, toObjectId, serializeDoc } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import SeriesLeaderboardClient from "@/components/series/SeriesLeaderboardClient";

export const dynamic = "force-dynamic";

export default async function SeriesPage() {
  const user = await requireUser();
  const db = await getDb();

  const tournaments = await db
    .collection(COLLECTIONS.TOURNAMENTS)
    .find({ isActive: { $ne: false } })
    .sort({ createdAt: -1 })
    .limit(12)
    .toArray();

  const seriesData = [];
  for (const t of tournaments) {
    const matches = await db
      .collection(COLLECTIONS.MATCHES)
      .find({ tournamentId: t._id })
      .sort({ startTime: -1 })
      .toArray();
    if (matches.length === 0) continue;

    const matchIds = matches.map((m) => m._id);

    // Aggregate best points per user per match across the whole tournament series!
    const agg = await db
      .collection(COLLECTIONS.FANTASY_TEAMS)
      .aggregate([
        { $match: { matchId: { $in: matchIds } } },
        {
          $group: {
            _id: { userId: "$userId", matchId: "$matchId" },
            bestMatchPoints: { $max: "$totalPoints" },
            teamsInMatch: { $sum: 1 },
          },
        },
        {
          $group: {
            _id: "$_id.userId",
            seriesPoints: { $sum: "$bestMatchPoints" },
            matchesPlayed: { $sum: 1 },
            totalTeams: { $sum: "$teamsInMatch" },
          },
        },
        { $sort: { seriesPoints: -1, matchesPlayed: -1 } },
        { $limit: 30 },
      ])
      .toArray();

    const uIds = agg.map((a) => a._id).filter(Boolean);
    const [users, profiles] =
      uIds.length > 0
        ? await Promise.all([
            db.collection(COLLECTIONS.USERS).find({ _id: { $in: uIds } }, { projection: { passwordHash: 0 } }).toArray(),
            db.collection(COLLECTIONS.USER_PROFILES).find({ userId: { $in: uIds } }).toArray(),
          ])
        : [[], []];

    const uMap = new Map(users.map((u) => [u._id.toString(), u]));
    const pMap = new Map(profiles.map((p) => [p.userId.toString(), p]));

    const standings = agg.map((row, idx) => {
      const uid = row._id.toString();
      const u = uMap.get(uid);
      const p = pMap.get(uid);
      return {
        rank: idx + 1,
        userId: uid,
        username: u?.username || "player",
        displayName: u?.displayName || "Cricket Player",
        avatarColor: p?.avatarColor || "#00B86B",
        seriesPoints: Math.round((row.seriesPoints || 0) * 10) / 10,
        matchesPlayed: row.matchesPlayed,
        totalTeams: row.totalTeams,
      };
    });

    seriesData.push({
      tournament: t,
      matchCount: matches.length,
      liveCount: matches.filter((m) => m.status === "LIVE").length,
      upcomingCount: matches.filter((m) => m.status === "UPCOMING").length,
      standings,
    });
  }

  return <SeriesLeaderboardClient seriesList={serializeDoc(seriesData)} currentUserId={user._id} />;
}
