"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSocket } from "@/hooks/useSocket";
import { useUIStore } from "@/stores/useUIStore";
import { useLang } from "@/components/common/LangProvider";
import ContestCard from "@/components/contests/ContestCard";
import JoinContestModal from "@/components/contests/JoinContestModal";
import CreatePrivateContestModal from "@/components/contests/CreatePrivateContestModal";
import PitchPreviewModal from "@/components/teams/PitchPreviewModal";
import GreenPitchTeamCard from "@/components/teams/GreenPitchTeamCard";
import BackupsModal from "@/components/teams/BackupsModal";
import CountdownBadge from "@/components/common/CountdownBadge";
import PlayerAvatar from "@/components/common/PlayerAvatar";
import { cloneFantasyTeamAction, deleteFantasyTeamAction } from "@/app/actions/teams";
import { lookupPrivateContestAction, switchContestTeamAction } from "@/app/actions/contests";
import {
  pickGuruTeamAction,
  publishGuruTeamAction,
  toggleFollowUserAction,
} from "@/app/actions/dream11";
import {
  MapPin,
  Plus,
  Users,
  BarChart2,
  Swords,
  Lock,
  Radio,
  Search,
  Trophy,
  ClipboardList,
  Sparkles,
  ArrowLeftRight,
  ArrowRight,
  CheckCircle2,
  Crown,
  Mic,
  UserPlus,
  UserCheck,
  Loader2,
  Eye,
  Flame,
  GitCompare,
  X,
  Zap,
} from "lucide-react";

