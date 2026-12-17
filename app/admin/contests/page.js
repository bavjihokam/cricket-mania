import { requireAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/permissions";
import { getDb, serializeDoc } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import AdminContestsClient from "@/components/admin/AdminContestsClient";

export const dynamic = "force-dynamic";

export default async function AdminContestsPage() {
  await requireAdmin(PERMISSIONS.CONTESTS_VIEW);
  const db = await getDb();
  const [contests, matches] = await Promise.all([
    db.collection(COLLECTIONS.CONTESTS).find().sort({ createdAt: -1 }).limit(100).toArray(),
    db.collection(COLLECTIONS.MATCHES).find().sort({ startTime: -1 }).toArray(),
  ]);
  return <AdminContestsClient contests={serializeDoc(contests)} matches={serializeDoc(matches)} />;
}
