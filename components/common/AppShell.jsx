"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Trophy,
  CalendarDays,
  Swords,
  Wallet,
  User,
  Bell,
  Shield,
  Coins,
  Users,
  Gift,
  Settings,
  LogOut,
  Crown,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  Menu,
  X,
  LifeBuoy,
  HelpCircle,
  BookOpen,
  Palette,
  PlusCircle,
  Banknote,
  Newspaper,
  Medal,
  Languages,
} from "lucide-react";
import { logoutAction } from "@/app/actions/auth";
import { useSocket } from "@/hooks/useSocket";
import { useUIStore } from "@/stores/useUIStore";
import { useLang } from "@/components/common/LangProvider";
import { useEffect, useState } from "react";

const NAV_ITEMS = [
  { href: "/home", key: "cricket", icon: Trophy, match: ["/home", "/matches", "/match"] },
  { href: "/my-matches", key: "myMatches", icon: CalendarDays, match: ["/my-matches"] },
  { href: "/my-contests", key: "contests", icon: Swords, match: ["/my-contests", "/contests", "/contest", "/leaderboard"] },
  { href: "/wallet", key: "wallet", icon: Wallet, match: ["/wallet", "/deposit", "/withdraw", "/transactions"] },
  { href: "/profile", key: "profile", icon: User, match: ["/profile", "/referrals", "/settings", "/my-teams"] },
];

