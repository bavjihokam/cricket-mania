import { requireUser } from "@/lib/auth";
import { getDb, toObjectId, serializeDoc } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import NotificationsClient from "@/components/profile/NotificationsClient";

export const dynamic = "force-dynamic";

export default async function NotificationsPage() {
  const user = await requireUser();
  const db = await getDb();
  const list = await db
    .collection(COLLECTIONS.NOTIFICATIONS)
    .find({ userId: toObjectId(user._id) })
    .sort({ createdAt: -1 })
    .limit(50)
    .toArray();

  return <NotificationsClient notifications={serializeDoc(list)} />;
}
