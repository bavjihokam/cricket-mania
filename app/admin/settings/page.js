import { requireAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/permissions";
import { getAppSettings } from "@/lib/utils/helpers";
import { isFirebaseAdminConfigured } from "@/lib/firebase-admin";
import { resolveSportsProviderConfig } from "@/lib/sports/provider";
import { getDb } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import AdminSettingsClient from "@/components/admin/AdminSettingsClient";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  await requireAdmin(PERMISSIONS.SETTINGS_MANAGE);
  const db = await getDb();
  const [settings, sportsStatus, lastQuotaLog] = await Promise.all([
    getAppSettings(),
    resolveSportsProviderConfig(),
    db.collection(COLLECTIONS.SPORTS_API_LOGS).findOne(
      { hitsToday: { $type: "number" } },
      { sort: { createdAt: -1 } }
    ),
  ]);

  // Never send stored API key string to browser
  const safeSettings = {
    ...settings,
    sportsApiKey: "",
    hasSavedSportsApiKey: Boolean(settings.sportsApiKey || sportsStatus.configured),
  };

  return (
    <AdminSettingsClient
      settings={safeSettings}
      envStatus={{
        firebaseConfigured: isFirebaseAdminConfigured(),
        sportsConfigured: sportsStatus.configured,
        sportsProviderLabel: sportsStatus.providerLabel,
        hitsToday: lastQuotaLog?.hitsToday ?? null,
        hitsLimit: lastQuotaLog?.hitsLimit ?? null,
      }}
    />
  );
}
