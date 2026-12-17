import { requireAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/permissions";
import { getDb, serializeDoc } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import { resolveSportsProviderConfig } from "@/lib/sports/provider";
import AdminSystemClient from "@/components/admin/AdminSystemClient";

export const dynamic = "force-dynamic";

export default async function AdminSystemPage() {
  await requireAdmin(PERMISSIONS.SYSTEM_OPS);
  const db = await getDb();

  const [colInfos, apiLogs, sportsStatus] = await Promise.all([
    db.listCollections().toArray(),
    db.collection(COLLECTIONS.SPORTS_API_LOGS).find().sort({ createdAt: -1 }).limit(40).toArray(),
    resolveSportsProviderConfig(),
  ]);

  const collectionStats = await Promise.all(
    colInfos
      .sort((a, b) => a.name.localeCompare(b.name))
      .map(async (c) => ({
        name: c.name,
        count: await db.collection(c.name).countDocuments(),
      }))
  );

  const latestQuota = apiLogs.find((l) => typeof l.hitsToday === "number") || null;

  return (
    <AdminSystemClient
      collectionStats={collectionStats}
      apiLogs={serializeDoc(apiLogs)}
      sportsStatus={sportsStatus}
      quota={latestQuota ? { hitsToday: latestQuota.hitsToday, hitsLimit: latestQuota.hitsLimit || 100 } : null}
    />
  );
}
