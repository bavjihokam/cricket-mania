"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSocket } from "@/hooks/useSocket";
import {
  adminTriggerSportsSyncAction,
  adminUpdateContestStatusAction,
  adminSimulateNextOverAction,
} from "@/app/actions/admin";
import { useUIStore } from "@/stores/useUIStore";
import { Radio, RefreshCw, PauseCircle, PlayCircle, ExternalLink, AlertTriangle, Zap, Loader2 } from "lucide-react";

export default function AdminLiveMonitorClient({
  liveMatches,
  activeContests,
  topLeaderboards,
  sportsStatus,
  apiLogs,
}) {
  const router = useRouter();
  const addToast = useUIStore((s) => s.addToast);
  const [syncing, setSyncing] = useState(false);
  const [simulatingId, setSimulatingId] = useState(null);

  const { connected } = useSocket({
    adminLive: true,
    onEvent: () => router.refresh(),
  });

  async function simulateOver(matchId) {
    setSimulatingId(matchId);
    try {
      const res = await adminSimulateNextOverAction({ matchId });
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) router.refresh();
    } finally {
      setSimulatingId(null);
    }
  }

  async function triggerSync() {
    setSyncing(true);
    try {
      const res = await adminTriggerSportsSyncAction();
      addToast(res.message || (res.ok ? "Synced!" : "Not configured"), res.ok ? "success" : "info");
      router.refresh();
    } finally {
      setSyncing(false);
    }
  }

  async function toggleContestPause(contest) {
    const next = contest.status === "PAUSED" ? "OPEN" : "PAUSED";
    const res = await adminUpdateContestStatusAction({
      contestId: contest._id,
      status: next,
      reason: `Live monitor quick ${next.toLowerCase()} action`,
    });
    addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
    if (res.ok) router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-[#071B2D] flex items-center gap-2">
            <Radio className={`h-5 w-5 ${connected ? "text-rose-500 animate-pulse" : "text-slate-400"}`} />
            Admin Live Monitoring &amp; Leaderboards
          </h1>
          <p className="text-xs text-slate-500">
            Real-time match telemetry, active contest pause controls, leaderboard snapshots, and Sports API sync diagnostics.
          </p>
        </div>

        <button onClick={triggerSync} disabled={syncing} className="cm-btn-primary text-xs">
          <RefreshCw className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`} />
          Sync Sports Data API
        </button>
      </div>

      {/* Sports API Status Card */}
      <div className="cm-card p-4 flex flex-wrap items-center justify-between gap-3 bg-[#071B2D] text-white">
        <div className="space-y-0.5">
          <p className="text-[11px] font-bold uppercase text-[#00D97E]">
            Sports Data Provider Adapter (lib/sports/)
          </p>
          <p className="text-sm font-black">{sportsStatus.providerLabel}</p>
          <p className="text-[11px] text-slate-300">
            {sportsStatus.configured
              ? `Connected to ${sportsStatus.baseUrl}`
              : "Unconfigured — set SPORTS_API_BASE_URL & SPORTS_API_KEY in .env.local. Sample matches remain clearly labelled."}
          </p>
        </div>
        <span className={sportsStatus.configured ? "cm-badge-upcoming" : "cm-badge-demo"}>
          {sportsStatus.configured ? "API ACTIVE" : "SAMPLE MODE"}
        </span>
      </div>

      {/* Live Matches Grid */}
      <div className="grid md:grid-cols-2 gap-4">
        {liveMatches.length === 0 ? (
          <div className="cm-card p-6 text-xs text-slate-500 md:col-span-2">
            No matches currently in LIVE status.
          </div>
        ) : (
          liveMatches.map((m) => (
            <div key={m._id} className="cm-card p-4 space-y-2.5 border-rose-200">
              <div className="flex items-center justify-between">
                <span className="cm-badge-live">LIVE • {m.format}</span>
                {m.isDemoData && <span className="cm-badge-demo">Sample Match</span>}
              </div>
              <h3 className="text-base font-black text-[#071B2D]">
                {m.team1Short} ({m.liveScore?.team1Score || "—"}) vs {m.team2Short} ({m.liveScore?.team2Score || "—"})
              </h3>
              <p className="text-xs text-emerald-700 font-semibold">{m.liveScore?.summary}</p>
              {m.liveScore?.lastOverBalls?.length > 0 && (
                <div className="flex items-center gap-1.5 pt-0.5">
                  <span className="text-[10px] font-bold text-slate-500">Last Over:</span>
                  {m.liveScore.lastOverBalls.map((b, idx) => (
                    <span
                      key={idx}
                      className={`h-5 w-5 rounded-full text-[10px] font-black flex items-center justify-center ${
                        b === "W"
                          ? "bg-rose-500 text-white"
                          : b === "6"
                          ? "bg-[#FFB020] text-[#071B2D]"
                          : b === "4"
                          ? "bg-[#00B86B] text-white"
                          : "bg-slate-200 text-[#071B2D]"
                      }`}
                    >
                      {b}
                    </span>
                  ))}
                </div>
              )}
              <div className="flex flex-wrap gap-2 pt-1">
                {m.isDemoData && !m.isFinalized && (
                  <button
                    type="button"
                    disabled={simulatingId === m._id}
                    onClick={() => simulateOver(m._id)}
                    className="cm-btn-primary py-1.5 px-3 text-xs"
                  >
                    {simulatingId === m._id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Zap className="h-3.5 w-3.5 text-[#FFB020]" />
                    )}
                    Simulate Next Over (Live)
                  </button>
                )}
                <Link href="/admin/scoring" className="cm-btn-secondary py-1.5 px-3 text-xs">
                  Record Event
                </Link>
                <Link href={`/match/${m._id}`} className="cm-btn-outline py-1.5 px-3 text-xs">
                  View Match <ExternalLink className="h-3 w-3" />
                </Link>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Active Contests Emergency Controls */}
      <div className="cm-card overflow-x-auto">
        <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 text-sm font-black text-[#071B2D]">
          Active &amp; Live Contests (Pause / Entry Lock Controls)
        </div>
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50/70 text-[10px] font-extrabold uppercase text-slate-500 border-b border-slate-200">
            <tr>
              <th className="px-4 py-2.5">Contest</th>
              <th className="px-3 py-2.5">Category</th>
              <th className="px-3 py-2.5 text-center">Participants</th>
              <th className="px-3 py-2.5">Status</th>
              <th className="px-4 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {activeContests.map((c) => (
              <tr key={c._id}>
                <td className="px-4 py-2.5 font-extrabold text-[#071B2D]">{c.name}</td>
                <td className="px-3 py-2.5">{c.category}</td>
                <td className="px-3 py-2.5 text-center font-bold">
                  {c.joinedCount} / {c.maxParticipants}
                </td>
                <td className="px-3 py-2.5 font-bold">{c.status}</td>
                <td className="px-4 py-2.5 text-right space-x-2">
                  <Link
                    href={`/leaderboard/${c._id}`}
                    className="text-[#00B86B] font-bold hover:underline"
                  >
                    Leaderboard
                  </Link>
                  {(c.status === "OPEN" || c.status === "PAUSED") && (
                    <button
                      onClick={() => toggleContestPause(c)}
                      className="inline-flex items-center gap-1 rounded-lg bg-amber-50 text-amber-800 px-2 py-1 text-[10px] font-bold"
                    >
                      {c.status === "PAUSED" ? (
                        <>
                          <PlayCircle className="h-3 w-3" /> Resume
                        </>
                      ) : (
                        <>
                          <PauseCircle className="h-3 w-3" /> Pause Entries
                        </>
                      )}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Top Leaderboard Standings + Sports API Sync Logs */}
      <div className="grid lg:grid-cols-2 gap-5">
        <div className="cm-card overflow-hidden">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 text-sm font-black text-[#071B2D]">
            Top Live Leaderboard Entries
          </div>
          <div className="divide-y divide-slate-100">
            {topLeaderboards.map((r) => (
              <div key={r._id} className="px-4 py-2.5 flex items-center justify-between text-xs">
                <div>
                  <span className="font-black text-[#071B2D]">#{r.rank} @{r.username}</span>{" "}
                  <span className="text-slate-500">({r.teamName})</span>
                </div>
                <span className="font-black text-[#009656]">{r.totalPoints} pts</span>
              </div>
            ))}
          </div>
        </div>

        <div className="cm-card overflow-hidden">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 text-sm font-black text-[#071B2D] flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-500" /> Sports API Sync &amp; Error Logs
          </div>
          <div className="divide-y divide-slate-100">
            {apiLogs.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                No sync logs yet. Click &ldquo;Sync Sports Data API&rdquo; above to test.
              </div>
            ) : (
              apiLogs.map((log) => (
                <div key={log._id} className="px-4 py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="font-bold text-[#071B2D]">{log.endpoint}</span>{" "}
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold">
                      {log.status}
                    </span>
                    {log.errorMessage && (
                      <p className="text-[10px] text-rose-600 mt-0.5">{log.errorMessage}</p>
                    )}
                  </div>
                  <span className="text-[10px] text-slate-400">
                    {new Date(log.createdAt).toLocaleTimeString("en-IN")}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
