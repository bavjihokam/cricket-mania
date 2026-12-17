import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/permissions";
import { getDb, toObjectId, serializeDoc } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import AdminContestDetailClient from "@/components/admin/AdminContestDetailClient";

export const dynamic = "force-dynamic";

export default async function AdminContestDetailPage({ params }) {
  const admin = await requireAdmin(PERMISSIONS.CONTESTS_VIEW);
  const { contestId } = await params;
  const cid = toObjectId(contestId);
  if (!cid) notFound();

  const db = await getDb();
  const contest = await db.collection(COLLECTIONS.CONTESTS).findOne({ _id: cid });
  if (!contest) notFound();

  const [match, upcomingMatches, entries] = await Promise.all([
    db.collection(COLLECTIONS.MATCHES).findOne({ _id: contest.matchId }),
    db.collection(COLLECTIONS.MATCHES).find({ status: { $in: ["UPCOMING", "LIVE"] }, _id: { $ne: contest.matchId } }).sort({ startTime: 1 }).limit(30).toArray(),
    db.collection(COLLECTIONS.CONTEST_ENTRIES).find({ contestId: cid }).sort({ rank: 1, totalPoints: -1 }).limit(200).toArray(),
  ]);

  const userIds = [...new Set(entries.map((e) => e.userId?.toString()).filter(Boolean))].map(toObjectId);
  const teamIds = [...new Set(entries.map((e) => e.fantasyTeamId?.toString()).filter(Boolean))].map(toObjectId);

  const [users, teams, players] = await Promise.all([
    userIds.length ? db.collection(COLLECTIONS.USERS).find({ _id: { $in: userIds } }, { projection: { username: 1, displayName: 1 } }).toArray() : [],
    teamIds.length ? db.collection(COLLECTIONS.FANTASY_TEAMS).find({ _id: { $in: teamIds } }).toArray() : [],
    db.collection(COLLECTIONS.PLAYERS).find({}, { projection: { shortName: 1, category: 1 } }).toArray(),
  ]);

  const uMap = new Map(users.map((u) => [u._id.toString(), u]));
  const tMap = new Map(teams.map((t) => [t._id.toString(), t]));
  const pMap = new Map(players.map((p) => [p._id.toString(), p]));

  const hydratedEntries = entries.map((e) => {
    const u = uMap.get(e.userId?.toString());
    const tm = tMap.get(e.fantasyTeamId?.toString());
    return {
      ...e,
      username: u?.username || "user",
      displayName: u?.displayName || "Player",
      teamName: tm?.teamName || "Team",
      captainName: pMap.get(tm?.captainId?.toString())?.shortName || "—",
      viceCaptainName: pMap.get(tm?.viceCaptainId?.toString())?.shortName || "—",
      playerNames: (tm?.playerIds || []).map((id) => pMap.get(id.toString())?.shortName || "?"),
    };
  });

  return (
    <AdminContestDetailClient
      adminRole={admin.role}
      contest={serializeDoc(contest)}
      match={serializeDoc(match)}
      upcomingMatches={serializeDoc(upcomingMatches)}
      entries={serializeDoc(hydratedEntries)}
    />
  );
}
