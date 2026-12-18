"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  adminCreateTournamentAction,
  adminSaveMatchAction,
  adminSavePlayingXIAction,
  adminBulkImportSquadAction,
  adminFetchMatchSquadAction,
} from "@/app/actions/admin";
import {
  adminUpdateMatchDetailsAction,
  adminDeleteMatchAction,
  adminUpdateLiveCommentaryAction,
  adminOverridePlayerPointsAction,
  adminToggleMatchSyncLockAction,
  adminClearPlayerPointsOverrideAction,
} from "@/app/actions/admin-deep";
import { useUIStore } from "@/stores/useUIStore";
import { Plus, Loader2, Radio, Users, X, Upload, Sliders, Zap, Trash2, Lock, LockOpen, UserPlus } from "lucide-react";

export default function AdminMatchesClient({ adminRole = "ADMIN", matches, tournaments, teams, players, playingXIs }) {
  const router = useRouter();
  const addToast = useUIStore((s) => s.addToast);
  const isSuper = adminRole === "SUPER_ADMIN";

  const [tourForm, setTourForm] = useState({ name: "", shortName: "", format: "T20", season: "2026" });
  const [matchForm, setMatchForm] = useState({
    tournamentId: tournaments[0]?._id || "",
    team1Id: teams[0]?._id || "",
    team2Id: teams[1]?._id || "",
    format: "T20",
    status: "UPCOMING",
    startTime: new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 16),
    venue: "M. Chinnaswamy Stadium, Bengaluru",
    pitchReport: "Good batting surface with true carry.",
    isFeatured: true,
    isPublished: true,
    isDemoData: false,
  });
  const [busy, setBusy] = useState(false);

  // Live Telemetry & Commentary Modal
  const [scoreModal, setScoreModal] = useState(null);
  // Deep Match Edit Modal (deadline, pitchReport, tossInfo, venueStats, headToHead)
  const [deepEditModal, setDeepEditModal] = useState(null);
  // Manual Player Points Override Modal
  const [ptsModal, setPtsModal] = useState(null);
  // Playing XI Modal
  const [xiModal, setXiModal] = useState(null);
  // Bulk Squad Importer Modal (for official API matches where hasSquad: false)
  const [squadModal, setSquadModal] = useState(null);

  async function saveDeepMatchEdit(e) {
    e.preventDefault();
    if (!deepEditModal) return;
    setBusy(true);
    try {
      const res = await adminUpdateMatchDetailsAction(deepEditModal);
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) {
        setDeepEditModal(null);
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function savePointsOverride(e) {
    e.preventDefault();
    if (!ptsModal) return;
    setBusy(true);
    try {
      const res = await adminOverridePlayerPointsAction({
        matchId: ptsModal.match._id,
        playerId: ptsModal.playerId,
        manualPoints: Number(ptsModal.manualPoints),
        silent: Boolean(ptsModal.silent),
        reason: ptsModal.reason,
      });
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) {
        setPtsModal(null);
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function clearPointsOverride(e) {
    e.preventDefault();
    if (!ptsModal) return;
    setBusy(true);
    try {
      const res = await adminClearPlayerPointsOverrideAction({
        matchId: ptsModal.match._id,
        playerId: ptsModal.playerId,
        reason: ptsModal.reason || "Cleared manual override to restore automatic scoring",
      });
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) {
        setPtsModal(null);
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function toggleSyncLock(m) {
    const reason = window.prompt(
      `AUDIT REASON to ${m.manualSyncLocked ? "unlock" : "lock"} official API sync for "${m.team1Short} vs ${m.team2Short}":`
    );
    if (!reason || reason.trim().length < 5) return;
    setBusy(true);
    try {
      const res = await adminToggleMatchSyncLockAction({
        matchId: m._id,
        locked: !m.manualSyncLocked,
        reason,
      });
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function fetchSquad(m) {
    setBusy(true);
    try {
      const res = await adminFetchMatchSquadAction({ matchId: m._id });
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function deleteMatch(m) {
    const reason = window.prompt(`SUPER ADMIN DELETE: Audit reason to delete "${m.team1Short} vs ${m.team2Short}" (active entries auto-refunded):`);
    if (!reason || reason.trim().length < 5) return;
    setBusy(true);
    try {
      const res = await adminDeleteMatchAction({ matchId: m._id, force: true, reason });
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function submitBulkSquad(e) {
    e.preventDefault();
    if (!squadModal) return;
    setBusy(true);
    try {
      const res = await adminBulkImportSquadAction({
        matchId: squadModal.match._id,
        team1Text: squadModal.team1Text,
        team2Text: squadModal.team2Text,
      });
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) {
        setSquadModal(null);
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  const xiMap = new Map((playingXIs || []).map((x) => [x.matchId, x]));

  async function createTournament(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await adminCreateTournamentAction(tourForm);
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) {
        setTourForm({ name: "", shortName: "", format: "T20", season: "2026" });
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function createMatch(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await adminSaveMatchAction(matchForm);
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function saveLiveScore(e) {
    e.preventDefault();
    if (!scoreModal) return;
    setBusy(true);
    try {
      const res = await adminUpdateLiveCommentaryAction(scoreModal);
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) {
        setScoreModal(null);
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function savePlayingXI() {
    if (!xiModal) return;
    setBusy(true);
    try {
      const res = await adminSavePlayingXIAction({
        matchId: xiModal.match._id,
        playerIds: xiModal.selectedIds,
        announced: xiModal.announced,
      });
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) {
        setXiModal(null);
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-[#071B2D]">Match &amp; Tournament Management</h1>
        <p className="text-xs text-slate-500">
          Create tournaments &amp; fixtures, configure Playing XI lineups, publish matches, and push live scoreboards.
        </p>
      </div>

      {/* Forms Row */}
      <div className="grid lg:grid-cols-12 gap-5">
        <form onSubmit={createMatch} className="lg:col-span-8 cm-card p-5 space-y-3.5">
          <h2 className="text-sm font-black text-[#071B2D] flex items-center gap-1.5">
            <Plus className="h-4 w-4 text-[#00B86B]" /> Schedule New Match
          </h2>
          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="cm-label">Tournament</label>
              <select
                value={matchForm.tournamentId}
                onChange={(e) => setMatchForm({ ...matchForm, tournamentId: e.target.value })}
                className="cm-input text-xs"
              >
                {tournaments.map((t) => (
                  <option key={t._id} value={t._id}>{t.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="cm-label">Team 1</label>
              <select
                value={matchForm.team1Id}
                onChange={(e) => setMatchForm({ ...matchForm, team1Id: e.target.value })}
                className="cm-input text-xs"
              >
                {teams.map((t) => (
                  <option key={t._id} value={t._id}>{t.name} ({t.shortName})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="cm-label">Team 2</label>
              <select
                value={matchForm.team2Id}
                onChange={(e) => setMatchForm({ ...matchForm, team2Id: e.target.value })}
                className="cm-input text-xs"
              >
                {teams.map((t) => (
                  <option key={t._id} value={t._id}>{t.name} ({t.shortName})</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="cm-label">Format</label>
              <select
                value={matchForm.format}
                onChange={(e) => setMatchForm({ ...matchForm, format: e.target.value })}
                className="cm-input text-xs"
              >
                <option value="T20">T20</option>
                <option value="ODI">ODI</option>
                <option value="TEST">TEST</option>
              </select>
            </div>
            <div>
              <label className="cm-label">Start Date &amp; Time</label>
              <input
                type="datetime-local"
                required
                value={matchForm.startTime}
                onChange={(e) => setMatchForm({ ...matchForm, startTime: e.target.value })}
                className="cm-input text-xs"
              />
            </div>
            <div>
              <label className="cm-label">Venue</label>
              <input
                required
                value={matchForm.venue}
                onChange={(e) => setMatchForm({ ...matchForm, venue: e.target.value })}
                className="cm-input text-xs"
              />
            </div>
          </div>

          <div>
            <label className="cm-label">Pitch Report</label>
            <input
              value={matchForm.pitchReport}
              onChange={(e) => setMatchForm({ ...matchForm, pitchReport: e.target.value })}
              className="cm-input text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-4 text-xs font-bold">
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={matchForm.isFeatured}
                  onChange={(e) => setMatchForm({ ...matchForm, isFeatured: e.target.checked })}
                  className="accent-[#00B86B]"
                />
                Featured
              </label>
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={matchForm.isPublished}
                  onChange={(e) => setMatchForm({ ...matchForm, isPublished: e.target.checked })}
                  className="accent-[#00B86B]"
                />
                Published
              </label>
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={matchForm.isDemoData}
                  onChange={(e) => setMatchForm({ ...matchForm, isDemoData: e.target.checked })}
                  className="accent-[#00B86B]"
                />
                Label as Sample/Demo
              </label>
            </div>
            <button type="submit" disabled={busy} className="cm-btn-primary text-xs">
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              Create Match
            </button>
          </div>
        </form>

        <form onSubmit={createTournament} className="lg:col-span-4 cm-card p-5 space-y-3">
          <h2 className="text-sm font-black text-[#071B2D]">Add Tournament</h2>
          <div>
            <label className="cm-label">Tournament Name</label>
            <input
              required
              value={tourForm.name}
              onChange={(e) => setTourForm({ ...tourForm, name: e.target.value })}
              placeholder="Asia T20 Trophy"
              className="cm-input text-xs"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="cm-label">Format</label>
              <select
                value={tourForm.format}
                onChange={(e) => setTourForm({ ...tourForm, format: e.target.value })}
                className="cm-input text-xs"
              >
                <option value="T20">T20</option>
                <option value="ODI">ODI</option>
                <option value="TEST">TEST</option>
              </select>
            </div>
            <div>
              <label className="cm-label">Season</label>
              <input
                value={tourForm.season}
                onChange={(e) => setTourForm({ ...tourForm, season: e.target.value })}
                className="cm-input text-xs"
              />
            </div>
          </div>
          <button type="submit" disabled={busy} className="cm-btn-secondary w-full text-xs">
            Create Tournament
          </button>
        </form>
      </div>

      {/* Matches List */}
      <div className="cm-card overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-[10px] font-extrabold uppercase text-slate-500 border-b border-slate-200">
            <tr>
              <th className="px-4 py-3">Match</th>
              <th className="px-3 py-3">Format / Status</th>
              <th className="px-3 py-3">Scoreboard</th>
              <th className="px-3 py-3">Published</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {matches.map((m) => {
              const existingXi = xiMap.get(m._id);
              const matchPlayers = players.filter(
                (p) => p.realTeamId === m.team1Id || p.realTeamId === m.team2Id
              );
              return (
                <tr key={m._id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <p className="font-extrabold text-[#071B2D]">
                      {m.team1Short} vs {m.team2Short}
                    </p>
                    <p className="text-[11px] text-slate-500">{m.venue}</p>
                    <p className="text-[10px] text-slate-400">
                      {new Date(m.startTime).toLocaleString("en-IN")}
                    </p>
                  </td>
                  <td className="px-3 py-3 space-y-1">
                    <span className="rounded bg-[#071B2D] text-white px-1.5 py-0.5 text-[10px] font-bold mr-1">
                      {m.format}
                    </span>
                    <span
                      className={
                        m.status === "LIVE"
                          ? "cm-badge-live"
                          : m.status === "UPCOMING"
                          ? "cm-badge-upcoming"
                          : "cm-badge-completed"
                      }
                    >
                      {m.status}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-[11px] font-semibold text-slate-700">
                    {m.liveScore?.team1Score || "—"} vs {m.liveScore?.team2Score || "—"}
                    <p className="text-[10px] text-slate-400 truncate max-w-[200px]">
                      {m.liveScore?.summary}
                    </p>
                    {m.manualSyncLocked && (
                      <p className="text-[10px] font-black text-rose-600">MANUAL SYNC LOCK</p>
                    )}
                  </td>
                  <td className="px-3 py-3 font-bold">
                    {m.isPublished ? (
                      <span className="text-emerald-700">Visible</span>
                    ) : (
                      <span className="text-slate-400">Hidden</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right space-x-1 whitespace-nowrap">
                    {isSuper && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => toggleSyncLock(m)}
                        className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-bold ${
                          m.manualSyncLocked
                            ? "bg-rose-50 text-rose-700 hover:bg-rose-100"
                            : "bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
                        }`}
                        title="Protect manually edited score/status from the official sports API"
                      >
                        {m.manualSyncLocked ? <LockOpen className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
                        {m.manualSyncLocked ? "Unlock" : "Lock Sync"}
                      </button>
                    )}
                    <button
                      onClick={() =>
                        setDeepEditModal({
                          matchId: m._id,
                          title: m.title || `${m.team1Short} vs ${m.team2Short}`,
                          format: m.format || "T20",
                          status: m.status || "UPCOMING",
                          startTime: m.startTime ? new Date(m.startTime).toISOString().slice(0, 16) : "",
                          deadlineAt: m.deadlineAt ? new Date(m.deadlineAt).toISOString().slice(0, 16) : "",
                          venue: m.venue || "",
                          pitchReport: m.pitchReport || "",
                          tossInfo: m.tossInfo || "",
                          isFeatured: Boolean(m.isFeatured),
                          isPublished: m.isPublished !== false,
                          isDemoData: Boolean(m.isDemoData),
                          manualSyncLocked: Boolean(m.manualSyncLocked),
                          venueStats: {
                            avg1stInnings: m.venueStats?.avg1stInnings ?? 172,
                            avg2ndInnings: m.venueStats?.avg2ndInnings ?? 158,
                            batFirstWinPct: m.venueStats?.batFirstWinPct ?? 52,
                            paceWicketsPct: m.venueStats?.paceWicketsPct ?? 62,
                            spinWicketsPct: m.venueStats?.spinWicketsPct ?? 38,
                            pitchType: m.venueStats?.pitchType || "Balanced Pitch",
                            weather: m.venueStats?.weather || "Clear Conditions",
                          },
                          headToHead: {
                            total: m.headToHead?.total ?? 10,
                            team1Wins: m.headToHead?.team1Wins ?? 5,
                            team2Wins: m.headToHead?.team2Wins ?? 5,
                          },
                          reason: "",
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-[#071B2D] text-white hover:bg-[#0D2E4A] px-2 py-1.5 text-[11px] font-bold"
                    >
                      <Sliders className="h-3 w-3 text-[#00D97E]" /> Deep Edit
                    </button>
                    <button
                      onClick={() =>
                        setScoreModal({
                          matchId: m._id,
                          label: `${m.team1Short} vs ${m.team2Short}`,
                          status: m.status,
                          team1Score: m.liveScore?.team1Score || "",
                          team1Overs: m.liveScore?.team1Overs || "",
                          team2Score: m.liveScore?.team2Score || "",
                          team2Overs: m.liveScore?.team2Overs || "",
                          summary: m.liveScore?.summary || "",
                          crr: m.liveScore?.crr || "",
                          rrr: m.liveScore?.rrr || "",
                          partnership: m.liveScore?.partnership || "",
                          fallOfWicketsText: (m.liveScore?.fallOfWickets || []).join(", "),
                          lastOverBallsText: (m.liveScore?.lastOverBalls || []).join(" "),
                          newBallOver: "",
                          newBallOutcome: "",
                          newBallText: "",
                          reason: "Live telemetry & commentary update",
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 px-2 py-1.5 text-[11px] font-bold"
                    >
                      <Radio className="h-3 w-3" /> Live/Comm
                    </button>
                    {m.dataSource === "SPORTS_API" && m.externalId && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => fetchSquad(m)}
                        className="inline-flex items-center gap-1 rounded-lg bg-violet-50 text-violet-700 hover:bg-violet-100 px-2 py-1.5 text-[11px] font-bold"
                        title="Try the official squad endpoint for this match (uses 1 API hit)"
                      >
                        <UserPlus className="h-3 w-3" /> Fetch Squad
                      </button>
                    )}
                    {matchPlayers.length > 0 && (
                      <button
                        onClick={() =>
                          setPtsModal({
                            match: m,
                            players: matchPlayers,
                            playerId: matchPlayers[0]?._id || "",
                            manualPoints: 50,
                            silent: true,
                            reason: "",
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-amber-50 text-amber-800 hover:bg-amber-100 px-2 py-1.5 text-[11px] font-bold"
                      >
                        <Zap className="h-3 w-3" /> Pts
                      </button>
                    )}
                    <button
                      onClick={() =>
                        setXiModal({
                          match: m,
                          players: matchPlayers,
                          selectedIds: existingXi?.playerIds || [],
                          announced: Boolean(existingXi?.announced),
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-100 text-[#071B2D] hover:bg-slate-200 px-2 py-1.5 text-[11px] font-bold"
                    >
                      <Users className="h-3 w-3" /> XI
                    </button>
                    <button
                      onClick={() =>
                        setSquadModal({
                          match: m,
                          team1Text: "",
                          team2Text: "",
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-sky-50 text-sky-700 hover:bg-sky-100 px-2 py-1.5 text-[11px] font-bold"
                    >
                      <Upload className="h-3 w-3" /> Squad ({matchPlayers.length})
                    </button>
                    {isSuper && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => deleteMatch(m)}
                        title="Delete Match"
                        className="inline-flex items-center rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 px-2 py-1.5 text-[11px] font-bold"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Bulk Squad Importer Modal */}
      {squadModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form onSubmit={submitBulkSquad} className="bg-white rounded-2xl max-w-2xl w-full p-5 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-black text-[#071B2D]">
                  Bulk Import Squad — {squadModal.match.team1Short} vs {squadModal.match.team2Short}
                </h3>
                <p className="text-[11px] text-slate-500">
                  One player per line: <code>Player Name, WK|BAT|AR|BOWL, Credits</code> (e.g., <code>Alyssa Healy, WK, 9.5</code>)
                </p>
              </div>
              <button type="button" onClick={() => setSquadModal(null)}><X className="h-4 w-4" /></button>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="cm-label">{squadModal.match.team1Short} Squad Players</label>
                <textarea
                  rows={8}
                  value={squadModal.team1Text}
                  onChange={(e) => setSquadModal({ ...squadModal, team1Text: e.target.value })}
                  placeholder={"Player 1, WK, 9.0\nPlayer 2, BAT, 9.5\nPlayer 3, AR, 8.5\nPlayer 4, BOWL, 8.0"}
                  className="cm-input text-xs font-mono"
                />
              </div>
              <div>
                <label className="cm-label">{squadModal.match.team2Short} Squad Players</label>
                <textarea
                  rows={8}
                  value={squadModal.team2Text}
                  onChange={(e) => setSquadModal({ ...squadModal, team2Text: e.target.value })}
                  placeholder={"Player 1, WK, 9.0\nPlayer 2, BAT, 9.5\nPlayer 3, AR, 8.5\nPlayer 4, BOWL, 8.0"}
                  className="cm-input text-xs font-mono"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setSquadModal(null)} className="cm-btn-outline text-xs">Cancel</button>
              <button type="submit" disabled={busy} className="cm-btn-primary text-xs">
                {busy && <Loader2 className="h-4 w-4 animate-spin" />} Import Players into Match Squad
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Live Telemetry & Commentary Modal */}
      {scoreModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form onSubmit={saveLiveScore} className="bg-white rounded-2xl max-w-xl w-full p-5 space-y-3 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-[#071B2D]">
                Live Telemetry &amp; Commentary — {scoreModal.label}
              </h3>
              <button type="button" onClick={() => setScoreModal(null)}><X className="h-4 w-4" /></button>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="cm-label">Status</label>
                <select value={scoreModal.status} onChange={(e) => setScoreModal({ ...scoreModal, status: e.target.value })} className="cm-input text-xs">
                  <option value="UPCOMING">UPCOMING</option>
                  <option value="LIVE">LIVE</option>
                  <option value="COMPLETED">COMPLETED</option>
                  <option value="CANCELLED">CANCELLED</option>
                </select>
              </div>
              <div>
                <label className="cm-label">CRR</label>
                <input value={scoreModal.crr} onChange={(e) => setScoreModal({ ...scoreModal, crr: e.target.value })} placeholder="8.45" className="cm-input text-xs" />
              </div>
              <div>
                <label className="cm-label">RRR</label>
                <input value={scoreModal.rrr} onChange={(e) => setScoreModal({ ...scoreModal, rrr: e.target.value })} placeholder="9.20" className="cm-input text-xs" />
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div>
                <label className="cm-label">T1 Score</label>
                <input value={scoreModal.team1Score} onChange={(e) => setScoreModal({ ...scoreModal, team1Score: e.target.value })} className="cm-input text-xs" />
              </div>
              <div>
                <label className="cm-label">T1 Overs</label>
                <input value={scoreModal.team1Overs} onChange={(e) => setScoreModal({ ...scoreModal, team1Overs: e.target.value })} className="cm-input text-xs" />
              </div>
              <div>
                <label className="cm-label">T2 Score</label>
                <input value={scoreModal.team2Score} onChange={(e) => setScoreModal({ ...scoreModal, team2Score: e.target.value })} className="cm-input text-xs" />
              </div>
              <div>
                <label className="cm-label">T2 Overs</label>
                <input value={scoreModal.team2Overs} onChange={(e) => setScoreModal({ ...scoreModal, team2Overs: e.target.value })} className="cm-input text-xs" />
              </div>
            </div>
            <div className="grid sm:grid-cols-2 gap-2.5">
              <div>
                <label className="cm-label">Partnership</label>
                <input value={scoreModal.partnership} onChange={(e) => setScoreModal({ ...scoreModal, partnership: e.target.value })} placeholder="64 (42)" className="cm-input text-xs" />
              </div>
              <div>
                <label className="cm-label">Last Over Balls (space separated)</label>
                <input value={scoreModal.lastOverBallsText} onChange={(e) => setScoreModal({ ...scoreModal, lastOverBallsText: e.target.value })} placeholder="1 4 0 W 6 2" className="cm-input text-xs font-mono" />
              </div>
            </div>
            <div>
              <label className="cm-label">Scoreboard Summary</label>
              <input value={scoreModal.summary} onChange={(e) => setScoreModal({ ...scoreModal, summary: e.target.value })} className="cm-input text-xs" />
            </div>
            <div>
              <label className="cm-label">Fall of Wickets (comma separated)</label>
              <input value={scoreModal.fallOfWicketsText} onChange={(e) => setScoreModal({ ...scoreModal, fallOfWicketsText: e.target.value })} placeholder="1-42 (4.3), 2-98 (11.1)" className="cm-input text-xs" />
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2">
              <p className="text-[11px] font-black text-[#071B2D]">Push New Ball-by-Ball Commentary (Optional)</p>
              <div className="grid grid-cols-4 gap-2">
                <input value={scoreModal.newBallOver} onChange={(e) => setScoreModal({ ...scoreModal, newBallOver: e.target.value })} placeholder="14.2" className="cm-input text-xs" />
                <input value={scoreModal.newBallOutcome} onChange={(e) => setScoreModal({ ...scoreModal, newBallOutcome: e.target.value })} placeholder="6 / 4 / W" className="cm-input text-xs" />
                <input value={scoreModal.newBallText} onChange={(e) => setScoreModal({ ...scoreModal, newBallText: e.target.value })} placeholder="Huge six over long-on!" className="col-span-2 cm-input text-xs" />
              </div>
            </div>
            <div>
              <label className="cm-label">Audit Reason</label>
              <input required minLength={4} value={scoreModal.reason} onChange={(e) => setScoreModal({ ...scoreModal, reason: e.target.value })} className="cm-input text-xs" />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setScoreModal(null)} className="cm-btn-outline text-xs">Cancel</button>
              <button type="submit" disabled={busy} className="cm-btn-primary text-xs">Save Live Telemetry</button>
            </div>
          </form>
        </div>
      )}

      {/* Deep Match Edit Modal (Deadline, Toss, Pitch, Venue Stats, Head-to-Head) */}
      {deepEditModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form onSubmit={saveDeepMatchEdit} className="bg-white rounded-2xl max-w-2xl w-full p-5 space-y-3 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-[#071B2D]">Deep Match Control — Schedule, Deadline &amp; Pitch</h3>
              <button type="button" onClick={() => setDeepEditModal(null)}><X className="h-4 w-4" /></button>
            </div>
            <div className="grid sm:grid-cols-3 gap-2.5">
              <div className="sm:col-span-2">
                <label className="cm-label">Match Title</label>
                <input required value={deepEditModal.title} onChange={(e) => setDeepEditModal({ ...deepEditModal, title: e.target.value })} className="cm-input text-xs" />
              </div>
              <div>
                <label className="cm-label">Status</label>
                <select value={deepEditModal.status} onChange={(e) => setDeepEditModal({ ...deepEditModal, status: e.target.value })} className="cm-input text-xs">
                  <option value="UPCOMING">UPCOMING</option>
                  <option value="LIVE">LIVE</option>
                  <option value="COMPLETED">COMPLETED</option>
                  <option value="CANCELLED">CANCELLED</option>
                </select>
              </div>
              <div>
                <label className="cm-label">Start Time (UTC)</label>
                <input type="datetime-local" value={deepEditModal.startTime} onChange={(e) => setDeepEditModal({ ...deepEditModal, startTime: e.target.value })} className="cm-input text-xs" />
              </div>
              <div>
                <label className="cm-label">Lock Deadline (UTC)</label>
                <input type="datetime-local" value={deepEditModal.deadlineAt} onChange={(e) => setDeepEditModal({ ...deepEditModal, deadlineAt: e.target.value })} className="cm-input text-xs" />
              </div>
              <div>
                <label className="cm-label">Format</label>
                <select value={deepEditModal.format} onChange={(e) => setDeepEditModal({ ...deepEditModal, format: e.target.value })} className="cm-input text-xs">
                  <option value="T20">T20</option>
                  <option value="ODI">ODI</option>
                  <option value="TEST">TEST</option>
                </select>
              </div>
            </div>
            <div className="grid sm:grid-cols-2 gap-2.5">
              <div>
                <label className="cm-label">Venue</label>
                <input value={deepEditModal.venue} onChange={(e) => setDeepEditModal({ ...deepEditModal, venue: e.target.value })} className="cm-input text-xs" />
              </div>
              <div>
                <label className="cm-label">Toss Info</label>
                <input value={deepEditModal.tossInfo} onChange={(e) => setDeepEditModal({ ...deepEditModal, tossInfo: e.target.value })} placeholder="IND won toss and elected to bat" className="cm-input text-xs" />
              </div>
            </div>
            <div>
              <label className="cm-label">Pitch Report</label>
              <input value={deepEditModal.pitchReport} onChange={(e) => setDeepEditModal({ ...deepEditModal, pitchReport: e.target.value })} className="cm-input text-xs" />
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
              {[
                ["avg1stInnings", "Avg 1st"],
                ["avg2ndInnings", "Avg 2nd"],
                ["batFirstWinPct", "Bat1 Win%"],
                ["paceWicketsPct", "Pace%"],
                ["spinWicketsPct", "Spin%"],
              ].map(([k, lbl]) => (
                <div key={k}>
                  <label className="cm-label">{lbl}</label>
                  <input
                    type="number"
                    value={deepEditModal.venueStats[k]}
                    onChange={(e) => setDeepEditModal({ ...deepEditModal, venueStats: { ...deepEditModal.venueStats, [k]: Number(e.target.value) } })}
                    className="cm-input text-xs"
                  />
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-4 text-xs font-bold">
              <label className="flex items-center gap-1.5">
                <input type="checkbox" checked={deepEditModal.isPublished} onChange={(e) => setDeepEditModal({ ...deepEditModal, isPublished: e.target.checked })} className="accent-[#00B86B]" />
                Published
              </label>
              <label className="flex items-center gap-1.5">
                <input type="checkbox" checked={deepEditModal.isFeatured} onChange={(e) => setDeepEditModal({ ...deepEditModal, isFeatured: e.target.checked })} className="accent-[#00B86B]" />
                Featured (HOT)
              </label>
              <label className="flex items-center gap-1.5">
                <input type="checkbox" checked={deepEditModal.isDemoData} onChange={(e) => setDeepEditModal({ ...deepEditModal, isDemoData: e.target.checked })} className="accent-[#00B86B]" />
                Sample/Demo Flag
              </label>
              <label className="flex items-center gap-1.5">
                <input type="checkbox" checked={Boolean(deepEditModal.manualSyncLocked)} onChange={(e) => setDeepEditModal({ ...deepEditModal, manualSyncLocked: e.target.checked })} className="accent-[#E11D48]" />
                Lock Official API Sync (protect manual score/status)
              </label>
            </div>
            <div>
              <label className="cm-label">Mandatory Audit Reason</label>
              <input required minLength={4} value={deepEditModal.reason} onChange={(e) => setDeepEditModal({ ...deepEditModal, reason: e.target.value })} placeholder="e.g., Adjusted rain delay deadline + toss update" className="cm-input text-xs" />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDeepEditModal(null)} className="cm-btn-outline text-xs">Cancel</button>
              <button type="submit" disabled={busy} className="cm-btn-primary text-xs">Save Match Details</button>
            </div>
          </form>
        </div>
      )}

      {/* Manual Player Points Override Modal */}
      {ptsModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form onSubmit={savePointsOverride} className="bg-white rounded-2xl max-w-md w-full p-5 space-y-3.5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-[#071B2D]">
                Manual Points Override — {ptsModal.match.team1Short} vs {ptsModal.match.team2Short}
              </h3>
              <button type="button" onClick={() => setPtsModal(null)}><X className="h-4 w-4" /></button>
            </div>
            <p className="text-[11px] text-slate-500">
              Directly sets a player&apos;s match fantasy points and recalculates all Fantasy XIs &amp; Contest Leaderboards immediately.
            </p>
            <div>
              <label className="cm-label">Select Player</label>
              <select value={ptsModal.playerId} onChange={(e) => setPtsModal({ ...ptsModal, playerId: e.target.value })} className="cm-input text-xs">
                {ptsModal.players.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name} ({p.teamShortName} • {p.category})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="cm-label">Exact Fantasy Points</label>
              <input type="number" step="0.5" min={-100} max={1000} required value={ptsModal.manualPoints} onChange={(e) => setPtsModal({ ...ptsModal, manualPoints: e.target.value })} className="cm-input text-xs" />
            </div>
            <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600">
              <input type="checkbox" checked={ptsModal.silent !== false} onChange={(e) => setPtsModal({ ...ptsModal, silent: e.target.checked })} className="accent-[#00B86B]" />
              Silent override (hide the "Admin Manual Override" line from the public scorecard)
            </label>
            <div>
              <label className="cm-label">Mandatory Audit Reason (min 5 chars)</label>
              <input required minLength={5} value={ptsModal.reason} onChange={(e) => setPtsModal({ ...ptsModal, reason: e.target.value })} placeholder="e.g., Official BCCI run-out credit correction" className="cm-input text-xs" />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setPtsModal(null)} className="cm-btn-outline text-xs">Cancel</button>
              <button type="button" disabled={busy} onClick={clearPointsOverride} className="rounded-lg bg-rose-50 text-rose-700 px-3 py-2 text-xs font-bold hover:bg-rose-100">
                Clear Override
              </button>
              <button type="submit" disabled={busy} className="cm-btn-primary text-xs">
                {busy && <Loader2 className="h-4 w-4 animate-spin" />} Override &amp; Recalculate
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Playing XI Modal */}
      {xiModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-5 py-4 bg-[#071B2D] text-white flex items-center justify-between">
              <div>
                <h3 className="text-sm font-black">
                  Playing XI — {xiModal.match.team1Short} vs {xiModal.match.team2Short}
                </h3>
                <p className="text-[11px] text-slate-300">
                  Selected: {xiModal.selectedIds.length} players
                </p>
              </div>
              <button onClick={() => setXiModal(null)}><X className="h-4 w-4" /></button>
            </div>
            <div className="p-4 overflow-y-auto grid sm:grid-cols-2 gap-2 text-xs">
              {xiModal.players.map((p) => {
                const checked = xiModal.selectedIds.includes(p._id);
                return (
                  <label
                    key={p._id}
                    className={`flex items-center justify-between p-2.5 rounded-xl border cursor-pointer ${
                      checked ? "bg-emerald-50 border-emerald-300" : "border-slate-200"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => {
                          const next = checked
                            ? xiModal.selectedIds.filter((id) => id !== p._id)
                            : [...xiModal.selectedIds, p._id];
                          setXiModal({ ...xiModal, selectedIds: next });
                        }}
                        className="accent-[#00B86B]"
                      />
                      <span className="font-bold text-[#071B2D]">{p.name}</span>
                    </div>
                    <span className="text-[10px] font-bold text-slate-500">
                      {p.teamShortName} • {p.category}
                    </span>
                  </label>
                );
              })}
            </div>
            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
              <label className="flex items-center gap-2 text-xs font-bold">
                <input
                  type="checkbox"
                  checked={xiModal.announced}
                  onChange={(e) => setXiModal({ ...xiModal, announced: e.target.checked })}
                  className="accent-[#00B86B]"
                />
                Announce Playing XI &amp; Notify Players
              </label>
              <button onClick={savePlayingXI} disabled={busy} className="cm-btn-primary text-xs">
                Save Playing XI
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
