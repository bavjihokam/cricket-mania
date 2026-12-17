"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { canAccessAdminSection, PERMISSIONS, ROLE_META } from "@/lib/permissions";
import { logoutAction } from "@/app/actions/auth";
import {
  LayoutDashboard,
  Users,
  Calendar,
  Flag,
  UserCheck,
  Swords,
  Calculator,
  Award,
  Radio,
  Wallet,
  Receipt,
  ShieldOff,
  Gift,
  Bell,
  BarChart3,
  FileText,
  KeyRound,
  Settings,
  Menu,
  X,
  ExternalLink,
  LogOut,
  ShieldCheck,
  Tag,
  LifeBuoy,
  TrendingUp,
  Sliders,
  MessageSquareWarning,
  Cpu,
} from "lucide-react";

const ADMIN_NAV = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, perm: PERMISSIONS.ADMIN_DASHBOARD_VIEW },
  { href: "/admin/users", label: "Users & 360°", icon: Users, perm: PERMISSIONS.USERS_VIEW },
  { href: "/admin/kyc", label: "KYC Queue", icon: ShieldCheck, perm: PERMISSIONS.USERS_MANAGE },
  { href: "/admin/support", label: "Support Desk", icon: LifeBuoy, perm: PERMISSIONS.USERS_VIEW },
  { href: "/admin/matches", label: "Matches", icon: Calendar, perm: PERMISSIONS.MATCHES_VIEW },
  { href: "/admin/teams", label: "Real Teams", icon: Flag, perm: PERMISSIONS.TEAMS_MANAGE },
  { href: "/admin/players", label: "Players", icon: UserCheck, perm: PERMISSIONS.PLAYERS_MANAGE },
  { href: "/admin/contests", label: "Contests", icon: Swords, perm: PERMISSIONS.CONTESTS_VIEW },
  { href: "/admin/coupons", label: "Promo Coupons", icon: Tag, perm: PERMISSIONS.CONTESTS_MANAGE },
  { href: "/admin/scoring", label: "Scoring", icon: Calculator, perm: PERMISSIONS.SCORING_VIEW },
  { href: "/admin/results", label: "Results", icon: Award, perm: PERMISSIONS.RESULTS_FINALIZE },
  { href: "/admin/leaderboards", label: "Live Monitor", icon: Radio, perm: PERMISSIONS.LEADERBOARDS_MONITOR },
  { href: "/admin/finance", label: "Finance & GGR", icon: TrendingUp, perm: PERMISSIONS.REPORTS_VIEW },
  { href: "/admin/wallet", label: "Wallet & Bonus", icon: Wallet, perm: PERMISSIONS.WALLET_VIEW },
  { href: "/admin/deposits", label: "UPI Deposits", icon: Receipt, perm: PERMISSIONS.WALLET_VIEW },
  { href: "/admin/withdrawals", label: "Withdrawals", icon: ShieldOff, perm: PERMISSIONS.WALLET_VIEW },
  { href: "/admin/transactions", label: "Transactions", icon: Receipt, perm: PERMISSIONS.WALLET_VIEW },
  { href: "/admin/referrals", label: "Referrals", icon: Gift, perm: PERMISSIONS.REFERRALS_VIEW },
  { href: "/admin/cms", label: "CMS & Flags", icon: Sliders, perm: PERMISSIONS.CMS_MANAGE },
  { href: "/admin/moderation", label: "Moderation", icon: MessageSquareWarning, perm: PERMISSIONS.MODERATION_MANAGE },
  { href: "/admin/notifications", label: "Notifications", icon: Bell, perm: PERMISSIONS.NOTIFICATIONS_BROADCAST },
  { href: "/admin/reports", label: "Reports", icon: BarChart3, perm: PERMISSIONS.REPORTS_VIEW },
  { href: "/admin/audit-logs", label: "Audit Logs", icon: FileText, perm: PERMISSIONS.AUDIT_LOGS_VIEW },
  { href: "/admin/roles", label: "Roles & RBAC", icon: KeyRound, perm: PERMISSIONS.ROLES_MANAGE },
  { href: "/admin/system", label: "System Ops", icon: Cpu, perm: PERMISSIONS.SYSTEM_OPS },
  { href: "/admin/settings", label: "Settings", icon: Settings, perm: PERMISSIONS.SETTINGS_MANAGE },
];

export default function AdminShell({ admin, children }) {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const visibleNav = ADMIN_NAV.filter((item) =>
    canAccessAdminSection(admin.role, item.perm)
  );
  const roleMeta = ROLE_META[admin.role] || ROLE_META.ADMIN;

  const NavList = ({ onSelect }) => (
    <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
      {visibleNav.map((item) => {
        const Icon = item.icon;
        const active =
          item.href === "/admin"
            ? pathname === "/admin"
            : pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onSelect}
            className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold transition ${
              active
                ? "bg-[#00B86B] text-white shadow-sm"
                : "text-slate-300 hover:bg-white/10 hover:text-white"
            }`}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span className="truncate">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-[#F4F6F8] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-60 bg-[#071321] text-white border-r border-slate-800 fixed inset-y-0 left-0 z-30">
        <div className="h-16 px-4 flex items-center justify-between border-b border-slate-800">
          <Link href="/admin" className="flex items-center gap-2">
            <img src="/images/logo-mark.svg" alt="CM" className="h-8 w-8" />
            <div>
              <p className="text-xs font-black tracking-wide">CRICKET MANIA</p>
              <p className="text-[10px] font-bold text-[#00D97E]">ADMIN CONSOLE</p>
            </div>
          </Link>
        </div>

        <NavList />

        <div className="p-3 border-t border-slate-800 space-y-2">
          <Link
            href="/home"
            className="flex items-center justify-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/15 py-2 text-xs font-bold text-slate-200 transition"
          >
            <ExternalLink className="h-3.5 w-3.5" /> Player App
          </Link>
          <form action={logoutAction}>
            <button
              type="submit"
              className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 py-2 text-xs font-bold text-rose-300 transition"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign Out
            </button>
          </form>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 bg-[#071321] text-white flex flex-col shadow-2xl">
            <div className="h-14 px-4 flex items-center justify-between border-b border-slate-800">
              <span className="text-xs font-black text-[#00D97E]">ADMIN MENU</span>
              <button onClick={() => setDrawerOpen(false)} className="p-1.5 rounded-lg bg-white/10">
                <X className="h-4 w-4" />
              </button>
            </div>
            <NavList onSelect={() => setDrawerOpen(false)} />
          </div>
          <div className="flex-1 bg-black/50" onClick={() => setDrawerOpen(false)} />
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 lg:pl-60 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 text-[#071B2D]"
              aria-label="Open admin menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <p className="text-sm font-black text-[#071B2D]">Cricket Mania Operations</p>
              <p className="text-[11px] text-slate-500 hidden sm:block">
                Server-Verified Governance • Immutable Audit Logging
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold ${roleMeta.badgeClass}`}>
              {roleMeta.label}
            </span>
            <span className="text-xs font-bold text-slate-700 hidden sm:inline">
              @{admin.username}
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