export default function MatchDetailClient({
  bundle,
  deadlinePassed = false,
  initialTab = "contests",
  autoJoinContestId = null,
}) {
  const router = useRouter();
  const addToast = useUIStore((s) => s.addToast);
  const { isHi, t, tx, translateRole } = useLang();
  const {
    match,
    players,
    playingXI,
    contests,
    userTeams,
    userEntries,
    userCoupons = [],
    followingIds = [],
    guruTeams = [],
    scorecard,
    dreamTeam,
  } = bundle;

  // 2nd-innings contests must show points earned only in the 2nd innings.
  function pointsOf(p) {
    if (inningsFilter === "SECOND_INNINGS" && p.secondInningsMatchPoints !== undefined) {
      return Number(p.secondInningsMatchPoints || 0);
    }
    return Number(p.matchPoints || 0);
  }

  const [tab, setTab] = useState(initialTab);
  const [liveMatch, setLiveMatch] = useState(match);
  const [joiningContest, setJoiningContest] = useState(null);
  const [privateModalOpen, setPrivateModalOpen] = useState(false);
  const [previewTeam, setPreviewTeam] = useState(null);
  const [backupsTeam, setBackupsTeam] = useState(null);
  const [pickingGuruId, setPickingGuruId] = useState(null);
  const [followedSet, setFollowedSet] = useState(() => new Set(followingIds || []));

  // Smart Contest Filters & Sorting
  const [inningsFilter, setInningsFilter] = useState("FULL_MATCH"); // "FULL_MATCH" | "SECOND_INNINGS"
  const [catFilter, setCatFilter] = useState("ALL");
  const [contestSort, setContestSort] = useState("prize_desc");
  const [quickFilter, setQuickFilter] = useState("ALL"); // "ALL" | "FREE_LOW" | "SINGLE" | "MULTI" | "GUARANTEED"
  const [inviteLookup, setInviteLookup] = useState("");
  const [lookupLoading, setLookupLoading] = useState(false);
  const [switchingEntryId, setSwitchingEntryId] = useState(null);
  const [compareOpen, setCompareOpen] = useState(false);
  const [compareA, setCompareA] = useState(userTeams[0]?._id || "");
  const [compareB, setCompareB] = useState(userTeams[1]?._id || "");

  // Dream11 One-Tap "Join -> Create Team -> Auto-Join" Trigger
  useEffect(() => {
    if (!autoJoinContestId) return;
    const target = (contests || []).find((c) => c._id === autoJoinContestId);
    if (target) {
      if (target.inningsMode === "SECOND_INNINGS") setInningsFilter("SECOND_INNINGS");
      setJoiningContest(target);
    }
  }, [autoJoinContestId, contests]);

  function handleSmartJoinClick(contestObj) {
    const mode = contestObj.inningsMode === "SECOND_INNINGS" ? "SECOND_INNINGS" : "FULL_MATCH";
    const eligibleTeams =
      mode === "SECOND_INNINGS"
        ? userTeams
        : userTeams;
    if (eligibleTeams.length === 0) {
      router.push(`/create-team/${liveMatch._id}?autoJoinContestId=${contestObj._id}&inningsMode=${mode}`);
      return;
    }
    setJoiningContest(contestObj);
  }

  const { connected } = useSocket({
    matchId: match._id,
    onEvent: async (ev, data) => {
      if (ev === "match:update") {
        if (data?.liveScore || data?.status || data?.commentary) {
          setLiveMatch((prev) => ({
            ...prev,
            status: data.status || prev.status,
            liveScore: data.liveScore || prev.liveScore,
            commentary: data.commentary || prev.commentary,
          }));
        }
        router.refresh();
      }
    },
  });

  const playerMap = useMemo(() => new Map((players || []).map((p) => [p._id, p])), [players]);
  const contestMap = useMemo(() => new Map((contests || []).map((c) => [c._id, c])), [contests]);
  const teamMap = useMemo(() => new Map((userTeams || []).map((t) => [t._id, t])), [userTeams]);

  const entriesByContest = useMemo(() => {
    const map = new Map();
    for (const e of userEntries || []) {
      const arr = map.get(e.contestId) || [];
      arr.push(e.fantasyTeamId);
      map.set(e.contestId, arr);
    }
    return map;
  }, [userEntries]);

  const secondInningsCount = useMemo(
    () => (contests || []).filter((c) => c.inningsMode === "SECOND_INNINGS").length,
    [contests]
  );

  const filteredContests = useMemo(() => {
    let list = (contests || []).filter((c) => {
      const cMode = c.inningsMode === "SECOND_INNINGS" ? "SECOND_INNINGS" : "FULL_MATCH";
      if (cMode !== inningsFilter) return false;
      if (catFilter === "ALL") {
        if (c.isPrivate && (entriesByContest.get(c._id)?.length || 0) === 0) return false;
      } else if (c.category !== catFilter) {
        return false;
      }
      if (quickFilter === "FREE_LOW" && Number(c.entryCoins || 0) > 50) return false;
      if (quickFilter === "SINGLE" && Number(c.maxEntriesPerUser || 1) !== 1) return false;
      if (quickFilter === "MULTI" && Number(c.maxEntriesPerUser || 1) <= 1) return false;
      if (quickFilter === "GUARANTEED" && !c.guaranteed) return false;
      return true;
    });

    list = [...list];
    if (contestSort === "prize_desc") list.sort((a, b) => (b.prizePoolCoins || 0) - (a.prizePoolCoins || 0));
    else if (contestSort === "entry_asc") list.sort((a, b) => (a.entryCoins || 0) - (b.entryCoins || 0));
    else if (contestSort === "spots_asc") list.sort((a, b) => (a.maxParticipants || 0) - (b.maxParticipants || 0));
    else if (contestSort === "winners_desc") {
      list.sort(
        (a, b) =>
          (b.winnerCount || 0) / Math.max(1, b.maxParticipants || 1) -
          (a.winnerCount || 0) / Math.max(1, a.maxParticipants || 1)
      );
    }
    return list;
  }, [contests, inningsFilter, catFilter, quickFilter, contestSort, entriesByContest]);

  const livePointsTicker = useMemo(
    () =>
      [...(players || [])]
        .filter((p) => pointsOf(p) > 0)
        .sort((a, b) => pointsOf(b) - pointsOf(a))
        .slice(0, 6),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [players, inningsFilter]
  );

  async function handleInviteLookup(e) {
    e.preventDefault();
    if (!inviteLookup.trim()) return;
    setLookupLoading(true);
    try {
      const res = await lookupPrivateContestAction(inviteLookup);
      if (!res.ok) {
        addToast(res.error || tx("Invite code not found", "इनवाइट कोड नहीं मिला"), "error");
        return;
      }
      router.push(`/contest/${res.contestId}`);
    } finally {
      setLookupLoading(false);
    }
  }

  async function handleClone(teamId) {
    const res = await cloneFantasyTeamAction(teamId);
    addToast(
      res.ok
        ? isHi
          ? "टीम की कॉपी बन गई!"
          : res.message
        : res.error || tx("Failed to clone team", "टीम कॉपी नहीं हो सकी"),
      res.ok ? "success" : "error"
    );
    if (res.ok) router.refresh();
  }

  async function handleDelete(teamId) {
    const res = await deleteFantasyTeamAction(teamId);
    addToast(
      res.ok
        ? isHi
          ? "टीम हटा दी गई!"
          : res.message
        : res.error || tx("Failed to delete team", "टीम हटाई नहीं जा सकी"),
      res.ok ? "success" : "error"
    );
    if (res.ok) router.refresh();
  }

  async function handleSwitchTeam(entryId, newFantasyTeamId) {
    if (!newFantasyTeamId) return;
    setSwitchingEntryId(entryId);
    try {
      const res = await switchContestTeamAction({ entryId, newFantasyTeamId });
      addToast(
        res.ok
          ? isHi
            ? "कॉन्टेस्ट की टीम सफलतापूर्वक बदल दी गई!"
            : res.message
          : res.error || tx("Could not switch team", "टीम बदली नहीं जा सकी"),
        res.ok ? "success" : "error"
      );
      if (res.ok) router.refresh();
    } finally {
      setSwitchingEntryId(null);
    }
  }

  async function handlePickGuruTeam(guruTeamId) {
    setPickingGuruId(guruTeamId);
    try {
      const res = await pickGuruTeamAction({ guruTeamId });
      addToast(
        res.ok
          ? isHi
            ? "गुरु टीम आपकी टीमों में जुड़ गई! अब आप इसे एडिट करें या कॉन्टेस्ट जॉइन करें।"
            : res.message
          : res.error || tx("Failed to pick Guru team", "गुरु टीम पिक नहीं हो सकी"),
        res.ok ? "success" : "error"
      );
      if (res.ok) {
        router.refresh();
        setTab("teams");
      }
    } finally {
      setPickingGuruId(null);
    }
  }

  async function handleToggleGuru(team) {
    const res = await publishGuruTeamAction({ teamId: team._id, publish: !team.isGuru });
    addToast(
      res.ok
        ? isHi
          ? !team.isGuru
            ? `"${team.teamName}" अब गुरु टैब में लाइव है!`
            : `"${team.teamName}" को गुरु टैब से हटा दिया गया।`
          : res.message
        : res.error || tx("Failed to update Guru status", "गुरु स्टेटस अपडेट नहीं हो सका"),
      res.ok ? "success" : "error"
    );
    if (res.ok) router.refresh();
  }

  function handleShareTeam(team) {
    const cap = playerMap.get(team.captainId);
    const vc = playerMap.get(team.viceCaptainId);
    const msg = isHi
      ? `मेरी Cricket Mania XI "${team.teamName}" (${liveMatch.team1Short} बनाम ${liveMatch.team2Short}) देखें! कप्तान (2x): ${cap?.name || "C"}, उप-कप्तान (1.5x): ${vc?.name || "VC"}। Cricket Mania पर मेरे साथ खेलें!`
      : `Check out my Cricket Mania XI "${team.teamName}" for ${liveMatch.team1Short} vs ${liveMatch.team2Short}! Captain (2x): ${cap?.name || "C"}, Vice-Captain (1.5x): ${vc?.name || "VC"}. Join me on Cricket Mania!`;
    navigator.clipboard?.writeText(msg);
    addToast(
      tx(
        "Team summary copied to clipboard! Share on WhatsApp or Groups.",
        "टीम समरी कॉपी हो गई! WhatsApp या ग्रुप्स पर शेयर करें।"
      ),
      "success"
    );
  }

  async function handleToggleFollow(targetUserId) {
    const res = await toggleFollowUserAction({ targetUserId });
    if (res.ok) {
      setFollowedSet((prev) => {
        const next = new Set(prev);
        if (res.following) next.add(targetUserId);
        else next.delete(targetUserId);
        return next;
      });
      addToast(
        isHi
          ? res.following
            ? "अब आप इस गुरु को फ़ॉलो कर रहे हैं!"
            : "अनफ़ॉलो कर दिया गया।"
          : res.message,
        "success"
      );
    } else {
      addToast(res.error || tx("Failed", "असफल रहा"), "error");
    }
  }

  const isLive = liveMatch.status === "LIVE";
  const isCompleted = liveMatch.status === "COMPLETED";
  const lastOverBalls = liveMatch.liveScore?.lastOverBalls || [];

  const topCaptains = useMemo(
    () => [...(players || [])].sort((a, b) => (b.captainPercent || 0) - (a.captainPercent || 0)).slice(0, 4),
    [players]
  );

  return (
    <div className="space-y-5">
      {/* Dream11-Style Live Scoreboard Header */}
      <div className="rounded-3xl bg-gradient-to-br from-[#071321] via-[#071B2D] to-[#0E314E] text-white p-5 sm:p-6 shadow-xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-slate-300">{liveMatch.tournament?.name}</span>
            <span className="rounded bg-[#00B86B] px-2 py-0.5 text-[10px] font-black">
              {liveMatch.format}
            </span>
            {playingXI?.announced && (
              <button
                type="button"
                onClick={() => setTab("lineups")}
                className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/50 px-2.5 py-0.5 text-[10px] font-black text-[#00D97E] transition"
              >
                <CheckCircle2 className="h-3 w-3" /> {tx("LINEUPS OUT →", "लाइनअप घोषित →")}
              </button>
            )}
            {liveMatch.isDemoData && (
              <span className="rounded bg-amber-400/20 border border-amber-400/40 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                {tx("SAMPLE MATCH", "सैंपल मैच")}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {isLive && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/20 border border-rose-400/40 px-2.5 py-0.5 text-[11px] font-bold text-rose-300">
                <Radio className="h-3 w-3 animate-pulse" />
                {t("live")} {connected ? tx("• Real-Time", "• रियल-टाइम") : ""}
              </span>
            )}
            {liveMatch.status === "UPCOMING" && !deadlinePassed && (
              <CountdownBadge targetDate={liveMatch.startTime} />
            )}
            {isCompleted && (
              <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-bold">
                {t("completed")}
              </span>
            )}
          </div>
        </div>

        {/* Scoreboard Matchup */}
        <div className="grid grid-cols-3 items-center gap-3 py-1">
          <div className="flex items-center gap-3">
            <img
              src={liveMatch.team1?.logoUrl || "/images/teams/default.svg"}
              alt={liveMatch.team1?.name}
              className="h-12 w-12 sm:h-14 sm:w-14 rounded-full ring-2 ring-white/20"
            />
            <div>
              <p className="text-lg sm:text-xl font-black">{liveMatch.team1?.shortName}</p>
              <p className="text-[11px] text-slate-300 hidden sm:block">{liveMatch.team1?.name}</p>
              {liveMatch.liveScore?.team1Score && (
                <p className="text-sm sm:text-base font-extrabold text-[#00D97E] tabular-nums">
                  {liveMatch.liveScore.team1Score}{" "}
                  <span className="text-[11px] text-slate-300 font-medium">
                    ({liveMatch.liveScore.team1Overs})
                  </span>
                </p>
              )}
            </div>
          </div>

          <div className="text-center space-y-1">
            <span className="text-xs font-black text-slate-400">VS</span>
            {lastOverBalls.length > 0 && (
              <div className="flex items-center justify-center gap-1 pt-1">
                {lastOverBalls.map((b, i) => (
                  <span
                    key={i}
                    className={`h-5 w-5 rounded-full text-[10px] font-black flex items-center justify-center ${
                      b === "W"
                        ? "bg-rose-500 text-white"
                        : b === "6"
                        ? "bg-[#FFB020] text-[#071B2D]"
                        : b === "4"
                        ? "bg-[#00B86B] text-white"
                        : "bg-white/15 text-white"
                    }`}
                  >
                    {b}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 text-right">
            <div>
              <p className="text-lg sm:text-xl font-black">{liveMatch.team2?.shortName}</p>
              <p className="text-[11px] text-slate-300 hidden sm:block">{liveMatch.team2?.name}</p>
              {liveMatch.liveScore?.team2Score && (
                <p className="text-sm sm:text-base font-extrabold text-[#00D97E] tabular-nums">
                  {liveMatch.liveScore.team2Score}{" "}
                  <span className="text-[11px] text-slate-300 font-medium">
                    ({liveMatch.liveScore.team2Overs})
                  </span>
                </p>
              )}
            </div>
            <img
              src={liveMatch.team2?.logoUrl || "/images/teams/default.svg"}
              alt={liveMatch.team2?.name}
              className="h-12 w-12 sm:h-14 sm:w-14 rounded-full ring-2 ring-white/20"
            />
          </div>
        </div>

        {liveMatch.liveScore?.summary && (
          <div className="rounded-xl bg-white/10 px-3.5 py-2 text-xs font-semibold text-emerald-200 text-center">
            {liveMatch.liveScore.summary}
          </div>
        )}

        {/* Dream11 Live Fantasy Points Ticker */}
        {isLive && livePointsTicker.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-1">
            <span className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-[#FFB020]/20 border border-[#FFB020]/40 px-2 py-1 text-[10px] font-black text-[#FFB020]">
              <Zap className="h-3 w-3" /> {tx("LIVE PTS", "लाइव पॉइंट्स")}
            </span>
            {livePointsTicker.map((p) => (
              <span
                key={p._id}
                className="shrink-0 rounded-lg bg-white/10 border border-white/10 px-2.5 py-1 text-[11px] font-bold text-white"
              >
                {p.shortName} <strong className="text-[#00D97E]">+{pointsOf(p)}</strong>
              </span>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-white/10">
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-300">
            <MapPin className="h-3.5 w-3.5 text-[#00D97E]" />
            {liveMatch.venue}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {!deadlinePassed ? (
              <>
                <button
                  type="button"
                  onClick={() => setPrivateModalOpen(true)}
                  className="rounded-xl bg-white/10 hover:bg-white/20 px-3 py-2 text-xs font-bold inline-flex items-center gap-1.5 transition"
                >
                  <Lock className="h-3.5 w-3.5 text-[#FFB020]" /> {tx("Private Contest", "प्राइवेट कॉन्टेस्ट")}
                </button>
                <Link href={`/create-team/${liveMatch._id}`} className="cm-btn-primary text-xs py-2">
                  <Plus className="h-4 w-4" /> {t("createTeam")} ({userTeams.length})
                </Link>
              </>
            ) : (
              <span className="rounded-xl bg-white/10 border border-white/15 px-3 py-2 text-xs font-bold text-amber-300 inline-flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5" /> {tx("Team Deadline Locked", "टीम डेडलाइन लॉक")}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Dream11 9-Tab Navigation Strip */}
      <div className="cm-card p-1.5 flex overflow-x-auto gap-1 no-scrollbar">
        {[
          { key: "contests", label: `${t("contests")} (${contests.length})`, icon: Swords },
          { key: "my-contests", label: `${t("myContests")} (${userEntries.length})`, icon: Trophy },
          { key: "teams", label: `${t("myTeams")} (${userTeams.length})`, icon: Users },
          { key: "lineups", label: t("lineups"), icon: CheckCircle2 },
          { key: "gurus", label: `${t("gurus")} (${guruTeams.length})`, icon: Crown },
          { key: "commentary", label: t("commentary"), icon: Mic },
          { key: "scorecard", label: t("scorecard"), icon: ClipboardList },
          { key: "dream-team", label: t("dreamTeam"), icon: Sparkles },
          { key: "stats", label: t("statsAndPitch"), icon: BarChart2 },
        ].map((tabItem) => {
          const Icon = tabItem.icon;
          const active = tab === tabItem.key;
          return (
            <button
              key={tabItem.key}
              type="button"
              onClick={() => setTab(tabItem.key)}
              className={`shrink-0 flex items-center justify-center gap-1.5 py-2.5 px-3.5 rounded-xl text-xs font-bold transition ${
                active
                  ? "bg-[#071B2D] text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span>{tabItem.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: CONTESTS WITH SMART SORT & QUICK FILTERS */}
      {tab === "contests" && (
        <div className="space-y-4">
          {/* Dream11 Full Match vs 2nd Innings Fantasy Mode Switcher */}
          {secondInningsCount > 0 && (
            <div className="cm-card p-1.5 grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setInningsFilter("FULL_MATCH")}
                className={`py-2.5 px-3 rounded-xl text-xs font-black transition ${
                  inningsFilter === "FULL_MATCH"
                    ? "bg-[#071B2D] text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {tx("Full Match Contests", "पूरे मैच के कॉन्टेस्ट")} ({contests.length - secondInningsCount})
              </button>
              <button
                type="button"
                onClick={() => setInningsFilter("SECOND_INNINGS")}
                className={`py-2.5 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition ${
                  inningsFilter === "SECOND_INNINGS"
                    ? "bg-gradient-to-r from-[#071B2D] to-[#009656] text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <Zap className="h-3.5 w-3.5 text-[#FFB020]" />
                {tx("2nd Innings Fantasy", "दूसरी पारी फ़ैंटेसी")} ({secondInningsCount})
              </button>
            </div>
          )}

          {inningsFilter === "SECOND_INNINGS" && !isCompleted && (
            <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <p className="font-black text-amber-900">
                  {tx("⚡ 2nd Innings Fantasy Mode Open!", "⚡ दूसरी पारी फ़ैंटेसी मोड खुला है!")}
                </p>
                <p className="text-[11px] text-amber-800">
                  {tx(
                    "Build a dedicated 2nd Innings XI even after the match has started — chase specialists win big!",
                    "मैच शुरू होने के बाद भी दूसरी पारी की नई XI बनाएं — चेज़ स्पेशलिस्ट खिलाड़ियों से बड़ा जीतें!"
                  )}
                </p>
              </div>
              <Link
                href={`/create-team/${liveMatch._id}?inningsMode=SECOND_INNINGS`}
                className="cm-btn-primary py-2 text-xs shrink-0"
              >
                <Plus className="h-3.5 w-3.5" /> {tx("Create 2nd Innings XI", "दूसरी पारी की XI बनाएं")}
              </Link>
            </div>
          )}

          <div className="cm-card p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {[
                  ["ALL", t("all")],
                  ["MEGA", tx("Mega", "मेगा")],
                  ["HEAD_TO_HEAD", tx("Head-to-Head", "हेड-टू-हेड")],
                  ["SMALL_LEAGUE", tx("Small League", "स्मॉल लीग")],
                  ["PRACTICE", tx("Practice", "प्रैक्टिस")],
                  ["BEGINNER", tx("Beginner", "बिगिनर")],
                  ["PRIVATE", tx("Private", "प्राइवेट")],
                ].map(([k, lbl]) => (
                  <button
                    key={k}
                    onClick={() => setCatFilter(k)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                      catFilter === k
                        ? "bg-[#00B86B] text-white border-[#00B86B]"
                        : "bg-white text-slate-600 border-slate-200 hover:border-emerald-300"
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              <form onSubmit={handleInviteLookup} className="flex items-center gap-1.5">
                <div className="relative">
                  <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                  <input
                    value={inviteLookup}
                    onChange={(e) => setInviteLookup(e.target.value.toUpperCase())}
                    placeholder={tx("Private Code", "प्राइवेट कोड")}
                    className="cm-input pl-8 py-1.5 text-xs w-36 uppercase font-mono"
                  />
                </div>
                <button
                  type="submit"
                  disabled={lookupLoading}
                  className="cm-btn-secondary py-1.5 px-3 text-xs"
                >
                  {tx("Find", "खोजें")}
                </button>
              </form>
            </div>

            {/* Dream11 Quick Filter Chips + Sort */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <div className="flex flex-wrap gap-1.5 text-[11px]">
                {[
                  ["ALL", tx("Any Filter", "सभी फ़िल्टर")],
                  ["FREE_LOW", tx("≤ ₹50 Entry", "≤ ₹50 एंट्री")],
                  ["SINGLE", tx("Single Entry", "सिंगल एंट्री")],
                  ["MULTI", tx("Multi Entry", "मल्टी एंट्री")],
                  ["GUARANTEED", t("guaranteed")],
                ].map(([k, lbl]) => (
                  <button
                    key={k}
                    onClick={() => setQuickFilter(k)}
                    className={`px-2.5 py-1 rounded-full font-bold transition ${
                      quickFilter === k
                        ? "bg-[#071B2D] text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              <select
                value={contestSort}
                onChange={(e) => setContestSort(e.target.value)}
                className="cm-input py-1.5 text-xs font-bold w-auto"
              >
                <option value="prize_desc">{tx("Sort: Prize Pool ↓", "क्रम: प्राइज़ पूल ↓")}</option>
                <option value="entry_asc">{tx("Sort: Entry Low → High", "क्रम: एंट्री कम → ज़्यादा")}</option>
                <option value="spots_asc">{tx("Sort: Smallest Spots", "क्रम: सबसे कम स्पॉट्स")}</option>
                <option value="winners_desc">{tx("Sort: Highest % Winners", "क्रम: सबसे ज़्यादा % विजेता")}</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredContests.map((c) => {
              const is2nd = c.inningsMode === "SECOND_INNINGS";
              const contestLocked = is2nd ? isCompleted : deadlinePassed;
              return (
                <ContestCard
                  key={c._id}
                  contest={c}
                  locked={contestLocked}
                  userJoinedCount={(entriesByContest.get(c._id) || []).length}
                  onJoinClick={handleSmartJoinClick}
                />
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: MY CONTESTS WITH DREAM11 "SWITCH TEAM" */}
      {tab === "my-contests" && (
        <div className="space-y-3">
          {userEntries.length === 0 ? (
            <div className="cm-card p-8 text-center space-y-2">
              <Trophy className="h-9 w-9 text-slate-300 mx-auto" />
              <p className="text-sm font-black text-[#071B2D]">
                {tx("You haven't joined any contests yet", "आपने अभी तक किसी कॉन्टेस्ट में हिस्सा नहीं लिया है")}
              </p>
              <button onClick={() => setTab("contests")} className="cm-btn-primary text-xs">
                {tx("Browse Contests", "कॉन्टेस्ट देखें")}
              </button>
            </div>
          ) : (
            userEntries.map((entry) => {
              const c = contestMap.get(entry.contestId);
              const entryTeam = teamMap.get(entry.fantasyTeamId);
              const alreadyInContest = entriesByContest.get(entry.contestId) || [];
              const switchableTeams = userTeams.filter(
                (ut) => ut._id !== entry.fantasyTeamId && !alreadyInContest.includes(ut._id)
              );

              return (
                <div key={entry._id} className="cm-card p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-black text-[#071B2D]">
                        {c?.name || tx("Contest", "कॉन्टेस्ट")}
                      </p>
                      <p className="text-xs text-slate-500">
                        {tx("Entered with", "टीम:")}{" "}
                        <strong className="text-[#071B2D]">{entryTeam?.teamName || tx("Team", "टीम")}</strong> •{" "}
                        {tx("Points:", "पॉइंट्स:")}{" "}
                        <strong className="text-[#009656]">{entry.totalPoints || 0}</strong> •{" "}
                        {tx("Rank:", "रैंक:")} <strong>#{entry.rank || "—"}</strong>
                      </p>
                    </div>
                    <Link
                      href={`/leaderboard/${entry.contestId}`}
                      className="cm-btn-secondary py-1.5 px-3 text-xs"
                    >
                      {tx("Leaderboard", "लीडरबोर्ड")} <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>

                  {!deadlinePassed && switchableTeams.length > 0 && (
                    <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-1 font-bold text-slate-600">
                        <ArrowLeftRight className="h-3.5 w-3.5 text-[#00B86B]" />{" "}
                        {tx("Switch Team before deadline:", "डेडलाइन से पहले टीम बदलें:")}
                      </span>
                      <select
                        disabled={switchingEntryId === entry._id}
                        defaultValue=""
                        onChange={(e) => handleSwitchTeam(entry._id, e.target.value)}
                        className="cm-input py-1.5 text-xs font-bold w-auto"
                      >
                        <option value="" disabled>
                          {tx(
                            `Swap ${entryTeam?.teamName} with...`,
                            `${entryTeam?.teamName} की जगह चुनें...`
                          )}
                        </option>
                        {switchableTeams.map((st) => (
                          <option key={st._id} value={st._id}>
                            {st.teamName} ({st.creditsUsed} {tx("Cr", "क्रेडिट")})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 3: DREAM11 GREEN PITCH MY TEAMS CARDS + BACKUPS + COMPARE MY TEAMS */}
      {tab === "teams" && (
        <div className="space-y-4">
          {userTeams.length >= 2 && (
            <div className="cm-card p-3.5 flex flex-wrap items-center justify-between gap-2 bg-slate-50">
              <p className="text-xs font-extrabold text-[#071B2D]">
                {tx(
                  `You have ${userTeams.length} Fantasy XIs for this match.`,
                  `इस मैच के लिए आपकी ${userTeams.length} फ़ैंटेसी XI तैयार हैं।`
                )}
              </p>
              <button
                type="button"
                onClick={() => {
                  setCompareA(userTeams[0]?._id || "");
                  setCompareB(userTeams[1]?._id || "");
                  setCompareOpen(true);
                }}
                className="cm-btn-secondary py-1.5 px-3 text-xs"
              >
                <GitCompare className="h-3.5 w-3.5" /> {tx("Compare My Teams", "मेरी टीमों की तुलना करें")}
              </button>
            </div>
          )}

          {userTeams.length === 0 ? (
            <div className="cm-card p-8 text-center space-y-3">
              <Users className="h-10 w-10 text-slate-300 mx-auto" />
              <h3 className="text-base font-extrabold text-[#071B2D]">
                {tx("No Fantasy Teams Created Yet", "अभी तक कोई फ़ैंटेसी टीम नहीं बनाई गई")}
              </h3>
              <p className="text-xs text-slate-500">
                {tx(
                  "Build your 11-player Fantasy XI with Captain (2x), Vice-Captain (1.5x) & 4 Backups.",
                  "कप्तान (2x), उप-कप्तान (1.5x) और 4 बैकअप के साथ अपनी 11 खिलाड़ियों की फ़ैंटेसी XI बनाएं।"
                )}
              </p>
              {!deadlinePassed && (
                <Link href={`/create-team/${liveMatch._id}`} className="cm-btn-primary text-xs">
                  <Plus className="h-4 w-4" /> {tx("Create First Team", "पहली टीम बनाएं")}
                </Link>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {userTeams.map((team) => {
                const teamPlayers = (team.playerIds || [])
                  .map((id) => playerMap.get(id))
                  .filter(Boolean);
                const teamBackups = (team.backupIds || [])
                  .map((id) => playerMap.get(id))
                  .filter(Boolean);
                const teamEditable =
                  team.inningsMode === "SECOND_INNINGS" ? !isCompleted : !deadlinePassed;
                return (
                  <GreenPitchTeamCard
                    key={team._id}
                    team={team}
                    players={teamPlayers}
                    team1Short={liveMatch.team1?.shortName}
                    team2Short={liveMatch.team2?.shortName}
                    editable={teamEditable}
                    lineupsAnnounced={Boolean(playingXI?.announced)}
                    onPreview={() =>
                      setPreviewTeam({ ...team, players: teamPlayers, backups: teamBackups })
                    }
                    onClone={() => handleClone(team._id)}
                    onDelete={() => handleDelete(team._id)}
                    onEditBackups={() => setBackupsTeam(team)}
                    onToggleGuru={() => handleToggleGuru(team)}
                    onShare={() => handleShareTeam(team)}
                  />
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB: DREAM11 SIDE-BY-SIDE PLAYING XI / TOSS LINEUP SHEET */}
      {tab === "lineups" && (() => {
        const myPickedIds = new Set(userTeams.flatMap((ut) => (ut.playerIds || []).map(String)));
        const t1All = (players || []).filter((p) => String(p.realTeamId) === String(liveMatch.team1Id));
        const t2All = (players || []).filter((p) => String(p.realTeamId) === String(liveMatch.team2Id));
        const sortByOrder = (arr) =>
          [...arr].sort((a, b) => {
            if (Boolean(b.inPlayingXI) !== Boolean(a.inPlayingXI)) return b.inPlayingXI ? 1 : -1;
            const roleOrd = { WK: 0, BAT: 1, AR: 2, BOWL: 3 };
            return (roleOrd[a.category] ?? 9) - (roleOrd[b.category] ?? 9);
          });
        const t1List = sortByOrder(t1All);
        const t2List = sortByOrder(t2All);

        return (
          <div className="space-y-4">
            <div className="cm-card p-4 bg-[#071B2D] text-white flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[10px] font-black text-[#00D97E] uppercase">
                  {playingXI?.announced
                    ? tx("Official Announced Playing XI", "आधिकारिक घोषित प्लेइंग XI")
                    : tx("Probable Squads (Awaiting Toss)", "संभावित स्क्वाड (टॉस का इंतज़ार)")}
                </p>
                <p className="text-xs text-slate-300 mt-0.5">
                  {liveMatch.tossInfo ||
                    tx("Toss updates 30 mins before match start", "मैच शुरू होने से 30 मिनट पहले टॉस अपडेट होगा")}{" "}
                  • {tx("Players in your teams are highlighted in green.", "आपकी टीमों में शामिल खिलाड़ी हरे रंग में हाइलाइट हैं।")}
                </p>
              </div>
              {!deadlinePassed && (
                <Link href={`/create-team/${liveMatch._id}`} className="cm-btn-primary py-1.5 text-xs">
                  {tx("Build / Edit XI", "XI बनाएं / एडिट करें")}
                </Link>
              )}
            </div>

            {t1List.length === 0 && t2List.length === 0 ? (
              <div className="cm-card p-8 text-center text-xs text-slate-500">
                {tx(
                  "Squad players for this fixture have not been published by the sports provider yet.",
                  "इस मैच के लिए स्क्वाड के खिलाड़ी अभी स्पोर्ट्स प्रोवाइडर द्वारा जारी नहीं किए गए हैं।"
                )}
              </div>
            ) : (
              <div className="grid md:grid-cols-2 gap-4">
                {[
                  { team: liveMatch.team1, list: t1List },
                  { team: liveMatch.team2, list: t2List },
                ].map(({ team, list }, idx) => (
                  <div key={idx} className="cm-card overflow-hidden">
                    <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <img
                          src={team?.logoUrl || "/images/teams/default.svg"}
                          alt={team?.shortName}
                          className="h-6 w-6 rounded-full"
                        />
                        <span className="text-xs font-black text-[#071B2D]">{team?.name || team?.shortName}</span>
                      </div>
                      <span className="text-[10px] font-bold text-slate-500">
                        {list.filter((p) => p.inPlayingXI).length || list.length} {t("players")}
                      </span>
                    </div>
                    <div className="divide-y divide-slate-100">
                      {list.map((p, pIdx) => {
                        const inMine = myPickedIds.has(String(p._id));
                        return (
                          <div
                            key={p._id}
                            className={`px-3.5 py-2.5 flex items-center justify-between gap-2 ${
                              inMine ? "bg-emerald-50/70" : ""
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="text-[10px] font-black text-slate-400 w-4">{pIdx + 1}</span>
                              <PlayerAvatar name={p.name} avatarUrl={p.avatarUrl} teamShortName={p.teamShortName} size="sm" />
                              <div className="min-w-0">
                                <p className="text-xs font-extrabold text-[#071B2D] truncate flex items-center gap-1.5">
                                  {p.name}
                                  {inMine && (
                                    <span className="rounded bg-[#00B86B] text-white px-1.5 py-0.5 text-[9px] font-black shrink-0">
                                      {tx("IN YOUR XI", "आपकी XI में")}
                                    </span>
                                  )}
                                </p>
                                <p className="text-[10px] text-slate-500">
                                  {translateRole(p.category)} • {p.credits} {tx("Cr", "क्रेडिट")} • {tx("Sel", "चयन")}{" "}
                                  {p.selectionPercent}%
                                </p>
                              </div>
                            </div>
                            <span
                              className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-black ${
                                p.inPlayingXI
                                  ? "bg-emerald-100 text-emerald-800"
                                  : p.isImpactPlayer
                                  ? "bg-sky-100 text-sky-800"
                                  : playingXI?.announced
                                  ? "bg-rose-50 text-rose-600"
                                  : "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {p.inPlayingXI
                                ? tx("PLAYING XI", "प्लेइंग XI")
                                : p.isImpactPlayer
                                ? tx("IMPACT SUB", "इम्पैक्ट सब")
                                : playingXI?.announced
                                ? tx("BENCH", "बेंच")
                                : tx("SQUAD", "स्क्वाड")}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })()}

      {/* TAB 4: DREAM11 GURU / EXPERT TEAMS (1-TAP PICK THIS TEAM) */}
      {tab === "gurus" && (
        <div className="space-y-4">
          <div className="cm-card p-4 bg-gradient-to-r from-[#071B2D] to-[#113A2F] text-white flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[10px] font-black text-[#FFB020] uppercase flex items-center gap-1">
                <Crown className="h-3.5 w-3.5" /> {tx("Verified Expert Combinations", "वेरिफ़ाइड एक्सपर्ट कॉम्बिनेशन")}
              </p>
              <h2 className="text-base font-black">
                {tx("Dream11 Guru Teams", "Dream11 गुरु टीमें")} ({guruTeams.length})
              </h2>
              <p className="text-xs text-slate-300">
                {tx(
                  'Tap "Pick This Team" to instantly copy an expert\'s XI + Backups into your teams!',
                  '"यह टीम चुनें" पर टैप करें और एक्सपर्ट की XI + बैकअप तुरंत अपनी टीमों में कॉपी करें!'
                )}
              </p>
            </div>
            <span className="text-[11px] font-bold text-[#00D97E]">
              {tx(
                "Tip: Click ✨ on any of your teams in My Teams to publish yourself as a Guru!",
                "टिप: 'मेरी टीमें' में अपनी किसी भी टीम पर ✨ क्लिक करें और खुद को गुरु के रूप में पब्लिश करें!"
              )}
            </span>
          </div>

          {guruTeams.length === 0 ? (
            <div className="cm-card p-8 text-center space-y-2">
              <Crown className="h-9 w-9 text-amber-400 mx-auto" />
              <p className="text-sm font-black text-[#071B2D]">
                {tx("No Guru Teams published for this match yet", "इस मैच के लिए अभी कोई गुरु टीम पब्लिश नहीं हुई है")}
              </p>
              <p className="text-xs text-slate-500">
                {tx(
                  "Create a team and tap the ✨ Sparkles icon to be the first Guru!",
                  "एक टीम बनाएं और पहले गुरु बनने के लिए ✨ आइकन पर टैप करें!"
                )}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {guruTeams.map((gt) => {
                const gtPlayers = (gt.playerIds || []).map((id) => playerMap.get(id)).filter(Boolean);
                const cap = playerMap.get(gt.captainId);
                const vc = playerMap.get(gt.viceCaptainId);
                const author = gt.guruAuthor || {};
                const isFollowing = followedSet.has(author.userId);
                return (
                  <div key={gt._id} className="cm-card p-4 space-y-3 border-emerald-200/80">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="h-10 w-10 rounded-full flex items-center justify-center text-xs font-black text-white shrink-0"
                          style={{ backgroundColor: author.avatarColor || "#00B86B" }}
                        >
                          {(author.displayName || "CG").slice(0, 2).toUpperCase()}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-black text-[#071B2D] truncate flex items-center gap-1">
                            <Crown className="h-3.5 w-3.5 text-[#FFB020] shrink-0" />
                            {author.displayName || tx("Cricket Guru", "क्रिकेट गुरु")}
                          </p>
                          <p className="text-[10px] text-slate-500">
                            @{author.username} •{" "}
                            {tx(
                              `Picked ${(gt.guruPicksCount || 0).toLocaleString("en-IN")} times`,
                              `${(gt.guruPicksCount || 0).toLocaleString("en-IN")} बार चुनी गई`
                            )}
                          </p>
                        </div>
                      </div>

                      {author.userId && (
                        <button
                          type="button"
                          onClick={() => handleToggleFollow(author.userId)}
                          className={`rounded-xl px-2.5 py-1 text-[10px] font-black inline-flex items-center gap-1 ${
                            isFollowing
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : "bg-slate-100 text-[#071B2D] hover:bg-slate-200"
                          }`}
                        >
                          {isFollowing ? <UserCheck className="h-3 w-3" /> : <UserPlus className="h-3 w-3" />}
                          {isFollowing ? tx("Following", "फ़ॉलोइंग") : tx("Follow", "फ़ॉलो करें")}
                        </button>
                      )}
                    </div>

                    <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 space-y-1.5">
                      <p className="text-xs font-black text-[#071B2D]">{gt.teamName}</p>
                      <p className="text-[11px] text-slate-600">{gt.guruNote}</p>
                      <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] font-bold">
                        <span className="text-amber-700">
                          {tx("C (2x):", "कप्तान (2x):")} {cap?.shortName || "—"}
                        </span>
                        <span className="text-slate-700">
                          {tx("VC (1.5x):", "उपकप्तान (1.5x):")} {vc?.shortName || "—"}
                        </span>
                        <span className="text-emerald-700">
                          {(gt.backupIds || []).length} {t("backups")}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewTeam({
                            teamName: isHi
                              ? `${gt.teamName} (@${author.username} द्वारा)`
                              : `${gt.teamName} (by @${author.username})`,
                            players: gtPlayers,
                            captainId: gt.captainId,
                            viceCaptainId: gt.viceCaptainId,
                            creditsUsed: gt.totalCredits || 98,
                          })
                        }
                        className="cm-btn-outline flex-1 py-2 text-xs"
                      >
                        <Eye className="h-3.5 w-3.5" /> {tx("Preview XI", "XI प्रीव्यू")}
                      </button>
                      {!deadlinePassed && (
                        <button
                          type="button"
                          disabled={pickingGuruId === gt._id}
                          onClick={() => handlePickGuruTeam(gt._id)}
                          className="cm-btn-primary flex-1 py-2 text-xs"
                        >
                          {pickingGuruId === gt._id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Sparkles className="h-3.5 w-3.5" />
                          )}
                          {tx("Pick This Team", "यह टीम चुनें")}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 5: LIVE BALL-BY-BALL COMMENTARY & CRR / RRR / FOW */}
      {tab === "commentary" && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="cm-card p-3.5">
              <p className="text-[10px] font-bold uppercase text-slate-400">
                {tx("Current Run Rate", "करंट रन रेट (CRR)")}
              </p>
              <p className="text-lg font-black text-[#071B2D] tabular-nums">
                {liveMatch.liveScore?.crr || "—"}
              </p>
            </div>
            <div className="cm-card p-3.5">
              <p className="text-[10px] font-bold uppercase text-slate-400">
                {tx("Required Run Rate", "रिक्वायर्ड रन रेट (RRR)")}
              </p>
              <p className="text-lg font-black text-rose-600 tabular-nums">
                {liveMatch.liveScore?.rrr || "—"}
              </p>
            </div>
            <div className="cm-card p-3.5">
              <p className="text-[10px] font-bold uppercase text-slate-400">
                {tx("Current Partnership", "मौजूदा साझेदारी")}
              </p>
              <p className="text-lg font-black text-[#009656] tabular-nums">
                {liveMatch.liveScore?.partnership || "—"}
              </p>
            </div>
            <div className="cm-card p-3.5">
              <p className="text-[10px] font-bold uppercase text-slate-400">{tx("Toss", "टॉस")}</p>
              <p className="text-xs font-extrabold text-[#071B2D] mt-0.5 line-clamp-2">
                {liveMatch.tossInfo || tx("Pending toss", "टॉस होना बाकी")}
              </p>
            </div>
          </div>

          {Array.isArray(liveMatch.liveScore?.fallOfWickets) &&
            liveMatch.liveScore.fallOfWickets.length > 0 && (
              <div className="cm-card p-4 space-y-2">
                <p className="text-xs font-black text-[#071B2D]">
                  {tx("Fall of Wickets", "विकेटों का पतन")}
                </p>
                <div className="flex flex-wrap gap-2">
                  {liveMatch.liveScore.fallOfWickets.map((f, idx) => (
                    <span
                      key={idx}
                      className="rounded-lg bg-rose-50 border border-rose-200 px-2.5 py-1 text-[11px] font-bold text-rose-700"
                    >
                      {f}
                    </span>
                  ))}
                </div>
              </div>
            )}

          <div className="cm-card overflow-hidden">
            <div className="px-4 py-3 bg-[#071B2D] text-white flex items-center justify-between">
              <span className="text-xs font-black flex items-center gap-1.5">
                <Mic className="h-3.5 w-3.5 text-[#00D97E]" />{" "}
                {tx("Live Ball-by-Ball Commentary", "लाइव बॉल-बाय-बॉल कमेंट्री")}
              </span>
              <span className="text-[10px] font-bold text-slate-300">
                {connected ? tx("Auto-updating via Socket.IO", "रियल-टाइम ऑटो-अपडेट") : tx("Live Feed", "लाइव फ़ीड")}
              </span>
            </div>
            {Array.isArray(liveMatch.commentary) && liveMatch.commentary.length > 0 ? (
              <div className="divide-y divide-slate-100">
                {liveMatch.commentary.map((c, idx) => (
                  <div key={c.id || idx} className="px-4 py-3 flex items-start gap-3">
                    <div className="flex flex-col items-center gap-1 shrink-0 w-12">
                      <span className="text-[11px] font-black text-[#071B2D] tabular-nums">{c.over}</span>
                      <span
                        className={`h-6 w-6 rounded-full text-[11px] font-black flex items-center justify-center ${
                          c.outcome === "W"
                            ? "bg-rose-500 text-white"
                            : c.outcome === "6"
                            ? "bg-[#FFB020] text-[#071B2D]"
                            : c.outcome === "4"
                            ? "bg-[#00B86B] text-white"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {c.outcome}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed pt-0.5">{c.text}</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-8 text-center text-xs text-slate-500">
                {tx(
                  "Live ball-by-ball commentary appears once the match starts (or when Admin simulates an over in Live Monitor).",
                  "मैच शुरू होते ही लाइव बॉल-बाय-बॉल कमेंट्री यहाँ दिखाई देगी।"
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: FULL BATTING & BOWLING SCORECARD */}
      {tab === "scorecard" && (
        <div className="space-y-5">
          {[scorecard?.team1, scorecard?.team2].filter(Boolean).map((inn, idx) => (
            <div key={idx} className="cm-card overflow-hidden">
              <div className="px-4 py-3 bg-[#071B2D] text-white flex items-center justify-between">
                <span className="text-sm font-black">
                  {inn.teamName} {tx("Innings", "पारी")}
                </span>
                <span className="text-xs font-extrabold text-[#00D97E]">
                  {idx === 0
                    ? `${liveMatch.liveScore?.team1Score || tx("Yet to bat", "बल्लेबाज़ी बाकी")} ${liveMatch.liveScore?.team1Overs || ""}`
                    : `${liveMatch.liveScore?.team2Score || tx("Yet to bat", "बल्लेबाज़ी बाकी")} ${liveMatch.liveScore?.team2Overs || ""}`}
                </span>
              </div>

              {inn.batting.length === 0 && inn.bowling.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  {tx(
                    "Scorecard updates appear automatically once the match begins.",
                    "मैच शुरू होते ही स्कोरकार्ड अपडेट अपने आप यहाँ दिखाई देंगे।"
                  )}
                </div>
              ) : (
                <div className="divide-y divide-slate-200">
                  {inn.batting.length > 0 && (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 text-[10px] font-extrabold uppercase text-slate-500">
                          <tr>
                            <th className="px-4 py-2">{tx("Batter", "बल्लेबाज़")}</th>
                            <th className="px-2 py-2 text-right">{tx("R", "रन")}</th>
                            <th className="px-2 py-2 text-right">{tx("B", "गेंद")}</th>
                            <th className="px-2 py-2 text-right">{tx("4s", "चौके")}</th>
                            <th className="px-2 py-2 text-right">{tx("6s", "छक्के")}</th>
                            <th className="px-2 py-2 text-right">SR</th>
                            <th className="px-4 py-2 text-right">{tx("FPts", "पॉइंट्स")}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {inn.batting.map((b) => (
                            <tr key={b.playerId}>
                              <td className="px-4 py-2.5 flex items-center gap-2">
                                <PlayerAvatar name={b.name} avatarUrl={b.avatarUrl} teamShortName={b.teamShortName} size="sm" />
                                <div>
                                  <p className="font-extrabold text-[#071B2D]">
                                    {b.name} {!b.isOut && <span className="text-[#00B86B]">*</span>}
                                  </p>
                                  <p className="text-[10px] text-slate-400">
                                    {b.isOut ? tx("out", "आउट") : tx("not out", "नाबाद")}
                                  </p>
                                </div>
                              </td>
                              <td className="px-2 py-2.5 text-right font-black">{b.runs}</td>
                              <td className="px-2 py-2.5 text-right text-slate-500">{b.balls}</td>
                              <td className="px-2 py-2.5 text-right text-slate-600">{b.fours}</td>
                              <td className="px-2 py-2.5 text-right text-slate-600">{b.sixes}</td>
                              <td className="px-2 py-2.5 text-right text-slate-500">{b.sr}</td>
                              <td className="px-4 py-2.5 text-right font-black text-[#009656]">{b.points}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {inn.bowling.length > 0 && (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 text-[10px] font-extrabold uppercase text-slate-500">
                          <tr>
                            <th className="px-4 py-2">{tx("Bowler", "गेंदबाज़")}</th>
                            <th className="px-2 py-2 text-right">{tx("O", "ओवर")}</th>
                            <th className="px-2 py-2 text-right">{tx("M", "मेडन")}</th>
                            <th className="px-2 py-2 text-right">{tx("R", "रन")}</th>
                            <th className="px-2 py-2 text-right">{tx("W", "विकेट")}</th>
                            <th className="px-2 py-2 text-right">{tx("Econ", "इको.")}</th>
                            <th className="px-4 py-2 text-right">{tx("FPts", "पॉइंट्स")}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {inn.bowling.map((bw) => (
                            <tr key={bw.playerId}>
                              <td className="px-4 py-2.5 flex items-center gap-2">
                                <PlayerAvatar name={bw.name} avatarUrl={bw.avatarUrl} teamShortName={bw.teamShortName} size="sm" />
                                <span className="font-extrabold text-[#071B2D]">{bw.name}</span>
                              </td>
                              <td className="px-2 py-2.5 text-right">{bw.overs}</td>
                              <td className="px-2 py-2.5 text-right text-slate-500">{bw.maidens}</td>
                              <td className="px-2 py-2.5 text-right text-slate-600">{bw.runs}</td>
                              <td className="px-2 py-2.5 text-right font-black text-[#071B2D]">{bw.wickets}</td>
                              <td className="px-2 py-2.5 text-right text-slate-500">{bw.econ}</td>
                              <td className="px-4 py-2.5 text-right font-black text-[#009656]">{bw.points}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* TAB 5: DREAM TEAM (HIGHEST-SCORING IDEAL XI ON GREEN PITCH) */}
      {tab === "dream-team" && (
        <div className="space-y-4">
          {!dreamTeam ? (
            <div className="cm-card p-8 text-center space-y-2">
              <Sparkles className="h-9 w-9 text-amber-400 mx-auto" />
              <h3 className="text-base font-black text-[#071B2D]">
                {tx("Dream Team Generates Live!", "ड्रीम टीम लाइव बनती है!")}
              </h3>
              <p className="text-xs text-slate-500">
                {tx(
                  "Once the match starts and fantasy points begin updating, the highest-scoring ideal 11-player Dream Team appears right here on the pitch.",
                  "मैच शुरू होने और फ़ैंटेसी पॉइंट्स अपडेट होते ही, सबसे ज़्यादा पॉइंट्स वाली आदर्श 11 खिलाड़ियों की ड्रीम टीम यहीं पिच पर दिखाई देगी।"
                )}
              </p>
            </div>
          ) : (
            <div className="max-w-lg mx-auto space-y-3">
              <div className="cm-card p-4 bg-[#071B2D] text-white flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-bold uppercase text-[#00D97E]">
                    {tx("Highest-Scoring Match XI", "मैच की सर्वश्रेष्ठ स्कोरिंग XI")}
                  </p>
                  <h3 className="text-base font-black">
                    {tx("Official Match Dream Team", "आधिकारिक मैच ड्रीम टीम")}
                  </h3>
                </div>
                <span className="rounded-xl bg-[#00B86B] px-3 py-1.5 text-sm font-black">
                  {dreamTeam.totalPoints} {tx("pts", "पॉइंट्स")}
                </span>
              </div>

              <GreenPitchTeamCard
                team={{
                  _id: "dream-team",
                  matchId: liveMatch._id,
                  teamName: tx("Match Dream Team XI", "मैच ड्रीम टीम XI"),
                  captainId: dreamTeam.captainId,
                  viceCaptainId: dreamTeam.viceCaptainId,
                  totalPoints: dreamTeam.totalPoints,
                  creditsUsed: 100,
                }}
                players={dreamTeam.players}
                team1Short={liveMatch.team1?.shortName}
                team2Short={liveMatch.team2?.shortName}
                editable={false}
                onPreview={() =>
                  setPreviewTeam({
                    teamName: tx(
                      `Match Dream Team (${dreamTeam.totalPoints} pts)`,
                      `मैच ड्रीम टीम (${dreamTeam.totalPoints} पॉइंट्स)`
                    ),
                    players: dreamTeam.players,
                    captainId: dreamTeam.captainId,
                    viceCaptainId: dreamTeam.viceCaptainId,
                    creditsUsed: 100,
                  })
                }
              />
            </div>
          )}
        </div>
      )}

      {/* TAB 6: PLAYER STATS, TOP CAPTAIN PICKS & PITCH INTELLIGENCE */}
      {tab === "stats" && (
        <div className="space-y-5">
          {/* Dream11 Venue, Pitch, Pace vs Spin & Head-to-Head Stats */}
          <div className="grid md:grid-cols-2 gap-4">
            <div className="cm-card p-5 space-y-3.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black text-[#071B2D]">
                  {tx("Pitch, Venue & Pace vs Spin", "पिच, स्टेडियम और पेस बनाम स्पिन")}
                </h3>
                <span className="rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-0.5 text-[10px] font-black">
                  {liveMatch.format}
                </span>
              </div>
              <p className="text-xs text-slate-600">{liveMatch.pitchReport}</p>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
                  <p className="text-[10px] font-bold text-slate-400">
                    {tx("AVG 1ST INN", "औसत पहली पारी")}
                  </p>
                  <p className="text-base font-black text-[#071B2D] tabular-nums">
                    {liveMatch.venueStats?.avg1stInnings || 176}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
                  <p className="text-[10px] font-bold text-slate-400">
                    {tx("AVG 2ND INN", "औसत दूसरी पारी")}
                  </p>
                  <p className="text-base font-black text-[#071B2D] tabular-nums">
                    {liveMatch.venueStats?.avg2ndInnings || 162}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
                  <p className="text-[10px] font-bold text-slate-400">
                    {tx("BAT 1ST WIN", "पहले बैटिंग जीत")}
                  </p>
                  <p className="text-base font-black text-[#009656] tabular-nums">
                    {liveMatch.venueStats?.batFirstWinPct || 52}%
                  </p>
                </div>
              </div>

              {/* Pace vs Spin Split Bar */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span className="text-[#071B2D]">
                    {tx("Pace Wickets:", "पेस विकेट:")} {liveMatch.venueStats?.paceWicketsPct || 62}%
                  </span>
                  <span className="text-[#009656]">
                    {tx("Spin Wickets:", "स्पिन विकेट:")} {liveMatch.venueStats?.spinWicketsPct || 38}%
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-emerald-200 overflow-hidden flex">
                  <div
                    className="h-full bg-[#071B2D]"
                    style={{ width: `${liveMatch.venueStats?.paceWicketsPct || 62}%` }}
                  />
                  <div
                    className="h-full bg-[#00B86B]"
                    style={{ width: `${liveMatch.venueStats?.spinWicketsPct || 38}%` }}
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-2 text-[11px] font-semibold text-slate-600">
                <span className="rounded-lg bg-slate-100 px-2.5 py-1">
                  {liveMatch.venueStats?.pitchType || tx("Balanced Pitch", "संतुलित पिच")}
                </span>
                <span className="rounded-lg bg-sky-50 text-sky-800 px-2.5 py-1">
                  {liveMatch.venueStats?.weather || tx("Clear Conditions", "साफ़ मौसम")}
                </span>
              </div>
            </div>

            <div className="space-y-4">
              {/* Head-to-Head Last 5 */}
              <div className="cm-card p-5 space-y-3">
                <h3 className="text-sm font-black text-[#071B2D] flex items-center gap-1.5">
                  <Flame className="h-4 w-4 text-[#FFB020]" />{" "}
                  {tx(
                    `Head-to-Head Record (Last ${liveMatch.headToHead?.total || 10})`,
                    `आमने-सामने रिकॉर्ड (पिछले ${liveMatch.headToHead?.total || 10})`
                  )}
                </h3>
                <div className="grid grid-cols-2 gap-3 text-center">
                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                    <p className="text-xs font-black text-[#071B2D]">{liveMatch.team1?.shortName}</p>
                    <p className="text-2xl font-black text-[#009656]">{liveMatch.headToHead?.team1Wins ?? 6}</p>
                    <p className="text-[10px] text-slate-400">{tx("Wins", "जीत")}</p>
                  </div>
                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                    <p className="text-xs font-black text-[#071B2D]">{liveMatch.team2?.shortName}</p>
                    <p className="text-2xl font-black text-[#071B2D]">{liveMatch.headToHead?.team2Wins ?? 4}</p>
                    <p className="text-[10px] text-slate-400">{tx("Wins", "जीत")}</p>
                  </div>
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold text-slate-500">
                    {tx("Last 5 Matches:", "पिछले 5 मैच:")}
                  </span>
                  <div className="flex gap-1">
                    {(liveMatch.headToHead?.recent5 || [liveMatch.team1Short, liveMatch.team2Short, liveMatch.team1Short]).map((w, i) => (
                      <span
                        key={i}
                        className={`rounded px-2 py-0.5 text-[10px] font-black ${
                          w === liveMatch.team1Short
                            ? "bg-[#00B86B] text-white"
                            : "bg-[#071B2D] text-white"
                        }`}
                      >
                        {w}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="cm-card p-4 space-y-2.5">
                <h3 className="text-sm font-black text-[#071B2D]">
                  {tx("Most-Captained Picks (% C By)", "सबसे ज़्यादा चुने गए कप्तान (% C)")}
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  {topCaptains.map((p) => (
                    <div key={p._id} className="rounded-xl bg-slate-50 border border-slate-200 p-2 flex items-center gap-2">
                      <PlayerAvatar name={p.name} avatarUrl={p.avatarUrl} teamShortName={p.teamShortName} size="sm" />
                      <div className="min-w-0">
                        <p className="text-[11px] font-extrabold text-[#071B2D] truncate">{p.shortName}</p>
                        <p className="text-[10px] font-bold text-amber-700">
                          {tx("C", "कप्तान")}: {p.captainPercent}% • {tx("VC", "उपकप्तान")}: {p.viceCaptainPercent}%
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="cm-card overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">{tx("Player", "खिलाड़ी")}</th>
                  <th className="px-2 py-3">{tx("Role", "भूमिका")}</th>
                  <th className="px-2 py-3 text-center">{tx("Sel %", "चयन %")}</th>
                  <th className="px-2 py-3 text-center">{tx("% C", "% कप्तान")}</th>
                  <th className="px-2 py-3 text-center">{tx("% VC", "% उपकप्तान")}</th>
                  <th className="px-4 py-3 text-right">
                    {inningsFilter === "SECOND_INNINGS"
                      ? tx("2nd Inn Pts", "दूसरी पारी के पॉइंट्स")
                      : tx("Match Pts", "मैच पॉइंट्स")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {[...(players || [])]
                  .sort((a, b) => pointsOf(b) - pointsOf(a) || (b.selectionPercent || 0) - (a.selectionPercent || 0))
                  .map((p) => (
                    <tr key={p._id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2.5">
                          <PlayerAvatar name={p.name} avatarUrl={p.avatarUrl} teamShortName={p.teamShortName} size="sm" />
                          <div>
                            <p className="font-extrabold text-[#071B2D]">{p.name}</p>
                            <p className="text-[10px] text-slate-500">
                              {p.teamShortName} • {p.credits} {tx("Cr", "क्रेडिट")}{" "}
                              {p.inPlayingXI ? `• ${tx("XI", "प्लेइंग XI")}` : ""}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-2 py-2.5">
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold">
                          {translateRole(p.category)}
                        </span>
                      </td>
                      <td className="px-2 py-2.5 text-center font-semibold">{p.selectionPercent}%</td>
                      <td className="px-2 py-2.5 text-center font-bold text-amber-700">{p.captainPercent}%</td>
                      <td className="px-2 py-2.5 text-center font-bold text-slate-600">{p.viceCaptainPercent}%</td>
                      <td className="px-4 py-2.5 text-right font-black text-[#009656] tabular-nums">
                        {pointsOf(p)}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modals */}
      {joiningContest && (
        <JoinContestModal
          contest={joiningContest}
          matchId={liveMatch._id}
          userTeams={userTeams}
          userCoupons={userCoupons}
          existingTeamIdsInContest={entriesByContest.get(joiningContest._id) || []}
          onClose={() => setJoiningContest(null)}
        />
      )}

      <CreatePrivateContestModal
        open={privateModalOpen}
        onClose={() => setPrivateModalOpen(false)}
        matchId={liveMatch._id}
      />

      <PitchPreviewModal
        open={Boolean(previewTeam)}
        onClose={() => setPreviewTeam(null)}
        players={previewTeam?.players || []}
        backups={previewTeam?.backups || []}
        captainId={previewTeam?.effectiveCaptainId || previewTeam?.captainId}
        viceCaptainId={previewTeam?.effectiveViceCaptainId || previewTeam?.viceCaptainId}
        teamName={previewTeam?.teamName}
        team1Short={liveMatch.team1?.shortName}
        team2Short={liveMatch.team2?.shortName}
        creditsUsed={previewTeam?.creditsUsed || 0}
      />

      <BackupsModal
        open={Boolean(backupsTeam)}
        onClose={() => setBackupsTeam(null)}
        team={backupsTeam}
        allMatchPlayers={players}
      />

      {/* Dream11 Compare My Teams Modal (Team A vs Team B) */}
      {compareOpen && userTeams.length >= 2 && (() => {
        const tA = userTeams.find((ut) => ut._id === compareA) || userTeams[0];
        const tB = userTeams.find((ut) => ut._id === compareB) || userTeams[1];
        const setA = new Set((tA?.playerIds || []).map(String));
        const setB = new Set((tB?.playerIds || []).map(String));
        const common = [...setA].filter((id) => setB.has(id)).map((id) => playerMap.get(id)).filter(Boolean);
        const onlyA = [...setA].filter((id) => !setB.has(id)).map((id) => playerMap.get(id)).filter(Boolean);
        const onlyB = [...setB].filter((id) => !setA.has(id)).map((id) => playerMap.get(id)).filter(Boolean);
        return (
          <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-3">
            <div className="bg-white rounded-3xl max-w-xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
              <div className="bg-[#071B2D] text-white px-5 py-4 flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-black text-[#00D97E] uppercase">
                    {tx("Self Team Analyzer", "टीम तुलना विश्लेषक")}
                  </p>
                  <h3 className="text-base font-black">
                    {tx("Compare My Teams", "मेरी टीमों की तुलना करें")}
                  </h3>
                </div>
                <button
                  onClick={() => setCompareOpen(false)}
                  aria-label={t("close")}
                  className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="p-4 bg-slate-50 border-b border-slate-200 grid grid-cols-2 gap-3">
                <select
                  value={tA?._id}
                  onChange={(e) => setCompareA(e.target.value)}
                  className="cm-input text-xs font-bold"
                >
                  {userTeams.map((ut) => (
                    <option key={ut._id} value={ut._id}>
                      {ut.teamName} ({ut.totalPoints || 0} {tx("pts", "पॉइंट्स")})
                    </option>
                  ))}
                </select>
                <select
                  value={tB?._id}
                  onChange={(e) => setCompareB(e.target.value)}
                  className="cm-input text-xs font-bold"
                >
                  {userTeams.map((ut) => (
                    <option key={ut._id} value={ut._id}>
                      {ut.teamName} ({ut.totalPoints || 0} {tx("pts", "पॉइंट्स")})
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-emerald-50/60 border border-emerald-200 p-3 space-y-1.5">
                    <p className="text-[11px] font-black text-emerald-900">
                      {tx(`Only in ${tA?.teamName}`, `सिर्फ़ ${tA?.teamName} में`)} ({onlyA.length})
                    </p>
                    {onlyA.map((p) => (
                      <div key={p._id} className="flex items-center justify-between text-[11px]">
                        <span className="font-bold text-[#071B2D] truncate">{p.shortName}</span>
                        <span className="font-black text-[#009656]">{pointsOf(p) || p.credits}</span>
                      </div>
                    ))}
                  </div>
                  <div className="rounded-2xl bg-sky-50/60 border border-sky-200 p-3 space-y-1.5">
                    <p className="text-[11px] font-black text-sky-900">
                      {tx(`Only in ${tB?.teamName}`, `सिर्फ़ ${tB?.teamName} में`)} ({onlyB.length})
                    </p>
                    {onlyB.map((p) => (
                      <div key={p._id} className="flex items-center justify-between text-[11px]">
                        <span className="font-bold text-[#071B2D] truncate">{p.shortName}</span>
                        <span className="font-black text-sky-700">{pointsOf(p) || p.credits}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3 space-y-1.5">
                  <p className="text-[11px] font-black text-slate-700">
                    {tx("Common Players", "दोनों टीमों में कॉमन खिलाड़ी")} ({common.length})
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {common.map((p) => (
                      <span
                        key={p._id}
                        className="rounded-lg bg-white border border-slate-200 px-2 py-1 text-[10px] font-bold text-[#071B2D]"
                      >
                        {p.shortName}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Dream11 Sticky Floating Bottom "CREATE TEAM" Pill on Mobile */}
      {(!deadlinePassed || (inningsFilter === "SECOND_INNINGS" && !isCompleted)) && (
        <div className="md:hidden fixed bottom-[72px] inset-x-0 z-30 flex justify-center pointer-events-none px-4">
          <Link
            href={`/create-team/${liveMatch._id}${
              inningsFilter === "SECOND_INNINGS" ? "?inningsMode=SECOND_INNINGS" : ""
            }`}
            className="pointer-events-auto inline-flex items-center gap-2 rounded-full bg-[#071B2D] hover:bg-[#0D2E4A] text-white px-6 py-3 text-xs font-black shadow-2xl ring-2 ring-[#00D97E]/70"
          >
            <Plus className="h-4 w-4 text-[#00D97E]" />
            {inningsFilter === "SECOND_INNINGS"
              ? tx("CREATE 2ND INNINGS TEAM", "दूसरी पारी की टीम बनाएं")
              : `${tx("CREATE TEAM", "टीम बनाएं")} (${userTeams.length})`}
          </Link>
        </div>
      )}
    </div>
  );
}
