import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getDb, toObjectId, serializeDoc } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import LeaderboardClient from "@/components/leaderboard/LeaderboardClient";

export const dynamic = "force-dynamic";

export default async function LeaderboardPage({ params }) {
  const user = await requireUser();
  const { contestId } = await params;
  const cid = toObjectId(contestId);
  if (!cid) notFound();

  const db = await getDb();
  const contest = await db.collection(COLLECTIONS.CONTESTS).findOne({ _id: cid });
  if (!contest) notFound();

  const uid = toObjectId(user._id);
  const [match, rows, total, myRows, follows] = await Promise.all([
    db.collection(COLLECTIONS.MATCHES).findOne({ _id: contest.matchId }),
    db.collection(COLLECTIONS.LEADERBOARDS).find({ contestId: cid }).sort({ rank: 1 }).limit(20).toArray(),
    db.collection(COLLECTIONS.LEADERBOARDS).countDocuments({ contestId: cid }),
    db
      .collection(COLLECTIONS.LEADERBOARDS)
      .find({ contestId: cid, userId: uid })
      .sort({ rank: 1 })
      .toArray(),
    db.collection(COLLECTIONS.USER_FOLLOWS).find({ followerId: uid }, { projection: { followingId: 1 } }).toArray(),
  ]);

  return (
    <LeaderboardClient
      contest={serializeDoc(contest)}
      match={serializeDoc(match)}
      initialRows={serializeDoc(rows)}
      initialMyRows={serializeDoc(myRows)}
      initialPagination={{ page: 1, limit: 20, total, totalPages: Math.max(1, Math.ceil(total / 20)) }}
      initialFollowingIds={follows.map((f) => f.followingId.toString())}
      currentUserId={user._id}
    />
  );
}
