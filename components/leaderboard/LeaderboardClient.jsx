"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSocket } from "@/hooks/useSocket";
import PlayerAvatar from "@/components/common/PlayerAvatar";
import { toggleFollowUserAction } from "@/app/actions/dream11";
import { useLang } from "@/components/common/LangProvider";
import { useUIStore } from "@/stores/useUIStore";
import {
  ArrowUp,
  ArrowDown,
  Minus,
  Trophy,
  Radio,
  ChevronLeft,
  ChevronRight,
  X,
  RefreshCw,
  Award,
  GitCompare,
  LayoutGrid,
  ListChecks,
  Search,
  UserPlus,
  UserCheck,
} from "lucide-react";

const PITCH_ROWS = [
  { key: "WK", label: "WICKET-KEEPERS", labelHi: "विकेटकीपर" },
  { key: "BAT", label: "BATTERS", labelHi: "बल्लेबाज़" },
  { key: "AR", label: "ALL-ROUNDERS", labelHi: "ऑल-राउंडर" },
  { key: "BOWL", label: "BOWLERS", labelHi: "गेंदबाज़" },
];

export default function LeaderboardClient({
  contest,
  match,
  initialRows,
  initialMyRows,
  initialPagination,
  initialFollowingIds = [],
  currentUserId,
}) {
  const addToast = useUIStore((s) => s.addToast);
  const { tx, translateStatus, translateRole } = useLang();
  const [rows, setRows] = useState(initialRows || []);
  const [myRows, setMyRows] = useState(initialMyRows || []);
  const [pagination, setPagination] = useState(
    initialPagination || { page: 1, totalPages: 1, total: 0 }
  );
  const [liveScore, setLiveScore] = useState(match?.liveScore || {});
  const [loadingPage, setLoadingPage] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterScope, setFilterScope] = useState("ALL"); // "ALL" | "FOLLOWING"
  const [followingSet, setFollowingSet] = useState(() => new Set(initialFollowingIds || []));

  const winnerCutoffRank = Number(contest?.winnerCount || 0);

  async function handleToggleFollow(e, uid) {
    e.stopPropagation();
    const res = await toggleFollowUserAction({ targetUserId: uid });
    if (res.ok) {
      setFollowingSet((prev) => {
        const next = new Set(prev);
        if (res.following) next.add(uid);
        else next.delete(uid);
        return next;
      });
      addToast(res.message, "success");
    } else {
      addToast(res.error || tx("Follow failed", "फ़ॉलो नहीं हो सका"), "error");
    }
  }

  const visibleRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rows.filter((r) => {
      if (filterScope === "FOLLOWING" && r.userId !== currentUserId && !followingSet.has(r.userId)) {
        return false;
      }
      if (!q) return true;
      return (
        (r.username || "").toLowerCase().includes(q) ||
        (r.displayName || "").toLowerCase().includes(q) ||
        (r.teamName || "").toLowerCase().includes(q)
      );
    });
  }, [rows, searchQuery, filterScope, followingSet, currentUserId]);

  // Dream11 Opponent Inspector Modal: Pitch View | Breakdown | Compare
  const [inspectData, setInspectData] = useState(null);
  const [inspectTab, setInspectTab] = useState("pitch"); // "pitch" | "breakdown" | "compare"
  const [inspectLoading, setInspectLoading] = useState(false);

  const fetchPage = useCallback(
    async (pageNum = 1) => {
      setLoadingPage(true);
      try {
        const res = await fetch(
          `/api/live/leaderboard/${contest._id}?page=${pageNum}&limit=20`,
          { cache: "no-store" }
        );
        const data = await res.json();
        if (data.ok) {
          setRows(data.rows || []);
          setMyRows(data.myRows || []);
          setPagination(data.pagination);
          if (data.match?.liveScore) setLiveScore(data.match.liveScore);
        }
      } finally {
        setLoadingPage(false);
      }
    },
    [contest._id]
  );

  const { connected } = useSocket({
    matchId: match?._id,
    contestId: contest._id,
    onEvent: (event) => {
      if (event === "leaderboard:update" || event === "match:update") {
        fetchPage(pagination.page);
      }
    },
  });

  // Vercel serverless par Socket.IO available nahi hai — tab yahi polling
  // leaderboard ko live rakhti hai. Socket connected hote hi band ho jati hai.
  useEffect(() => {
    if (connected) return;
    const timer = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      fetchPage(pagination.page);
    }, 15000);
    return () => clearInterval(timer);
  }, [connected, fetchPage, pagination.page]);

  async function inspectTeam(row) {
    setInspectLoading(true);
    setInspectTab("pitch");
    setInspectData({ row, players: [], comparison: null });
    try {
      const myTeamId = myRows[0]?.fantasyTeamId || "";
      const url = `/api/live/leaderboard/${contest._id}?teamId=${row.fantasyTeamId}${
        myTeamId ? `&compareWithTeamId=${myTeamId}` : ""
      }`;
      const res = await fetch(url, { cache: "no-store" });
      const data = await res.json();
      if (data.ok) {
        setInspectData({
          row,
          team: data.team,
          players: data.players || [],
          comparison: data.comparison || null,
        });
      }
    } finally {
      setInspectLoading(false);
    }
  }

  const groupedPitch = { WK: [], BAT: [], AR: [], BOWL: [] };
  for (const p of inspectData?.players || []) {
    if (groupedPitch[p.category]) groupedPitch[p.category].push(p);
  }

  const lastOverBalls = liveScore?.lastOverBalls || [];

  return (
    <div className="space-y-5">
      {/* Live Score & Contest Header */}
      <div className="rounded-3xl bg-[#071B2D] text-white p-5 shadow-xl space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <Link
              href={`/contest/${contest._id}`}
              className="text-[11px] font-bold text-[#00D97E] hover:underline"
            >
              {tx("← Back to Contest Details", "← कॉन्टेस्ट विवरण पर वापस")}
            </Link>
            <h1 className="text-xl font-black mt-0.5">
              {contest.name} — {tx("Live Leaderboard", "लाइव लीडरबोर्ड")}
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-bold">
              <Radio
                className={`h-3.5 w-3.5 ${
                  connected ? "text-[#00D97E] animate-pulse" : "text-slate-400"
                }`}
              />
              {connected ? tx("Socket.IO Live", "लाइव कनेक्टेड") : tx("Connecting...", "कनेक्ट हो रहा है...")}
            </span>
            <button
              onClick={() => fetchPage(pagination.page)}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 transition"
              title={tx("Refresh leaderboard", "लीडरबोर्ड रिफ़्रेश करें")}
            >
              <RefreshCw className={`h-4 w-4 ${loadingPage ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        {match && (
          <div className="rounded-2xl bg-[#071321] border border-slate-800 p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-3 font-black">
              <span>
                {match.team1Short}:{" "}
                <span className="text-[#00D97E]">{liveScore?.team1Score || "—"}</span>{" "}
                <span className="text-slate-400 font-medium">{liveScore?.team1Overs}</span>
              </span>
              <span className="text-slate-600">|</span>
              <span>
                {match.team2Short}:{" "}
                <span className="text-[#00D97E]">{liveScore?.team2Score || "—"}</span>{" "}
                <span className="text-slate-400 font-medium">{liveScore?.team2Overs}</span>
              </span>
              {lastOverBalls.length > 0 && (
                <div className="flex items-center gap-1 pl-2">
                  {lastOverBalls.map((b, idx) => (
                    <span
                      key={idx}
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
            <span className="text-emerald-300 font-semibold">
              {liveScore?.summary || translateStatus(match.status)}
            </span>
          </div>
        )}
      </div>

      {/* User's Pinned Rank Card */}
      {myRows.length > 0 && (
        <div className="cm-card border-emerald-300 bg-emerald-50/70 p-4 space-y-2">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-800">
            {tx("Your Position in this Contest", "इस कॉन्टेस्ट में आपकी स्थिति")}
          </p>
          <div className="space-y-2">
            {myRows.map((r) => (
              <button
                key={r._id}
                onClick={() => inspectTeam(r)}
                className="w-full flex items-center justify-between bg-white rounded-xl border border-emerald-200 px-3.5 py-2.5 text-left hover:shadow-sm transition"
              >
                <div className="flex items-center gap-3">
                  <span className="text-base font-black text-[#009656] w-10">#{r.rank}</span>
                  <div>
                    <p className="text-xs font-black text-[#071B2D]">{r.teamName}</p>
                    <p className="text-[11px] text-slate-500">
                      {tx(
                        "Tap for Pitch View & Points Breakdown",
                        "पिच व्यू और पॉइंट्स विवरण देखने के लिए टैप करें"
                      )}
                    </p>
                  </div>
                </div>
                <span className="text-sm font-black text-[#071B2D] tabular-nums">
                  {r.totalPoints} {tx("pts", "अंक")}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Top 3 Podium */}
      {rows.length >= 1 && pagination.page === 1 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {rows.slice(0, 3).map((r, idx) => (
            <button
              key={r._id}
              onClick={() => inspectTeam(r)}
              className={`cm-card-hover p-4 text-left flex items-center gap-3 ${
                idx === 0 ? "border-amber-300 bg-amber-50/40" : ""
              }`}
            >
              <div
                className="h-11 w-11 rounded-full flex items-center justify-center font-black text-white shrink-0 shadow"
                style={{ backgroundColor: r.avatarColor || "#00B86B" }}
              >
                #{r.rank}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-black text-[#071B2D] truncate">@{r.username}</p>
                <p className="text-[11px] text-slate-500 truncate">{r.teamName}</p>
                <p className="text-sm font-black text-[#009656] mt-0.5 tabular-nums">
                  {r.totalPoints} {tx("pts", "अंक")}
                </p>
              </div>
              {idx === 0 && <Trophy className="h-5 w-5 text-[#FFB020] shrink-0" />}
            </button>
          ))}
        </div>
      )}

      {/* Full Leaderboard Table with Dream11 Search, Following Filter & Winning Zone Divider */}
      <div className="cm-card overflow-hidden">
        <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-extrabold text-[#071B2D]">
              {tx("Participants", "प्रतिभागी")} ({pagination.total})
            </span>
            {winnerCutoffRank > 0 && (
              <span className="rounded-full bg-emerald-100 text-emerald-800 px-2 py-0.5 text-[10px] font-black">
                {tx(
                  `Winning Zone: Top #${winnerCutoffRank}`,
                  `विनिंग ज़ोन: टॉप #${winnerCutoffRank}`
                )}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl bg-slate-200/70 p-0.5 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setFilterScope("ALL")}
                className={`px-2.5 py-1 rounded-lg ${
                  filterScope === "ALL" ? "bg-[#071B2D] text-white" : "text-slate-600"
                }`}
              >
                {tx("All Teams", "सभी टीमें")}
              </button>
              <button
                type="button"
                onClick={() => setFilterScope("FOLLOWING")}
                className={`px-2.5 py-1 rounded-lg ${
                  filterScope === "FOLLOWING" ? "bg-[#071B2D] text-white" : "text-slate-600"
                }`}
              >
                {tx("Following", "फ़ॉलोइंग")}
              </button>
            </div>
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={tx("Search player...", "खिलाड़ी खोजें...")}
                className="cm-input pl-8 py-1 text-xs w-40"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/60 text-[10px] font-extrabold uppercase tracking-wider text-slate-500 border-b border-slate-100">
              <tr>
                <th className="px-4 py-2.5 w-16">{tx("Rank", "रैंक")}</th>
                <th className="px-3 py-2.5">{tx("Player & Team", "खिलाड़ी और टीम")}</th>
                <th className="px-3 py-2.5 text-right">{tx("Points", "पॉइंट्स")}</th>
                <th className="px-4 py-2.5 text-right w-24">{tx("Move / Net", "बदलाव / फ़ॉलो")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleRows.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-10 text-center text-slate-500">
                    {tx("No matching entries found.", "कोई मेल खाने वाली एंट्री नहीं मिली।")}
                  </td>
                </tr>
              ) : (
                visibleRows.flatMap((r, idx) => {
                  const isMe = r.userId === currentUserId;
                  const isFollowing = followingSet.has(r.userId);
                  const mv = Number(r.rankMovement || 0);
                  const inWinZone = winnerCutoffRank > 0 && r.rank <= winnerCutoffRank;
                  const prevRow = idx > 0 ? visibleRows[idx - 1] : null;
                  const showWinDivider =
                    winnerCutoffRank > 0 &&
                    prevRow &&
                    prevRow.rank <= winnerCutoffRank &&
                    r.rank > winnerCutoffRank;
                  const initials = (r.displayName || r.username || "P").slice(0, 2).toUpperCase();

                  const list = [];
                  if (showWinDivider) {
                    list.push(
                      <tr key={`wz-${r._id}`} className="bg-emerald-600/10">
                        <td colSpan={4} className="px-4 py-1.5 text-center text-[10px] font-black text-emerald-800 tracking-wider uppercase border-y-2 border-[#00B86B]">
                          {tx(
                            `▲ WINNING ZONE ABOVE (TOP #${winnerCutoffRank} WIN PRIZES) ▲`,
                            `▲ ऊपर विनिंग ज़ोन है (टॉप #${winnerCutoffRank} को इनाम मिलेगा) ▲`
                          )}
                        </td>
                      </tr>
                    );
                  }
                  list.push(
                    <tr
                      key={r._id}
                      onClick={() => inspectTeam(r)}
                      className={`cursor-pointer transition ${
                        isMe
                          ? "bg-emerald-50/70 hover:bg-emerald-100/60"
                          : inWinZone
                          ? "bg-emerald-50/20 hover:bg-slate-50"
                          : "hover:bg-slate-50"
                      }`}
                    >
                      <td className="px-4 py-3 font-black text-[#071B2D] tabular-nums">
                        <div className="flex items-center gap-1">
                          <span>#{r.rank}</span>
                          {inWinZone && <Trophy className="h-3 w-3 text-[#00B86B]" />}
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2.5">
                          <span
                            className="h-8 w-8 rounded-full flex items-center justify-center text-[11px] font-black text-white shrink-0"
                            style={{ backgroundColor: r.avatarColor || "#071B2D" }}
                          >
                            {initials}
                          </span>
                          <div>
                            <p className="font-extrabold text-[#071B2D]">
                              @{r.username}{" "}
                              {isMe && (
                                <span className="ml-1 rounded bg-[#00B86B] text-white px-1.5 py-0.5 text-[9px] font-bold">
                                  {tx("YOU", "आप")}
                                </span>
                              )}
                            </p>
                            <p className="text-[11px] text-slate-500">{r.teamName}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-right font-black text-[#071B2D] tabular-nums">
                        {r.totalPoints}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          {mv > 0 ? (
                            <span className="inline-flex items-center gap-0.5 font-bold text-emerald-600">
                              <ArrowUp className="h-3.5 w-3.5" /> {mv}
                            </span>
                          ) : mv < 0 ? (
                            <span className="inline-flex items-center gap-0.5 font-bold text-rose-500">
                              <ArrowDown className="h-3.5 w-3.5" /> {Math.abs(mv)}
                            </span>
                          ) : (
                            <span className="inline-flex items-center text-slate-400">
                              <Minus className="h-3.5 w-3.5" />
                            </span>
                          )}
                          {!isMe && (
                            <button
                              type="button"
                              onClick={(e) => handleToggleFollow(e, r.userId)}
                              title={isFollowing ? tx("Unfollow", "अनफ़ॉलो करें") : tx("Follow player", "खिलाड़ी को फ़ॉलो करें")}
                              className={`p-1 rounded-lg border transition ${
                                isFollowing
                                  ? "bg-emerald-50 border-emerald-300 text-emerald-700"
                                  : "bg-white border-slate-200 text-slate-500 hover:text-[#071B2D]"
                              }`}
                            >
                              {isFollowing ? (
                                <UserCheck className="h-3.5 w-3.5" />
                              ) : (
                                <UserPlus className="h-3.5 w-3.5" />
                              )}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                  return list;
                })
              )}
            </tbody>
          </table>
        </div>

        {pagination.totalPages > 1 && (
          <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs">
            <span className="text-slate-500">
              {tx(
                `Page ${pagination.page} of ${pagination.totalPages}`,
                `पेज ${pagination.page} / ${pagination.totalPages}`
              )}
            </span>
            <div className="flex items-center gap-2">
              <button
                disabled={pagination.page <= 1 || loadingPage}
                onClick={() => fetchPage(pagination.page - 1)}
                className="cm-btn-outline py-1.5 px-2.5 text-xs"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                disabled={pagination.page >= pagination.totalPages || loadingPage}
                onClick={() => fetchPage(pagination.page + 1)}
                className="cm-btn-outline py-1.5 px-2.5 text-xs"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Dream11 Opponent Inspector Modal: Pitch View + Breakdown + Compare Teams */}
      {inspectData && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6">
          <div className="bg-white rounded-3xl max-w-xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="bg-[#071B2D] text-white px-5 py-3.5 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold text-[#00D97E]">
                  {tx("Rank", "रैंक")} #{inspectData.row.rank} • @{inspectData.row.username}
                </p>
                <h3 className="text-base font-black">
                  {inspectData.row.teamName} — {inspectData.row.totalPoints} {tx("pts", "अंक")}
                </h3>
              </div>
              <button
                onClick={() => setInspectData(null)}
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Inspector Sub-Tabs */}
            <div className="px-4 py-2 bg-slate-100 border-b border-slate-200 grid grid-cols-3 gap-1.5">
              {[
                { key: "pitch", label: tx("Pitch View", "पिच व्यू"), icon: LayoutGrid },
                { key: "breakdown", label: tx("Points Breakdown", "पॉइंट्स विवरण"), icon: ListChecks },
                {
                  key: "compare",
                  label: tx("Compare Teams", "टीम तुलना"),
                  icon: GitCompare,
                  disabled: !inspectData.comparison,
                },
              ].map((tab) => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.key}
                    disabled={tab.disabled}
                    onClick={() => setInspectTab(tab.key)}
                    className={`py-2 px-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition disabled:opacity-40 ${
                      inspectTab === tab.key
                        ? "bg-[#071B2D] text-white shadow-sm"
                        : "text-slate-600 hover:bg-white"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span className="truncate">{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex-1 overflow-y-auto">
              {inspectLoading ? (
                <p className="py-12 text-center text-xs text-slate-500">
                  {tx(
                    "Loading live opponent team & fantasy points...",
                    "प्रतिद्वंद्वी की टीम और फ़ैंटेसी पॉइंट्स लोड हो रहे हैं..."
                  )}
                </p>
              ) : inspectTab === "pitch" ? (
                /* TAB 1: FULL GREEN CRICKET GROUND PITCH VIEW */
                <div
                  className="relative px-3 py-5 space-y-5 text-white"
                  style={{
                    backgroundImage:
                      "radial-gradient(circle at center, #1F8D4D 0%, #136B36 58%, #0B4D25 100%)",
                  }}
                >
                  <div className="pointer-events-none absolute inset-4 rounded-[120px] border-2 border-white/25" />
                  {PITCH_ROWS.map((row) => (
                    <div key={row.key} className="relative z-10 text-center space-y-2">
                      <p className="text-[10px] font-extrabold tracking-widest text-emerald-100/90 uppercase">
                        {tx(row.label, row.labelHi)} ({groupedPitch[row.key].length})
                      </p>
                      <div className="flex flex-wrap items-center justify-center gap-3">
                        {groupedPitch[row.key].map((p) => {
                          const isT1 = p.teamShortName === match?.team1Short;
                          return (
                            <div key={p.playerId} className="flex flex-col items-center w-[76px] relative">
                              {p.roleTag === "C" && (
                                <span className="absolute -top-1 right-1 z-20 h-5 w-5 rounded-full bg-[#FFB020] text-[#071B2D] font-black text-[10px] flex items-center justify-center shadow ring-2 ring-white">
                                  C
                                </span>
                              )}
                              {p.roleTag === "VC" && (
                                <span className="absolute -top-1 right-1 z-20 h-5 w-5 rounded-full bg-white text-[#071B2D] font-black text-[9px] flex items-center justify-center shadow ring-2 ring-[#071B2D]">
                                  VC
                                </span>
                              )}
                              <PlayerAvatar
                                name={p.name}
                                avatarUrl={p.avatarUrl}
                                teamShortName={p.teamShortName}
                                size="lg"
                                ringClass={isT1 ? "border-white" : "border-[#071B2D]"}
                              />
                              <span
                                className={`mt-1 px-1.5 py-0.5 rounded text-[10px] font-bold truncate max-w-full shadow ${
                                  isT1 ? "bg-[#071B2D] text-white" : "bg-white text-[#071B2D]"
                                }`}
                              >
                                {p.shortName}
                              </span>
                              <span className="text-[10px] font-black text-[#FFB020] mt-0.5">
                                {p.effectivePoints} {tx("pts", "अंक")}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              ) : inspectTab === "breakdown" ? (
                /* TAB 2: EXPLAINABLE LINE-BY-LINE BREAKDOWN */
                <div className="p-4 space-y-2.5">
                  {(inspectData.players || []).map((p) => (
                    <div key={p.playerId} className="rounded-2xl border border-slate-200 p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <PlayerAvatar
                            name={p.name}
                            avatarUrl={p.avatarUrl}
                            teamShortName={p.teamShortName}
                            size="sm"
                          />
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-700">
                            {translateRole(p.category)}
                          </span>
                          <span className="text-xs font-black text-[#071B2D]">{p.name}</span>
                          {p.roleTag && (
                            <span className="rounded-full bg-[#FFB020] text-[#071B2D] px-2 py-0.5 text-[10px] font-black">
                              {p.roleTag} ({p.multiplier}x)
                            </span>
                          )}
                        </div>
                        <span className="text-sm font-black text-[#009656] tabular-nums">
                          {p.effectivePoints} {tx("pts", "अंक")}
                        </span>
                      </div>
                      {p.breakdown?.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {p.breakdown.map((b, i) => (
                            <span
                              key={i}
                              className="inline-flex items-center gap-1 rounded-lg bg-slate-50 border border-slate-200 px-2 py-0.5 text-[10px] text-slate-600"
                            >
                              <span>{b.label}:</span>
                              <strong className={b.points < 0 ? "text-rose-600" : "text-emerald-700"}>
                                {b.points > 0 ? `+${b.points}` : b.points}
                              </strong>
                            </span>
                          ))}
                        </div>
                      ) : (
                        <p className="text-[11px] text-slate-400 flex items-center gap-1">
                          <Award className="h-3 w-3" />{" "}
                          {tx("No scoring events recorded yet.", "अभी तक कोई स्कोरिंग इवेंट दर्ज नहीं हुआ है।")}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                /* TAB 3: SIDE-BY-SIDE TEAM COMPARISON */
                inspectData.comparison && (
                  <div className="p-4 space-y-4 text-xs">
                    {/* Points Gap Banner */}
                    <div className="rounded-2xl bg-[#071B2D] text-white p-4 grid grid-cols-3 items-center text-center">
                      <div>
                        <p className="text-[10px] text-[#00D97E] font-bold uppercase">
                          {tx("Your Team", "आपकी टीम")}
                        </p>
                        <p className="font-black truncate">{inspectData.comparison.myTeamName}</p>
                        <p className="text-lg font-black">
                          {inspectData.comparison.myTotalPoints} {tx("pts", "अंक")}
                        </p>
                      </div>
                      <div>
                        <span
                          className={`inline-block rounded-full px-3 py-1 text-xs font-black ${
                            inspectData.comparison.pointsDiff >= 0
                              ? "bg-emerald-500/20 text-[#00D97E]"
                              : "bg-rose-500/20 text-rose-300"
                          }`}
                        >
                          {inspectData.comparison.pointsDiff >= 0
                            ? tx(
                                `You lead by +${inspectData.comparison.pointsDiff}`,
                                `आप +${inspectData.comparison.pointsDiff} से आगे हैं`
                              )
                            : tx(
                                `Trail by ${Math.abs(inspectData.comparison.pointsDiff)}`,
                                `${Math.abs(inspectData.comparison.pointsDiff)} अंक पीछे`
                              )}
                        </span>
                      </div>
                      <div>
                        <p className="text-[10px] text-amber-300 font-bold uppercase">
                          @{inspectData.row.username}
                        </p>
                        <p className="font-black truncate">{inspectData.row.teamName}</p>
                        <p className="text-lg font-black">
                          {inspectData.comparison.oppTotalPoints} {tx("pts", "अंक")}
                        </p>
                      </div>
                    </div>

                    {/* Differential Players (Game Changers) */}
                    <div className="space-y-2">
                      <p className="text-[11px] font-black uppercase text-slate-500">
                        {tx("Different Players (Trump Cards)", "अलग खिलाड़ी (ट्रम्प कार्ड)")}
                      </p>
                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="space-y-1.5">
                          <p className="text-[10px] font-bold text-[#009656]">
                            {tx(
                              `Only in Your Team (${inspectData.comparison.onlyMine.length})`,
                              `सिर्फ़ आपकी टीम में (${inspectData.comparison.onlyMine.length})`
                            )}
                          </p>
                          {inspectData.comparison.onlyMine.map((p) => (
                            <div
                              key={p.playerId}
                              className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-2 flex items-center justify-between gap-1.5"
                            >
                              <div className="flex items-center gap-1.5 min-w-0">
                                <PlayerAvatar name={p.name} avatarUrl={p.avatarUrl} teamShortName={p.teamShortName} size="sm" />
                                <span className="font-bold truncate">{p.shortName}</span>
                              </div>
                              <span className="font-black text-[#009656]">{p.effectivePoints}</span>
                            </div>
                          ))}
                        </div>
                        <div className="space-y-1.5">
                          <p className="text-[10px] font-bold text-amber-700">
                            {tx(
                              `Only in Opponent (${inspectData.comparison.onlyOpponent.length})`,
                              `सिर्फ़ प्रतिद्वंद्वी में (${inspectData.comparison.onlyOpponent.length})`
                            )}
                          </p>
                          {inspectData.comparison.onlyOpponent.map((p) => (
                            <div
                              key={p.playerId}
                              className="rounded-xl bg-amber-50/70 border border-amber-200 p-2 flex items-center justify-between gap-1.5"
                            >
                              <div className="flex items-center gap-1.5 min-w-0">
                                <PlayerAvatar name={p.name} avatarUrl={p.avatarUrl} teamShortName={p.teamShortName} size="sm" />
                                <span className="font-bold truncate">{p.shortName}</span>
                              </div>
                              <span className="font-black text-amber-800">{p.effectivePoints}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Common Players */}
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-black uppercase text-slate-500">
                        {tx(
                          `Common Players (${inspectData.comparison.commonPlayers.length})`,
                          `कॉमन खिलाड़ी (${inspectData.comparison.commonPlayers.length})`
                        )}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {inspectData.comparison.commonPlayers.map((p) => (
                          <span
                            key={p.playerId}
                            className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700"
                          >
                            {p.shortName} <strong className="text-[#009656]">{p.basePoints}</strong>
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                )
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
