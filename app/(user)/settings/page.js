import { requireUser } from "@/lib/auth";
import SettingsClient from "@/components/profile/SettingsClient";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await requireUser();
  return <SettingsClient initialPrefs={user.profile?.notificationPrefs} />;
}
