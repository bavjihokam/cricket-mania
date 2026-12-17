"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import MatchCard from "@/components/matches/MatchCard";
import CountdownBadge from "@/components/common/CountdownBadge";
import EmptyState from "@/components/common/EmptyState";
import VirtualCoinBanner from "@/components/common/VirtualCoinBanner";
import {
  Search,
  RefreshCw,
  Flame,
  Trophy,
  Sparkles,
  Filter,
  ArrowRight,
  Award,
  ChevronLeft,
  ChevronRight,
  Crown,
  Gift,
  MessageCircle,
  Bell,
} from "lucide-react";
import { useUIStore } from "@/stores/useUIStore";
import { useLang } from "@/components/common/LangProvider";

const SPORT_TABS = [
  { key: "CRICKET", label: "Cricket", labelHi: "क्रिकेट", emoji: "🏏", active: true },
  {
    key: "FOOTBALL",
    label: "Football",
    labelHi: "फ़ुटबॉल",
    emoji: "⚽",
    rules: "11 Players • 1 GK, 3–5 DEF, 3–5 MID, 1–3 FWD • 100 Cr",
    rulesHi: "11 खिलाड़ी • 1 GK, 3–5 DEF, 3–5 MID, 1–3 FWD • 100 क्रेडिट्स",
  },
  {
    key: "KABADDI",
    label: "Kabaddi",
    labelHi: "कबड्डी",
    emoji: "🤼",
    rules: "7 Players • 2–4 DEF, 1–2 AR, 1–3 RAID • 100 Cr",
    rulesHi: "7 खिलाड़ी • 2–4 DEF, 1–2 AR, 1–3 RAID • 100 क्रेडिट्स",
  },
  {
    key: "BASKETBALL",
    label: "Basketball",
    labelHi: "बास्केटबॉल",
    emoji: "🏀",
    rules: "8 Players • PG, SG, SF, PF, C • Star Player 2x",
    rulesHi: "8 खिलाड़ी • PG, SG, SF, PF, C • स्टार प्लेयर 2x",
  },
];

const PROMO_BANNERS = [
  {
    badge: "DEPOSIT OFFER • CODE: WELCOME50",
    badgeHi: "डिपॉज़िट ऑफ़र • कोड: WELCOME50",
    title: "Add ₹100+ via UPI & Get ₹50 Extra Cash Bonus!",
    titleHi: "UPI से ₹100+ जोड़ें और ₹50 एक्स्ट्रा कैश बोनस पाएं!",
    subtitle: "Scan instant UPI QR, submit UTR, and unlock bonus cash for Mega Contests.",
    subtitleHi: "तुरंत UPI QR स्कैन करें, UTR सबमिट करें और मेगा कॉन्टेस्ट के लिए बोनस कैश अनलॉक करें।",
    cta: "Add Cash Now",
    ctaHi: "अभी पैसे जोड़ें",
    href: "/deposit",
    grad: "from-[#071B2D] via-[#0B3542] to-[#007B4B]",
  },
  {
    badge: "REWARDS SHOP • DREAMCOINS",
    badgeHi: "रिवॉर्ड्स शॉप • ड्रीमकॉइन्स",
    title: "Redeem DreamCoins for ₹25 & 50% OFF Contest Passes",
    titleHi: "₹25 और 50% OFF कॉन्टेस्ट पास के लिए ड्रीमकॉइन्स रिडीम करें",
    subtitle: "Earn DreamCoins on every contest entry or apply code MEGA25 right now!",
    subtitleHi: "हर कॉन्टेस्ट एंट्री पर ड्रीमकॉइन्स कमाएं या अभी कोड MEGA25 लागू करें!",
    cta: "Open Rewards Shop",
    ctaHi: "रिवॉर्ड्स शॉप खोलें",
    href: "/rewards",
    grad: "from-[#1A1334] via-[#071B2D] to-[#7A4B00]",
  },
  {
    badge: "HALL OF CHAMPIONS • WINNERS",
    badgeHi: "हॉल ऑफ़ चैंपियंस • विजेता",
    title: "Inspect Rank #1 Mega Contest Winning Teams",
    titleHi: "रैंक #1 मेगा कॉन्टेस्ट विजेता टीमें देखें",
    subtitle: "Check Guru Teams, pick winning combinations in 1-tap, and climb the ranks.",
    subtitleHi: "गुरु टीमें देखें, 1-टैप में विनिंग कॉम्बिनेशन चुनें और रैंक में ऊपर बढ़ें।",
    cta: "See Winners",
    ctaHi: "विजेता देखें",
    href: "/winners",
    grad: "from-[#071B2D] via-[#1B2B4B] to-[#0E4A36]",
  },
  {
    badge: "GROUPS & LIVE CHAT",
    badgeHi: "ग्रुप्स और लाइव चैट",
    title: "Create a Private Cricket Club & Challenge Friends",
    titleHi: "प्राइवेट क्रिकेट क्लब बनाएं और दोस्तों को चुनौती दें",
    subtitle: "Join GRP-CHAMPS or create your own group with live Socket.IO match chat!",
    subtitleHi: "GRP-CHAMPS से जुड़ें या लाइव मैच चैट के साथ अपना ग्रुप बनाएं!",
    cta: "Open Groups",
    ctaHi: "ग्रुप्स खोलें",
    href: "/groups",
    grad: "from-[#0B2239] via-[#071B2D] to-[#0B4D6C]",
  },
];

