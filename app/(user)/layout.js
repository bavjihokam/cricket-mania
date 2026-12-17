import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getAppSettings } from "@/lib/utils/helpers";
import { isAdminRole } from "@/lib/permissions";
import AppShell from "@/components/common/AppShell";
import { Wrench, Megaphone } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function UserLayout({ children }) {
  const [user, settings] = await Promise.all([requireUser(), getAppSettings()]);

  // Enforce Maintenance Mode for non-admin players (Admins can still preview & manage)
  if (settings.maintenanceMode && !isAdminRole(user.role)) {
    return (
      <div className="min-h-screen bg-[#071321] text-white flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-3xl bg-white/5 border border-white/10 p-8 text-center space-y-4 shadow-2xl">
          <div className="h-14 w-14 rounded-2xl bg-amber-400/20 text-[#FFB020] flex items-center justify-center mx-auto">
            <Wrench className="h-7 w-7" />
          </div>
          <h1 className="text-2xl font-black">Scheduled Maintenance</h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            {settings.maintenanceMessage ||
              "Cricket Mania is undergoing scheduled maintenance. Please check back in a few minutes."}
          </p>
          <p className="text-xs text-slate-400">Your wallet balance, teams &amp; contests are 100% safe.</p>
          <Link href="/" className="cm-btn-primary text-xs inline-flex">
            Back to Home
          </Link>
        </div>
      </div>
    );
  }

  return (
    <AppShell user={user}>
      {settings.maintenanceMode && isAdminRole(user.role) && (
        <div className="mb-4 rounded-2xl bg-amber-50 border border-amber-300 px-4 py-2.5 text-xs font-bold text-amber-900 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2">
            <Wrench className="h-4 w-4 text-amber-600 shrink-0" />
            Maintenance Mode is ACTIVE (visible to Admins only; players see maintenance screen).
          </span>
          <Link href="/admin/cms" className="underline font-black shrink-0">
            Manage CMS →
          </Link>
        </div>
      )}
      {settings.announcementBar && (
        <div className="mb-4 rounded-2xl bg-gradient-to-r from-[#071B2D] to-[#0B3B2E] text-white px-4 py-2.5 text-xs font-bold flex items-center gap-2 shadow-sm">
          <Megaphone className="h-4 w-4 text-[#FFB020] shrink-0" />
          <span>{settings.announcementBar}</span>
        </div>
      )}
      {children}
    </AppShell>
  );
}
