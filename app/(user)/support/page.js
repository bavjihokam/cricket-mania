import { requireUser } from "@/lib/auth";
import { getDb, toObjectId, serializeDoc } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import SupportClient from "@/components/support/SupportClient";

export const dynamic = "force-dynamic";

export default async function SupportPage() {
  const user = await requireUser();
  const db = await getDb();
  const tickets = await db
    .collection(COLLECTIONS.SUPPORT_TICKETS)
    .find({ userId: toObjectId(user._id) })
    .sort({ updatedAt: -1 })
    .limit(30)
    .toArray();

  return <SupportClient tickets={serializeDoc(tickets)} />;
}
