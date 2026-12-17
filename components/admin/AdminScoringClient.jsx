"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  adminPublishScoringVersionAction,
  adminRecordMatchEventAction,
  adminRecalculateMatchAction,
} from "@/app/actions/admin";
import { useUIStore } from "@/stores/useUIStore";
import { Calculator, Loader2, RefreshCw, Plus } from "lucide-react";

export default function AdminScoringClient({
  scoringVersions,
  matches,
  players,
  recentPlayerPoints,
}) {
  const router = useRouter();
  const addToast = useUIStore((s) => s.addToast);
  const [busy, setBusy] = useState(false);

  // Match event recording form
  const firstMatch = matches.find((m) => m.status === "LIVE") || matches[0];
  const [selectedMatchId, setSelectedMatchId] = useState(firstMatch?._id || "");
  const selectedMatch = matches.find((m) => m._id === selectedMatchId);
  const matchPlayers = players.filter(
    (p) => selectedMatch && (p.realTeamId === selectedMatch.team1Id || p.realTeamId === selectedMatch.team2Id)
  );

  const [ev, setEv] = useState({
    playerId: matchPlayers[0]?._id || "",
    eventType: "FULL_PERFORMANCE",
    runs: 45,
    ballsFaced: 28,
    fours: 5,
    sixes: 2,
    isOut: false,
    oversBowled: 0,
    maidens: 0,
    runsConceded: 0,
    wickets: 0,
    lbwBowled: 0,
    dotBalls: 0,
    catches: 1,
    stumpings: 0,
    runOutDirect: 0,
    runOutAssisted: 0,
    inPlayingXI: true,
    isImpactPlayer: false,
    reason: "Verified live scorecard update",
  });

  // Publish new scoring rule version form
  const [verForm, setVerForm] = useState({
    format: "T20",
    version: "1.1.0",
    name: "T20 Updated Rules v1.1",
    perRun: 1,
    boundaryFour: 1,
    boundarySix: 2,
    perWicket: 25,
    maidenOver: 12,
    perCatch: 8,
    reason: "Updated upcoming format scoring rules",
  });

  async function recordEvent(e) {
    e.preventDefault();
    const pid = ev.playerId || matchPlayers[0]?._id;
    if (!selectedMatchId || !pid) {
      addToast("Select a match and player first", "error");
      return;
    }
    setBusy(true);
    try {
      const res = await adminRecordMatchEventAction({
        ...ev,
        matchId: selectedMatchId,
        playerId: pid,
      });
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function triggerRecalc() {
    if (!selectedMatchId) return;
    setBusy(true);
    try {
      const res = await adminRecalculateMatchAction({
        matchId: selectedMatchId,
        reason: "Admin triggered verified score recalculation",
      });
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function publishVersion(e) {
    e.preventDefault();
    const base =
      scoringVersions.find((v) => v.format === verForm.format && v.isActive) ||
      scoringVersions[0];
    const clonedRules = JSON.parse(JSON.stringify(base?.rules || {}));
    if (clonedRules.batting) {
      clonedRules.batting.perRun = Number(verForm.perRun);
      clonedRules.batting.boundaryFour = Number(verForm.boundaryFour);
      clonedRules.batting.boundarySix = Number(verForm.boundarySix);
    }
    if (clonedRules.bowling) {
      clonedRules.bowling.perWicket = Number(verForm.perWicket);
      clonedRules.bowling.maidenOver = Number(verForm.maidenOver);
    }
    if (clonedRules.fielding) {
      clonedRules.fielding.perCatch = Number(verForm.perCatch);
    }

    setBusy(true);
    try {
      const res = await adminPublishScoringVersionAction({
        format: verForm.format,
        version: verForm.version,
        name: verForm.name,
        rules: clonedRules,
        reason: verForm.reason,
      });
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-[#071B2D]">Scoring Engine &amp; Rules</h1>
          <p className="text-xs text-slate-500">
            Manage versioned T20/ODI/Test scoring configurations and record verified scorecard events.
          </p>
        </div>
        <button onClick={triggerRecalc} disabled={busy} className="cm-btn-secondary text-xs">
          <RefreshCw className={`h-4 w-4 ${busy ? "animate-spin" : ""}`} />
          Recalculate Selected Match
        </button>
      </div>

      {/* Record Verified Player Scorecard Event */}
      <form onSubmit={recordEvent} className="cm-card p-5 space-y-4">
        <h2 className="text-sm font-black text-[#071B2D] flex items-center gap-2">
          <Calculator className="h-4 w-4 text-[#00B86B]" /> Record Verified Player Performance Event
        </h2>

        <div className="grid sm:grid-cols-3 gap-3">
          <div>
            <label className="cm-label">Match</label>
            <select
              value={selectedMatchId}
              onChange={(e) => {
                setSelectedMatchId(e.target.value);
                setEv({ ...ev, playerId: "" });
              }}
              className="cm-input text-xs"
            >
              {matches.map((m) => (
                <option key={m._id} value={m._id}>
                  {m.team1Short} vs {m.team2Short} ({m.status})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="cm-label">Player</label>
            <select
              value={ev.playerId || matchPlayers[0]?._id || ""}
              onChange={(e) => setEv({ ...ev, playerId: e.target.value })}
              className="cm-input text-xs"
            >
              {matchPlayers.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name} ({p.teamShortName} • {p.category})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="cm-label">Audit Reason / Source</label>
            <input
              required
              value={ev.reason}
              onChange={(e) => setEv({ ...ev, reason: e.target.value })}
              className="cm-input text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
          {[
            ["runs", "Runs"],
            ["ballsFaced", "Balls"],
            ["fours", "4s"],
            ["sixes", "6s"],
            ["oversBowled", "Overs"],
            ["runsConceded", "Runs Conc."],
            ["wickets", "Wickets"],
            ["lbwBowled", "LBW/Bwld"],
            ["maidens", "Maidens"],
            ["dotBalls", "Dots"],
            ["catches", "Catches"],
            ["stumpings", "Stumpings"],
          ].map(([k, lbl]) => (
            <div key={k}>
              <label className="cm-label">{lbl}</label>
              <input
                type="number"
                step={k === "oversBowled" ? "0.1" : "1"}
                min={0}
                value={ev[k]}
                onChange={(e) => setEv({ ...ev, [k]: Number(e.target.value) })}
                className="cm-input text-xs py-1.5"
              />
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-4 text-xs font-bold">
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={ev.inPlayingXI}
                onChange={(e) => setEv({ ...ev, inPlayingXI: e.target.checked })}
                className="accent-[#00B86B]"
              />
              In Playing XI
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={ev.isOut}
                onChange={(e) => setEv({ ...ev, isOut: e.target.checked })}
                className="accent-[#00B86B]"
              />
              Dismissed (Out)
            </label>
          </div>
          <button type="submit" disabled={busy} className="cm-btn-primary text-xs">
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            Save Event &amp; Recalculate Live Leaderboards
          </button>
        </div>
      </form>

      {/* Active Versioned Scoring Rules + Publish New Version */}
      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 cm-card overflow-hidden">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 text-sm font-black text-[#071B2D]">
            Published Scoring Versions (Immutable per Finalized Match)
          </div>
          <div className="divide-y divide-slate-100">
            {scoringVersions.map((sv) => (
              <div key={sv._id} className="px-4 py-3 flex items-center justify-between text-xs">
                <div>
                  <p className="font-extrabold text-[#071B2D]">
                    {sv.format} — {sv.name}{" "}
                    <span className="font-mono text-slate-500">v{sv.version}</span>
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Run: +{sv.rules?.batting?.perRun} • Wkt: +{sv.rules?.bowling?.perWicket} • Catch: +{sv.rules?.fielding?.perCatch}
                  </p>
                </div>
                <span className={sv.isActive ? "cm-badge-upcoming" : "cm-badge-completed"}>
                  {sv.isActive ? "Active" : "Archived"}
                </span>
              </div>
            ))}
          </div>
        </div>

        <form onSubmit={publishVersion} className="lg:col-span-5 cm-card p-5 space-y-3">
          <h3 className="text-sm font-black text-[#071B2D] flex items-center gap-1.5">
            <Plus className="h-4 w-4 text-[#00B86B]" /> Publish New Scoring Version
          </h3>
          <p className="text-[11px] text-slate-500">
            Applies only to future matches. Previously finalized matches retain their pinned rule version.
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="cm-label">Format</label>
              <select
                value={verForm.format}
                onChange={(e) => setVerForm({ ...verForm, format: e.target.value })}
                className="cm-input text-xs"
              >
                <option value="T20">T20</option>
                <option value="ODI">ODI</option>
                <option value="TEST">TEST</option>
              </select>
            </div>
            <div>
              <label className="cm-label">New Version</label>
              <input
                required
                value={verForm.version}
                onChange={(e) => setVerForm({ ...verForm, version: e.target.value })}
                className="cm-input text-xs"
              />
            </div>
          </div>
          <div>
            <label className="cm-label">Config Name</label>
            <input
              required
              value={verForm.name}
              onChange={(e) => setVerForm({ ...verForm, name: e.target.value })}
              className="cm-input text-xs"
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="cm-label">Per Run</label>
              <input
                type="number"
                value={verForm.perRun}
                onChange={(e) => setVerForm({ ...verForm, perRun: Number(e.target.value) })}
                className="cm-input text-xs"
              />
            </div>
            <div>
              <label className="cm-label">Per Wicket</label>
              <input
                type="number"
                value={verForm.perWicket}
                onChange={(e) => setVerForm({ ...verForm, perWicket: Number(e.target.value) })}
                className="cm-input text-xs"
              />
            </div>
            <div>
              <label className="cm-label">Per Catch</label>
              <input
                type="number"
                value={verForm.perCatch}
                onChange={(e) => setVerForm({ ...verForm, perCatch: Number(e.target.value) })}
                className="cm-input text-xs"
              />
            </div>
          </div>
          <div>
            <label className="cm-label">Audit Reason</label>
            <input
              required
              value={verForm.reason}
              onChange={(e) => setVerForm({ ...verForm, reason: e.target.value })}
              className="cm-input text-xs"
            />
          </div>
          <button type="submit" disabled={busy} className="cm-btn-secondary w-full text-xs">
            Publish Versioned Rule
          </button>
        </form>
      </div>

      {/* Latest Player Fantasy Points Breakdown */}
      <div className="cm-card overflow-hidden">
        <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 text-sm font-black text-[#071B2D]">
          Recent Calculated Player Points Breakdown
        </div>
        <div className="divide-y divide-slate-100">
          {recentPlayerPoints.map((pp) => (
            <div key={pp._id} className="px-4 py-3 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-extrabold text-[#071B2D]">
                  {pp.playerName} <span className="text-slate-400">({pp.playerCategory})</span>
                </span>
                <span className="font-black text-[#009656]">{pp.totalPoints} pts</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(pp.breakdown || []).map((b, i) => (
                  <span
                    key={i}
                    className="rounded-md bg-slate-50 border border-slate-200 px-2 py-0.5 text-[10px] text-slate-600"
                  >
                    {b.label}: <strong>{b.points > 0 ? `+${b.points}` : b.points}</strong>
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
