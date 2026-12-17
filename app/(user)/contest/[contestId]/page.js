import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getDb, toObjectId, serializeDoc } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import { getAppSettings, isMatchDeadlinePassed } from "@/lib/utils/helpers";
import ContestDetailClient from "@/components/contests/ContestDetailClient";

export const dynamic = "force-dynamic";

export default async function ContestDetailPage({ params }) {
  const user = await requireUser();
  const { contestId } = await params;
  const cid = toObjectId(contestId);
  if (!cid) notFound();

  const db = await getDb();
  const contest = await db.collection(COLLECTIONS.CONTESTS).findOne({ _id: cid });
  if (!contest) notFound();

  const [match, leaderboardRows, userTeams, userEntriesInContest, settings] = await Promise.all([
    db.collection(COLLECTIONS.MATCHES).findOne({ _id: contest.matchId }),
    db
      .collection(COLLECTIONS.LEADERBOARDS)
      .find({ contestId: cid })
      .sort({ rank: 1 })
      .limit(20)
      .toArray(),
    db
      .collection(COLLECTIONS.FANTASY_TEAMS)
      .find({ matchId: contest.matchId, userId: toObjectId(user._id) })
      .sort({ createdAt: 1 })
      .toArray(),
    db
      .collection(COLLECTIONS.CONTEST_ENTRIES)
      .find({ contestId: cid, userId: toObjectId(user._id), status: { $ne: "CANCELLED" } })
      .toArray(),
    getAppSettings(),
  ]);

  if (!match) notFound();
  const deadlinePassed = isMatchDeadlinePassed(match, settings.deadlineMinutesBeforeStart);

  return (
    <ContestDetailClient
      contest={serializeDoc(contest)}
      match={serializeDoc(match)}
      leaderboardRows={serializeDoc(leaderboardRows)}
      userTeams={serializeDoc(userTeams)}
      userEntriesInContest={serializeDoc(userEntriesInContest)}
      deadlinePassed={deadlinePassed}
    />
  );
}