export default function HomeLobbyClient({
  matches,
  tournaments,
  user,
  myActiveMatches = [],
  reminderMatchIds = [],
  promoBanners = null,
  featureFlags = null,
  mode = "home",
}) {
  const router = useRouter();
  const addToast = useUIStore((s) => s.addToast);
  const { isHi, t, tx } = useLang();
  const banners = useMemo(
    () => (Array.isArray(promoBanners) && promoBanners.length > 0 ? promoBanners : PROMO_BANNERS),
    [promoBanners]
  );
  const multiSportEnabled = featureFlags?.enableMultiSport !== false;
  const [sportTab, setSportTab] = useState("CRICKET");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [tournamentFilter, setTournamentFilter] = useState("ALL");
  const [refreshing, setRefreshing] = useState(false);
  const [bannerIdx, setBannerIdx] = useState(0);
  const reminderSet = useMemo(() => new Set(reminderMatchIds || []), [reminderMatchIds]);

  useEffect(() => {
    if (mode !== "home" || banners.length <= 1) return;
    const timer = setInterval(() => {
      setBannerIdx((i) => (i + 1) % banners.length);
    }, 5500);
    return () => clearInterval(timer);
  }, [mode, banners.length]);

  const [pullStartY, setPullStartY] = useState(null);
  const [pullDistance, setPullDistance] = useState(0);

  function triggerRefresh() {
    setRefreshing(true);
    router.refresh();
    setTimeout(() => setRefreshing(false), 650);
  }

  function handleTouchStart(e) {
    if (window.scrollY === 0) setPullStartY(e.touches[0].clientY);
  }
  function handleTouchMove(e) {
    if (pullStartY !== null) {
      setPullDistance(Math.max(0, Math.min(90, e.touches[0].clientY - pullStartY)));
    }
  }
  function handleTouchEnd() {
    if (pullDistance > 55) triggerRefresh();
    setPullStartY(null);
    setPullDistance(0);
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (matches || []).filter((m) => {
      if (statusFilter !== "ALL" && m.status !== statusFilter) return false;
      if (tournamentFilter !== "ALL" && m.tournamentId !== tournamentFilter) return false;
      if (!q) return true;
      return (
        (m.title || "").toLowerCase().includes(q) ||
        (m.venue || "").toLowerCase().includes(q) ||
        (m.team1?.name || "").toLowerCase().includes(q) ||
        (m.team2?.name || "").toLowerCase().includes(q) ||
        (m.team1Short || "").toLowerCase().includes(q) ||
        (m.team2Short || "").toLowerCase().includes(q) ||
        (m.tournament?.name || "").toLowerCase().includes(q)
      );
    });
  }, [matches, search, statusFilter, tournamentFilter]);

  const liveMatches = filtered.filter((m) => m.status === "LIVE");
  const upcomingMatches = filtered.filter((m) => m.status === "UPCOMING");
  const completedMatches = filtered.filter((m) => m.status === "COMPLETED");
  const featuredMatches = (matches || []).filter((m) => m.isFeatured && m.status !== "COMPLETED");

  return (
    <div
      className="space-y-6"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {pullDistance > 15 && (
        <div className="md:hidden text-center text-xs font-bold text-[#00B86B] py-1">
          {pullDistance > 55
            ? tx("Release to refresh matches...", "मैच रिफ़्रेश करने के लिए छोड़ें...")
            : tx("Pull down to refresh...", "रिफ़्रेश करने के लिए नीचे खींचें...")}
        </div>
      )}

      {/* Dream11 Multi-Sport Switcher Bar (Cricket / Football / Kabaddi / Basketball) */}
      {mode === "home" && multiSportEnabled && (
        <div className="grid grid-cols-4 gap-2 cm-card p-1.5">
          {SPORT_TABS.map((sp) => {
            const active = sportTab === sp.key;
            return (
              <button
                key={sp.key}
                type="button"
                onClick={() => setSportTab(sp.key)}
                className={`py-2 px-2 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition ${
                  active
                    ? "bg-[#071B2D] text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <span>{sp.emoji}</span>
                <span className="truncate">{isHi ? sp.labelHi : sp.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {mode === "home" && sportTab !== "CRICKET" ? (
        (() => {
          const sp = SPORT_TABS.find((s) => s.key === sportTab);
          const spName = isHi ? sp?.labelHi : sp?.label;
          return (
            <div className="cm-card p-8 text-center space-y-4">
              <div className="text-4xl">{sp?.emoji}</div>
              <div className="space-y-1">
                <span className="rounded-full bg-amber-50 border border-amber-200 px-3 py-0.5 text-[10px] font-black text-amber-800 uppercase">
                  {tx(`${sp?.label} Fantasy Lobby`, `${sp?.labelHi} फ़ैंटेसी लॉबी`)}
                </span>
                <h2 className="text-xl font-black text-[#071B2D]">
                  {tx(
                    `No Live ${sp?.label} Fixtures Scheduled Yet`,
                    `अभी कोई लाइव ${sp?.labelHi} मैच शेड्यूल नहीं है`
                  )}
                </h2>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  {isHi ? (
                    <>
                      Dream11 {sp?.labelHi} फ़ॉर्मेट: <strong>{sp?.rulesHi}</strong>। हम कभी नकली लाइव मैच नहीं दिखाते — आधिकारिक टूर्नामेंट शेड्यूल होते ही असली कॉन्टेस्ट अपने आप खुल जाते हैं।
                    </>
                  ) : (
                    <>
                      Dream11 {sp?.label} Format: <strong>{sp?.rules}</strong>. We never fabricate live fixtures — real contests open automatically once official tournaments are scheduled.
                    </>
                  )}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    addToast(
                      tx(
                        `Alert enabled! We'll notify you when ${sp?.label} contests go live.`,
                        `अलर्ट चालू! ${sp?.labelHi} कॉन्टेस्ट लाइव होते ही हम आपको सूचित करेंगे।`
                      ),
                      "success"
                    )
                  }
                  className="cm-btn-primary text-xs"
                >
                  <Bell className="h-4 w-4" />{" "}
                  {tx(`Notify Me When ${sp?.label} Opens`, `${spName} शुरू होने पर सूचित करें`)}
                </button>
                <button
                  type="button"
                  onClick={() => setSportTab("CRICKET")}
                  className="cm-btn-outline text-xs"
                >
                  {tx("← Back to Cricket Matches", "← क्रिकेट मैचों पर वापस जाएं")}
                </button>
              </div>
            </div>
          );
        })()
      ) : (
      <>

      {/* Dream11-Style Horizontal "My Matches" Carousel at Top of Home */}
      {mode === "home" && myActiveMatches.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black uppercase tracking-wider text-[#071B2D] flex items-center gap-2">
              <Award className="h-4 w-4 text-[#00B86B]" /> {t("myMatches")} ({myActiveMatches.length})
            </h2>
            <Link
              href="/my-matches"
              className="text-xs font-bold text-[#00B86B] hover:underline inline-flex items-center gap-1"
            >
              {tx("View All", "सभी देखें")} <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="flex gap-3 overflow-x-auto pb-2 snap-x">
            {myActiveMatches.map((item) => {
              const m = item.match;
              const isLive = m.status === "LIVE";
              const href =
                item.primaryContestId && m.status !== "UPCOMING"
                  ? `/leaderboard/${item.primaryContestId}`
                  : `/match/${m._id}`;
              return (
                <Link
                  key={m._id}
                  href={href}
                  className="snap-start shrink-0 w-[270px] sm:w-[300px] rounded-2xl bg-gradient-to-br from-[#071B2D] to-[#0D2E4A] text-white p-3.5 shadow-md border border-slate-800 hover:border-[#00B86B] transition space-y-2.5"
                >
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="font-bold text-slate-300">{m.format}</span>
                    {isLive ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/20 px-2 py-0.5 font-black text-rose-300">
                        <span className="h-1.5 w-1.5 rounded-full bg-rose-400 animate-pulseDot" /> {t("live")}
                      </span>
                    ) : m.status === "UPCOMING" ? (
                      <CountdownBadge targetDate={m.startTime} compact />
                    ) : (
                      <span className="text-slate-400 font-bold">{t("completed")}</span>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <img
                        src={m.team1?.logoUrl || "/images/teams/default.svg"}
                        alt={m.team1Short}
                        className="h-8 w-8 rounded-full"
                      />
                      <div>
                        <p className="text-xs font-black">{m.team1Short}</p>
                        {m.liveScore?.team1Score && (
                          <p className="text-[11px] font-bold text-[#00D97E]">{m.liveScore.team1Score}</p>
                        )}
                      </div>
                    </div>
                    <span className="text-[10px] font-black text-slate-500">VS</span>
                    <div className="flex items-center gap-2 text-right">
                      <div>
                        <p className="text-xs font-black">{m.team2Short}</p>
                        {m.liveScore?.team2Score && (
                          <p className="text-[11px] font-bold text-[#00D97E]">{m.liveScore.team2Score}</p>
                        )}
                      </div>
                      <img
                        src={m.team2?.logoUrl || "/images/teams/default.svg"}
                        alt={m.team2Short}
                        className="h-8 w-8 rounded-full"
                      />
                    </div>
                  </div>

                  <div className="pt-2 border-t border-white/10 flex items-center justify-between text-[11px] text-slate-300">
                    <span>
                      <strong className="text-white">{item.teamCount}</strong> {tx("Team", "टीम")} •{" "}
                      <strong className="text-white">{item.contestCount}</strong> {tx("Contest", "कॉन्टेस्ट")}
                    </span>
                    <span className="font-black text-[#FFB020]">
                      {item.bestRank
                        ? tx(`Rank #${item.bestRank}`, `रैंक #${item.bestRank}`)
                        : tx(`${item.bestPoints} pts`, `${item.bestPoints} पॉइंट्स`)}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Dream11-Style Swipeable Offer & Tournament Promo Banner Slider */}
      {mode === "home" && banners.length > 0 && (() => {
        const safeIdx = bannerIdx % banners.length;
        const b = banners[safeIdx] || banners[0];
        return (
          <div className="space-y-3">
            <div className={`rounded-3xl bg-gradient-to-r ${b.grad || "from-[#071B2D] via-[#0B3542] to-[#007B4B]"} text-white p-5 sm:p-6 shadow-xl relative overflow-hidden`}>
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
                <div className="space-y-1.5 max-w-2xl">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 border border-white/20 px-2.5 py-0.5 text-[10px] font-black text-[#FFB020]">
                    <Sparkles className="h-3 w-3" /> {isHi && b.badgeHi ? b.badgeHi : b.badge}
                  </span>
                  <h1 className="text-lg sm:text-xl font-black tracking-tight">{isHi && b.titleHi ? b.titleHi : b.title}</h1>
                  <p className="text-xs text-slate-200">{isHi && b.subtitleHi ? b.subtitleHi : b.subtitle}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Link href={b.href || "/home"} className="cm-btn-primary text-xs px-5">
                    {isHi && b.ctaHi ? b.ctaHi : b.cta} <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => setBannerIdx((i) => (i - 1 + banners.length) % banners.length)}
                    className="p-2 rounded-xl bg-white/10 hover:bg-white/20 transition"
                    aria-label={tx("Previous offer", "पिछला ऑफ़र")}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setBannerIdx((i) => (i + 1) % banners.length)}
                    className="p-2 rounded-xl bg-white/10 hover:bg-white/20 transition"
                    aria-label={tx("Next offer", "अगला ऑफ़र")}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <div className="flex items-center gap-1.5 mt-4">
                {banners.map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setBannerIdx(i)}
                    className={`h-1.5 rounded-full transition-all ${
                      i === safeIdx ? "w-6 bg-[#00D97E]" : "w-2 bg-white/30"
                    }`}
                    aria-label={tx(`Banner ${i + 1}`, `बैनर ${i + 1}`)}
                  />
                ))}
              </div>
            </div>

            {/* Quick Feature Tiles */}
            <div className="grid grid-cols-3 gap-2.5">
              <Link href="/winners" className="cm-card-hover p-3 flex items-center gap-2.5">
                <Crown className="h-5 w-5 text-[#FFB020] shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-black text-[#071B2D] truncate">{t("winners")}</p>
                  <p className="text-[10px] text-slate-500 truncate">{tx("Winning XIs", "विजेता XI")}</p>
                </div>
              </Link>
              <Link href="/rewards" className="cm-card-hover p-3 flex items-center gap-2.5">
                <Gift className="h-5 w-5 text-[#00B86B] shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-black text-[#071B2D] truncate">{t("rewards")}</p>
                  <p className="text-[10px] text-slate-500 truncate">{tx("Discount Passes", "डिस्काउंट पास")}</p>
                </div>
              </Link>
              <Link href="/groups" className="cm-card-hover p-3 flex items-center gap-2.5">
                <MessageCircle className="h-5 w-5 text-sky-500 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-black text-[#071B2D] truncate">{t("groups")}</p>
                  <p className="text-[10px] text-slate-500 truncate">{tx("Live Chat", "लाइव चैट")}</p>
                </div>
              </Link>
            </div>
          </div>
        );
      })()}

      {/* Search & Filters Bar */}
      <div className="cm-card p-3.5 flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("searchMatches")}
            className="cm-input pl-10"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-slate-100 p-1">
            {[
              { key: "ALL", label: t("all") },
              { key: "LIVE", label: tx("Live", "लाइव") },
              { key: "UPCOMING", label: tx("Upcoming", "आने वाले") },
              { key: "COMPLETED", label: tx("Completed", "पूरे हुए") },
            ].map((st) => (
              <button
                key={st.key}
                onClick={() => setStatusFilter(st.key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  statusFilter === st.key
                    ? "bg-[#071B2D] text-white shadow-sm"
                    : "text-slate-600 hover:text-[#071B2D]"
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>

          <div className="relative">
            <Filter className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-3 pointer-events-none" />
            <select
              value={tournamentFilter}
              onChange={(e) => setTournamentFilter(e.target.value)}
              className="cm-input pl-8 pr-7 py-2 text-xs font-semibold w-auto"
              aria-label={tx("Filter by tournament", "टूर्नामेंट से फ़िल्टर करें")}
            >
              <option value="ALL">{t("allTournaments")}</option>
              {(tournaments || []).map((tour) => (
                <option key={tour._id} value={tour._id}>{tour.name}</option>
              ))}
            </select>
          </div>

          <button onClick={triggerRefresh} className="cm-btn-outline py-2 px-3 text-xs" title={tx("Refresh", "रिफ़्रेश करें")}>
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin text-[#00B86B]" : ""}`} />
            <span className="hidden sm:inline">{tx("Refresh", "रिफ़्रेश")}</span>
          </button>
        </div>
      </div>

      {/* Live Matches */}
      {(statusFilter === "ALL" || statusFilter === "LIVE") && liveMatches.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-black uppercase tracking-wider text-rose-600 flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-500 animate-pulseDot" />
            {t("liveMatches")} ({liveMatches.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {liveMatches.map((m) => (
              <MatchCard key={m._id} match={m} />
            ))}
          </div>
        </section>
      )}

      {/* Upcoming Matches */}
      {(statusFilter === "ALL" || statusFilter === "UPCOMING") && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black uppercase tracking-wider text-[#071B2D] flex items-center gap-2">
              <Flame className="h-4 w-4 text-amber-500" />
              {t("upcomingMatches")} ({upcomingMatches.length})
            </h2>
            <span className="text-[11px] font-semibold text-slate-500">
              {tx("Pick XI • Add 4 Backups", "XI चुनें • 4 बैकअप जोड़ें")}
            </span>
          </div>
          {upcomingMatches.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {upcomingMatches.map((m) => (
                <MatchCard key={m._id} match={m} initialReminded={reminderSet.has(m._id)} />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={Trophy}
              title={tx("No matching upcoming fixtures", "कोई आने वाला मैच नहीं मिला")}
              description={tx(
                "Clear search or tournament filters to view available fixtures.",
                "उपलब्ध मैच देखने के लिए खोज या टूर्नामेंट फ़िल्टर हटाएं।"
              )}
            />
          )}
        </section>
      )}

      {/* Completed Matches */}
      {(statusFilter === "ALL" || statusFilter === "COMPLETED") && completedMatches.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-black uppercase tracking-wider text-slate-600">
            {t("completedMatches")} ({completedMatches.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {completedMatches.map((m) => (
              <MatchCard key={m._id} match={m} />
            ))}
          </div>
        </section>
      )}

      {filtered.length === 0 && (
        <EmptyState
          icon={Search}
          title={tx("No matches found", "कोई मैच नहीं मिला")}
          description={tx(
            "Adjust your search query or filters to see available cricket matches.",
            "उपलब्ध क्रिकेट मैच देखने के लिए अपनी खोज या फ़िल्टर बदलें।"
          )}
        />
      )}

      <VirtualCoinBanner compact />
      </>
      )}
    </div>
  );
}
