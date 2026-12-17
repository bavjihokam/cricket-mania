import { requireAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/permissions";
import { getDb, serializeDoc } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import AdminModerationClient from "@/components/admin/AdminModerationClient";

export const dynamic = "force-dynamic";

export default async function AdminModerationPage() {
  await requireAdmin(PERMISSIONS.MODERATION_MANAGE);
  const db = await getDb();

  const [posts, groups, messages, guruTeams] = await Promise.all([
    db.collection(COLLECTIONS.SOCIAL_POSTS).find().sort({ createdAt: -1 }).limit(80).toArray(),
    db.collection(COLLECTIONS.GROUPS).find().sort({ createdAt: -1 }).limit(60).toArray(),
    db.collection(COLLECTIONS.GROUP_MESSAGES).find().sort({ createdAt: -1 }).limit(80).toArray(),
    db.collection(COLLECTIONS.FANTASY_TEAMS).find({ isGuru: true }).sort({ guruPublishedAt: -1 }).limit(60).toArray(),
  ]);

  return (
    <AdminModerationClient
      posts={serializeDoc(posts)}
      groups={serializeDoc(groups)}
      messages={serializeDoc(messages)}
      guruTeams={serializeDoc(guruTeams)}
    />
  );
}