export default function AppShell({ user, children }) {
  const pathname = usePathname();
  const addToast = useUIStore((s) => s.addToast);
  const { lang, toggleLang, t, tx } = useLang();
  const [unreadCount, setUnreadCount] = useState(Number(user?.unreadNotifications || 0));
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [theme, setTheme] = useState("navy");

  useEffect(() => {
    try {
      const saved = localStorage.getItem("cm_theme") || "navy";
      setTheme(saved);
      document.documentElement.setAttribute("data-theme", saved);
    } catch {}
  }, []);

  function handleToggleLang() {
    const next = toggleLang();
    addToast(
      next === "hi"
        ? "भाषा हिंदी में बदल गई! पूरा ऐप अब हिंदी में है।"
        : "Language switched to English!",
      "success"
    );
  }

  function toggleTheme() {
    const next = theme === "navy" ? "crimson" : "navy";
    setTheme(next);
    try {
      localStorage.setItem("cm_theme", next);
      document.documentElement.setAttribute("data-theme", next);
    } catch {}
    addToast(
      next === "crimson"
        ? tx("Switched to Dream11 Crimson Theme!", "Dream11 क्रिमसन थीम चालू हो गई!")
        : tx("Switched to Cricket Mania Navy Theme!", "क्रिकेट मेनिया नेवी थीम चालू हो गई!"),
      "success"
    );
  }

  useSocket({
    userId: user?._id,
    onEvent: (event, data) => {
      if (event === "notification:new" && data?.title) {
        setUnreadCount((c) => c + 1);
        addToast(`${data.title}: ${data.message || ""}`, "success");
      }
    },
  });

  const isAdmin = user?.role && user.role !== "USER";
  const initials = (user?.displayName || user?.username || "CM")
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F6F8] pb-20 md:pb-0">
      {/* Top Dark Navy Header */}
      <header className="sticky top-0 z-40 bg-[#071B2D] text-white border-b border-slate-800/80 shadow-md">
        <div className="max-w-7xl mx-auto px-2.5 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2">
          {/* Left: Dream11 Profile Drawer Trigger + Brand Logo (Overlap-Free on Mobile) */}
          <div className="flex items-center gap-2 sm:gap-5 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="relative flex items-center justify-center rounded-full p-0.5 ring-2 ring-[#00D97E]/70 hover:ring-white transition shrink-0"
              aria-label="Open Dream11 Menu Drawer"
              title="Profile & Quick Menu"
            >
              <span
                className="h-7 w-7 sm:h-8 sm:w-8 rounded-full flex items-center justify-center text-[10px] sm:text-[11px] font-black text-white"
                style={{ backgroundColor: user?.profile?.avatarColor || "#00B86B" }}
              >
                {initials}
              </span>
              <span className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full bg-white text-[#071B2D] flex items-center justify-center shadow">
                <Menu className="h-2.5 w-2.5" />
              </span>
            </button>

            <Link href="/home" className="flex items-center gap-1.5 min-w-0 shrink-0">
              <img src="/images/logo.svg" alt="Cricket Mania" className="h-8 w-auto hidden sm:block shrink-0" />
              <div className="flex items-center gap-1.5 sm:hidden min-w-0">
                <img src="/images/logo-mark.svg" alt="Cricket Mania" className="h-7 w-7 shrink-0" />
                <span className="font-black text-[13px] leading-none tracking-tight whitespace-nowrap">
                  CRICKET <span className="text-[#00D97E]">MANIA</span>
                </span>
              </div>
            </Link>

            {/* Desktop Primary Navigation */}
            <nav className="hidden lg:flex items-center gap-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = item.match.some((p) => pathname === p || pathname.startsWith(`${p}/`));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap ${
                      active
                        ? "bg-[#00B86B] text-white shadow-sm"
                        : "text-slate-300 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {t(item.key)}
                  </Link>
                );
              })}
              <Link
                href="/my-teams"
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap ${
                  pathname.startsWith("/my-teams")
                    ? "bg-white/15 text-[#00D97E]"
                    : "text-slate-300 hover:bg-white/10 hover:text-white"
                }`}
              >
                <Users className="h-4 w-4" />
                {t("myTeams")}
              </Link>
            </nav>
          </div>

          {/* Right Action Cluster (Clean & Compact on Mobile — No Duplicate Avatar!) */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {isAdmin && (
              <Link
                href="/admin"
                className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-amber-400/15 border border-amber-400/40 px-2.5 py-1.5 text-xs font-bold text-amber-300 hover:bg-amber-400/25 transition"
              >
                <Shield className="h-3.5 w-3.5" />
                <span>{tx("Admin", "एडमिन")}</span>
              </Link>
            )}

            {/* INR Wallet Balance Pill + Quick Add Cash (+) */}
            <div className="flex items-center rounded-full bg-white/10 border border-white/15 overflow-hidden shrink-0">
              <Link
                href="/wallet"
                className="flex items-center gap-1 hover:bg-white/10 pl-2.5 pr-1.5 py-1.5 transition"
                title="Wallet Balance"
              >
                <span className="text-[11px] font-black text-[#00D97E]">₹</span>
                <span className="text-[11px] sm:text-xs font-extrabold tabular-nums">
                  {Number(user?.wallet?.totalCoins || 0).toLocaleString("en-IN")}
                </span>
              </Link>
              <Link
                href="/deposit"
                className="bg-[#00B86B] hover:bg-[#009656] px-2 py-1.5 text-xs font-black text-white transition"
                title="Add Cash via UPI"
              >
                +
              </Link>
            </div>

            {/* Notifications Bell */}
            <Link
              href="/notifications"
              className="relative p-1.5 sm:p-2 rounded-xl bg-white/10 hover:bg-white/15 transition shrink-0"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4 text-slate-200" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-[#E5484D] text-[9px] font-extrabold text-white flex items-center justify-center">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </Link>

            {/* Desktop-only Profile Chip (Mobile uses Left Dream11 Drawer Avatar) */}
            <Link
              href="/profile"
              className="hidden md:flex items-center gap-2 rounded-full pl-1 pr-2.5 py-1 bg-white/10 hover:bg-white/15 transition"
            >
              <span
                className="h-7 w-7 rounded-full flex items-center justify-center text-[11px] font-extrabold text-white shrink-0"
                style={{ backgroundColor: user?.profile?.avatarColor || "#00B86B" }}
              >
                {initials}
              </span>
              <span className="hidden xl:inline text-xs font-bold max-w-[100px] truncate">
                @{user?.username}
              </span>
            </Link>

            <form action={logoutAction} className="hidden md:block">
              <button
                type="submit"
                className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition"
                title="Logout"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>

        {/* Dream11 Quick Feature Ribbon (Mobile + Desktop) */}
        <div className="bg-[#071321] border-t border-slate-800/80">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 h-10 flex items-center justify-between gap-3 text-[11px] text-slate-300 overflow-x-auto no-scrollbar">
            <div className="flex items-center gap-3 sm:gap-5 shrink-0">
              <Link
                href="/winners"
                className={`inline-flex items-center gap-1 font-bold transition ${
                  pathname.startsWith("/winners") ? "text-[#FFB020]" : "hover:text-[#FFB020]"
                }`}
              >
                <Crown className="h-3.5 w-3.5 text-[#FFB020]" /> {t("winners")}
              </Link>
              <Link
                href="/series"
                className={`inline-flex items-center gap-1 font-bold transition ${
                  pathname.startsWith("/series") ? "text-[#00D97E]" : "hover:text-[#00D97E]"
                }`}
              >
                <Medal className="h-3.5 w-3.5 text-amber-300" /> {t("series")}
              </Link>
              <Link
                href="/feed"
                className={`inline-flex items-center gap-1 font-bold transition ${
                  pathname.startsWith("/feed") ? "text-rose-400" : "hover:text-rose-400"
                }`}
              >
                <Newspaper className="h-3.5 w-3.5 text-rose-400" /> {t("feed")}
              </Link>
              <Link
                href="/rewards"
                className={`inline-flex items-center gap-1 font-bold transition ${
                  pathname.startsWith("/rewards") ? "text-[#00D97E]" : "hover:text-[#00D97E]"
                }`}
              >
                <Sparkles className="h-3.5 w-3.5 text-[#00D97E]" /> {t("rewards")} ({Number(user?.wallet?.dreamCoins || 0)} DC)
              </Link>
              <Link
                href="/groups"
                className={`inline-flex items-center gap-1 font-bold transition ${
                  pathname.startsWith("/groups") ? "text-sky-400" : "hover:text-sky-400"
                }`}
              >
                <MessageCircle className="h-3.5 w-3.5 text-sky-400" /> {t("groups")}
              </Link>
              <Link
                href="/kyc"
                className={`inline-flex items-center gap-1 font-bold transition ${
                  pathname.startsWith("/kyc") ? "text-[#00D97E]" : "hover:text-[#00D97E]"
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" /> {t("kyc")}
              </Link>
              <Link
                href="/support"
                className={`inline-flex items-center gap-1 font-bold transition ${
                  pathname.startsWith("/support") ? "text-[#00D97E]" : "hover:text-[#00D97E]"
                }`}
              >
                <LifeBuoy className="h-3.5 w-3.5 text-amber-300" /> {t("help")}
              </Link>
              <button
                type="button"
                onClick={handleToggleLang}
                className="inline-flex items-center gap-1 rounded-md bg-white/10 hover:bg-white/20 px-2 py-0.5 text-[10px] font-black text-white"
              >
                <Languages className="h-3 w-3 text-[#00D97E]" /> {lang === "en" ? "हिंदी" : "EN"}
              </button>
              <Link href="/deposit" className="hover:text-[#00D97E] font-bold text-[#00D97E] transition">
                {t("addCash")}
              </Link>
              <Link href="/withdraw" className="hidden sm:inline hover:text-[#00D97E] transition">
                {t("withdraw")}
              </Link>
              <Link href="/referrals" className="hidden lg:inline-flex items-center gap-1 hover:text-[#00D97E] transition">
                <Gift className="h-3 w-3 text-[#FFB020]" /> {t("referAndEarn")}
              </Link>
              <Link href="/points-system" className="hidden xl:inline hover:text-[#00D97E] transition">
                {t("pointsSystem")}
              </Link>
            </div>
            <span className="hidden xl:inline text-[10px] font-semibold text-emerald-400/90 shrink-0">
              {t("headerTagline")}
            </span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-4 sm:py-6">
        {children}
      </main>

      {/* Dream11 Slide-Out Profile Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
          />
          <aside className="relative z-10 w-[300px] max-w-[85vw] bg-white h-full shadow-2xl flex flex-col overflow-hidden">
            {/* Drawer Header */}
            <div className="bg-gradient-to-br from-[#071321] via-[#071B2D] to-[#0E314E] text-white p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <Link
                  href="/profile"
                  onClick={() => setDrawerOpen(false)}
                  className="flex items-center gap-3 min-w-0"
                >
                  <span
                    className="h-12 w-12 rounded-full flex items-center justify-center text-base font-black text-white ring-2 ring-[#00D97E] shrink-0"
                    style={{ backgroundColor: user?.profile?.avatarColor || "#00B86B" }}
                  >
                    {initials}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-black truncate">{user?.displayName}</p>
                    <p className="text-[11px] text-slate-300 truncate">@{user?.username}</p>
                  </div>
                </Link>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20"
                  aria-label="Close drawer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Balance Card Inside Drawer */}
              <div className="rounded-2xl bg-white/10 border border-white/15 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-300">{t("myBalance")}</span>
                  <span className="text-base font-black text-[#00D97E] tabular-nums">
                    ₹{Number(user?.wallet?.totalCoins || 0).toLocaleString("en-IN")}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    href="/deposit"
                    onClick={() => setDrawerOpen(false)}
                    className="rounded-xl bg-[#00B86B] hover:bg-[#009656] py-2 text-[11px] font-black text-center text-white inline-flex items-center justify-center gap-1"
                  >
                    <PlusCircle className="h-3.5 w-3.5" /> {t("addCashPlain")}
                  </Link>
                  <Link
                    href="/withdraw"
                    onClick={() => setDrawerOpen(false)}
                    className="rounded-xl bg-white text-[#071B2D] hover:bg-slate-100 py-2 text-[11px] font-black text-center inline-flex items-center justify-center gap-1"
                  >
                    <Banknote className="h-3.5 w-3.5 text-[#00B86B]" /> {t("withdraw")}
                  </Link>
                </div>
              </div>
            </div>

            {/* Drawer Nav Links */}
            <div className="flex-1 overflow-y-auto p-3 space-y-1 text-xs font-bold text-[#071B2D]">
              {[
                { href: "/winners", label: t("winners"), icon: Crown, color: "text-[#FFB020]" },
                { href: "/series", label: t("drawerSeries"), icon: Medal, color: "text-amber-500" },
                { href: "/feed", label: t("drawerFeed"), icon: Newspaper, color: "text-rose-500" },
                {
                  href: "/rewards",
                  label: `${t("drawerRewards")} (${Number(user?.wallet?.dreamCoins || 0)} DC)`,
                  icon: Sparkles,
                  color: "text-[#00B86B]",
                },
                { href: "/groups", label: t("drawerGroups"), icon: MessageCircle, color: "text-sky-500" },
                { href: "/kyc", label: t("drawerKyc"), icon: ShieldCheck, color: "text-emerald-600" },
                { href: "/transactions", label: t("drawerPassbook"), icon: Wallet, color: "text-slate-600" },
                { href: "/referrals", label: t("drawerRefer"), icon: Gift, color: "text-[#FFB020]" },
                { href: "/support", label: t("drawerSupport"), icon: LifeBuoy, color: "text-rose-500" },
                { href: "/points-system", label: t("drawerPoints"), icon: BookOpen, color: "text-indigo-500" },
                { href: "/how-to-play", label: t("drawerHowToPlay"), icon: HelpCircle, color: "text-slate-500" },
                { href: "/settings", label: t("drawerSettings"), icon: Settings, color: "text-slate-500" },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setDrawerOpen(false)}
                    className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-slate-100 transition"
                  >
                    <Icon className={`h-4 w-4 shrink-0 ${item.color}`} />
                    <span>{item.label}</span>
                  </Link>
                );
              })}

              {/* Dream11 Theme & Language Switchers */}
              <div className="grid grid-cols-2 gap-2 pt-2">
                <button
                  type="button"
                  onClick={toggleTheme}
                  className="flex items-center justify-center gap-1.5 px-2.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 hover:bg-slate-100 transition text-[11px]"
                >
                  <Palette className="h-3.5 w-3.5 text-rose-600" />
                  <span>{theme === "crimson" ? t("themeCrimson") : t("themeNavy")}</span>
                </button>
                <button
                  type="button"
                  onClick={handleToggleLang}
                  className="flex items-center justify-center gap-1.5 px-2.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 hover:bg-slate-100 transition text-[11px]"
                >
                  <Languages className="h-3.5 w-3.5 text-[#00B86B]" />
                  <span>{lang === "hi" ? "हिंदी (EN)" : "English (हिंदी)"}</span>
                </button>
              </div>

              {isAdmin && (
                <Link
                  href="/admin"
                  onClick={() => setDrawerOpen(false)}
                  className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 mt-2"
                >
                  <Shield className="h-4 w-4 text-amber-600" />
                  <span>{t("adminConsole")}</span>
                </Link>
              )}
            </div>

            <div className="p-3 border-t border-slate-200">
              <form action={logoutAction}>
                <button
                  type="submit"
                  className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-black transition"
                >
                  <LogOut className="h-4 w-4" /> {t("signOut")}
                </button>
              </form>
            </div>
          </aside>
        </div>
      )}

      {/* Mobile Bottom Navigation Bar */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-slate-200 shadow-[0_-4px_18px_rgba(7,27,45,0.08)]">
        <div className="grid grid-cols-5 h-16">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = item.match.some((p) => pathname === p || pathname.startsWith(`${p}/`));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center gap-1 text-[10px] font-bold transition ${
                  active ? "text-[#00B86B]" : "text-slate-500"
                }`}
              >
                <div
                  className={`p-1.5 rounded-xl transition ${
                    active ? "bg-emerald-50 text-[#00B86B]" : ""
                  }`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <span>{t(item.key)}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
