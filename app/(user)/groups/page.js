import { requireUser } from "@/lib/auth";
import { getDb, toObjectId, serializeDoc } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import GroupsClient from "@/components/social/GroupsClient";

export const dynamic = "force-dynamic";

export default async function GroupsPage() {
  const user = await requireUser();
  const db = await getDb();
  const uid = toObjectId(user._id);

  const [myGroups, follows, suggestedUsers] = await Promise.all([
    db
      .collection(COLLECTIONS.GROUPS)
      .find({ memberIds: uid })
      .sort({ updatedAt: -1 })
      .toArray(),
    db.collection(COLLECTIONS.USER_FOLLOWS).find({ followerId: uid }).toArray(),
    db
      .collection(COLLECTIONS.USERS)
      .find({ _id: { $ne: uid }, status: "ACTIVE" }, { projection: { passwordHash: 0 } })
      .limit(12)
      .toArray(),
  ]);

  const followingIds = new Set(follows.map((f) => f.followingId.toString()));
  const sIds = suggestedUsers.map((u) => u._id);
  const profiles = await db
    .collection(COLLECTIONS.USER_PROFILES)
    .find({ userId: { $in: sIds } })
    .toArray();
  const profMap = new Map(profiles.map((p) => [p.userId.toString(), p]));

  const people = suggestedUsers.map((u) => {
    const p = profMap.get(u._id.toString());
    return {
      _id: u._id.toString(),
      username: u.username,
      displayName: u.displayName,
      avatarColor: p?.avatarColor || "#00B86B",
      contestsWon: p?.stats?.contestsWon || 0,
      totalFantasyPoints: Math.round(p?.stats?.totalFantasyPoints || 0),
      isFollowing: followingIds.has(u._id.toString()),
    };
  });

  return <GroupsClient myGroups={serializeDoc(myGroups)} people={people} />;
}
