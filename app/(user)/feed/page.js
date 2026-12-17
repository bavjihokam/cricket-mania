import { requireUser } from "@/lib/auth";
import { getDb, serializeDoc } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import FeedClient from "@/components/feed/FeedClient";

export const dynamic = "force-dynamic";

export default async function FeedPage() {
  const user = await requireUser();
  const db = await getDb();
  const posts = await db
    .collection(COLLECTIONS.SOCIAL_POSTS)
    .find({})
    .sort({ createdAt: -1 })
    .limit(40)
    .toArray();

  return <FeedClient initialPosts={serializeDoc(posts)} currentUserId={user._id} />;
}
