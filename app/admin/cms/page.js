import { requireAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/permissions";
import { getAppSettings } from "@/lib/utils/helpers";
import AdminCmsClient from "@/components/admin/AdminCmsClient";

export const dynamic = "force-dynamic";

export default async function AdminCmsPage() {
  await requireAdmin(PERMISSIONS.CMS_MANAGE);
  const settings = await getAppSettings();
  return <AdminCmsClient settings={settings} />;
}
