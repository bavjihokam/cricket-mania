import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getDb, toObjectId, serializeDoc } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import { computeSkillScore } from "@/models/index";
import GroupChatClient from "@/components/social/GroupChatClient";

export const dynamic = "force-dynamic";

export default async function GroupDetailPage({ params }) {
  const user = await requireUser();
  const { groupId } = await params;
  const gid = toObjectId(groupId);
  if (!gid) notFound();

  const db = await getDb();
  const uid = toObjectId(user._id);
  const group = await db.collection(COLLECTIONS.GROUPS).findOne({ _id: gid, memberIds: uid });
  if (!group) notFound();

  const memberIds = group.memberIds || [];
  const [messages, members, profiles] = await Promise.all([
    db
      .collection(COLLECTIONS.GROUP_MESSAGES)
      .find({ groupId: gid })
      .sort({ createdAt: -1 })
      .limit(60)
      .toArray(),
    db.collection(COLLECTIONS.USERS).find({ _id: { $in: memberIds } }, { projection: { passwordHash: 0 } }).toArray(),
    db.collection(COLLECTIONS.USER_PROFILES).find({ userId: { $in: memberIds } }).toArray(),
  ]);

  const profMap = new Map(profiles.map((p) => [p.userId.toString(), p]));
  const leaderboard = members
    .map((m) => {
      const p = profMap.get(m._id.toString());
      const st = p?.stats || {};
      const skill = computeSkillScore({
        teamsCount: st.teamsCreated || 2,
        entriesCount: st.contestsJoined || 1,
        winsCount: st.contestsWon || 0,
        totalPoints: st.totalFantasyPoints || 0,
        referralsCount: 0,
      });
      return {
        userId: m._id.toString(),
        username: m.username,
        displayName: m.displayName,
        avatarColor: p?.avatarColor || "#00B86B",
        totalPoints: Math.round(st.totalFantasyPoints || 0),
        contestsWon: st.contestsWon || 0,
        skillScore: skill.skillScore,
      };
    })
    .sort((a, b) => b.skillScore - a.skillScore || b.totalPoints - a.totalPoints);

  return (
    <GroupChatClient
      group={serializeDoc(group)}
      initialMessages={serializeDoc(messages.reverse())}
      leaderboard={leaderboard}
      currentUserId={user._id}
    />
  );
}
