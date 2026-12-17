import { requireUser } from "@/lib/auth";
import { getDb, toObjectId, serializeDoc } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import WinnersClient from "@/components/winners/WinnersClient";

export const dynamic = "force-dynamic";

export default async function WinnersPage() {
  await requireUser();
  const db = await getDb();

  // Fetch recent completed matches & live/completed top contests with winners
  const matches = await db
    .collection(COLLECTIONS.MATCHES)
    .find({ status: { $in: ["COMPLETED", "LIVE"] } })
    .sort({ startTime: -1 })
    .limit(12)
    .toArray();

  const matchIds = matches.map((m) => m._id);
  const teamIds = [
    ...new Set(matches.flatMap((m) => [m.team1Id?.toString(), m.team2Id?.toString()]).filter(Boolean)),
  ].map(toObjectId);

  const [realTeams, tournaments, contests] = await Promise.all([
    db.collection(COLLECTIONS.REAL_TEAMS).find({ _id: { $in: teamIds } }).toArray(),
    db.collection(COLLECTIONS.TOURNAMENTS).find({}).toArray(),
    db
      .collection(COLLECTIONS.CONTESTS)
      .find({ matchId: { $in: matchIds }, status: { $ne: "CANCELLED" } })
      .sort({ prizePoolCoins: -1 })
      .toArray(),
  ]);

  const rtMap = new Map(realTeams.map((t) => [t._id.toString(), t]));
  const trMap = new Map(tournaments.map((t) => [t._id.toString(), t]));

  const showcase = [];
  for (const m of matches) {
    const mContests = contests.filter((c) => c.matchId.equals(m._id));
    if (mContests.length === 0) continue;
    const topContest = mContests[0];

    const entries = await db
      .collection(COLLECTIONS.CONTEST_ENTRIES)
      .find({ contestId: topContest._id, status: { $ne: "CANCELLED" } })
      .sort({ rank: 1, totalPoints: -1 })
      .limit(5)
      .toArray();

    if (entries.length === 0) continue;

    const uIds = [...new Set(entries.map((e) => e.userId.toString()))].map(toObjectId);
    const ftIds = entries.map((e) => e.fantasyTeamId);
    const [users, profiles, fTeams, players] = await Promise.all([
      db.collection(COLLECTIONS.USERS).find({ _id: { $in: uIds } }).toArray(),
      db.collection(COLLECTIONS.USER_PROFILES).find({ userId: { $in: uIds } }).toArray(),
      db.collection(COLLECTIONS.FANTASY_TEAMS).find({ _id: { $in: ftIds } }).toArray(),
      db.collection(COLLECTIONS.PLAYERS).find({ realTeamId: { $in: [m.team1Id, m.team2Id] } }).toArray(),
    ]);

    const uMap = new Map(users.map((u) => [u._id.toString(), u]));
    const pMap = new Map(profiles.map((p) => [p.userId.toString(), p]));
    const ftMap = new Map(fTeams.map((t) => [t._id.toString(), t]));

    const winners = entries.map((e, idx) => {
      const u = uMap.get(e.userId.toString());
      const prof = pMap.get(e.userId.toString());
      const ft = ftMap.get(e.fantasyTeamId.toString());
      return {
        entryId: e._id.toString(),
        rank: e.rank || idx + 1,
        userId: e.userId.toString(),
        username: u?.username || "champion",
        displayName: u?.displayName || "Cricket Champion",
        avatarColor: prof?.avatarColor || "#00B86B",
        totalPoints: e.totalPoints || ft?.totalPoints || 0,
        prizeWonCoins: e.prizeWonCoins || (idx === 0 ? Math.round((topContest.prizePoolCoins || 1000) * 0.4) : 0),
        team: ft || null,
      };
    });

    showcase.push({
      match: {
        ...m,
        team1: rtMap.get(m.team1Id?.toString()) || { shortName: m.team1Short, logoUrl: "/images/teams/default.svg" },
        team2: rtMap.get(m.team2Id?.toString()) || { shortName: m.team2Short, logoUrl: "/images/teams/default.svg" },
        tournament: trMap.get(m.tournamentId?.toString()) || { name: "Cricket Mania Series" },
      },
      contest: topContest,
      winners,
      players,
    });
  }

  return <WinnersClient showcase={serializeDoc(showcase)} />;
}
