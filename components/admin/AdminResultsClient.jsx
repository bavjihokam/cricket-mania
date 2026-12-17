"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  adminFinalizeMatchAction,
  adminRecalculateMatchAction,
  adminRunAutoLifecycleAction,
} from "@/app/actions/admin";
import { adminUnfinalizeMatchAction } from "@/app/actions/admin-deep";
import { useUIStore } from "@/stores/useUIStore";
import { Award, CheckCircle2, RefreshCw, Loader2, Zap, RotateCcw } from "lucide-react";

export default function AdminResultsClient({ matches, adminRole = "ADMIN" }) {
  const router = useRouter();
  const addToast = useUIStore((s) => s.addToast);
  const isSuper = adminRole === "SUPER_ADMIN";
  const [busyId, setBusyId] = useState(null);
  const [modalMatch, setModalMatch] = useState(null);
  const [unfinalizeModal, setUnfinalizeModal] = useState(null);
  const [reversePrizes, setReversePrizes] = useState(true);
  const [resultSummary, setResultSummary] = useState("");
  const [reason, setReason] = useState("");
  const [runningAuto, setRunningAuto] = useState(false);

  async function runAutoLifecycle() {
    setRunningAuto(true);
    try {
      const res = await adminRunAutoLifecycleAction();
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) router.refresh();
    } finally {
      setRunningAuto(false);
    }
  }

  async function recalc(matchId) {
    setBusyId(matchId);
    try {
      const res = await adminRecalculateMatchAction({
        matchId,
        reason: "Pre-finalization official scorecard recalculation",
      });
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function finalize(e) {
    e.preventDefault();
    if (!modalMatch) return;
    setBusyId(modalMatch._id);
    try {
      const res = await adminFinalizeMatchAction({
        matchId: modalMatch._id,
        resultSummary,
        reason,
      });
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) {
        setModalMatch(null);
        router.refresh();
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleUnfinalize(e) {
    e.preventDefault();
    if (!unfinalizeModal) return;
    setBusyId(unfinalizeModal._id);
    try {
      const res = await adminUnfinalizeMatchAction({
        matchId: unfinalizeModal._id,
        reversePrizes,
        reason,
      });
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) {
        setUnfinalizeModal(null);
        setReason("");
        router.refresh();
      }
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-[#071B2D]">Result Verification &amp; Finalization</h1>
          <p className="text-xs text-slate-500">
            Validate official scorecards, recalculate fantasy points, and finalize matches to settle INR winnings idempotently.
          </p>
        </div>
        <button
          type="button"
          disabled={runningAuto}
          onClick={runAutoLifecycle}
          className="cm-btn-secondary text-xs"
        >
          {runningAuto ? <Loader2 className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4 text-[#FFB020]" />}
          Run Auto-Settlement &amp; Unfilled Refunds
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {matches.map((m) => (
          <div key={m._id} className="cm-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-base font-black text-[#071B2D]">
                  {m.team1Short} vs {m.team2Short}
                </span>
                <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold">{m.format}</span>
                <span className={m.isFinalized ? "cm-badge-upcoming" : "cm-badge-live"}>
                  {m.isFinalized ? "FINALIZED" : m.status}
                </span>
              </div>
              <p className="text-xs text-slate-600">
                {m.liveScore?.team1Score || "—"} vs {m.liveScore?.team2Score || "—"} • {m.liveScore?.summary || m.venue}
              </p>
              <p className="text-[11px] text-slate-400">
                Scored Players: {m.scoredPlayersCount} • Contests: {m.contestsCount} • Entries: {m.entriesCount}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {!m.isFinalized ? (
                <>
                  <button
                    disabled={busyId === m._id}
                    onClick={() => recalc(m._id)}
                    className="cm-btn-outline text-xs py-2"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${busyId === m._id ? "animate-spin" : ""}`} />
                    Recalculate
                  </button>
                  <button
                    disabled={busyId === m._id}
                    onClick={() => {
                      setModalMatch(m);
                      setResultSummary(m.liveScore?.summary || `${m.team1Short} won the match`);
                      setReason("Verified official scorecard and rankings");
                    }}
                    className="cm-btn-primary text-xs py-2"
                  >
                    <Award className="h-3.5 w-3.5" />
                    Finalize &amp; Publish Prizes
                  </button>
                </>
              ) : (
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-700">
                    <CheckCircle2 className="h-4 w-4" /> Settled by @{m.finalizedBy || "admin"}
                  </span>
                  {isSuper && (
                    <button
                      type="button"
                      disabled={busyId === m._id}
                      onClick={() => {
                        setUnfinalizeModal(m);
                        setReversePrizes(true);
                        setReason("");
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 px-2.5 py-1.5 text-[11px] font-bold"
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> Unfinalize / Re-open
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {modalMatch && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form onSubmit={finalize} className="bg-white rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl">
            <h3 className="text-base font-black text-[#071B2D]">
              Finalize {modalMatch.team1Short} vs {modalMatch.team2Short}
            </h3>
            <p className="text-xs text-slate-600">
              This locks the match scorecard, settles all active contests, credits INR prize winnings
              idempotently, and logs an immutable audit entry.
            </p>
            <div>
              <label className="cm-label">Official Result Summary</label>
              <input
                required
                value={resultSummary}
                onChange={(e) => setResultSummary(e.target.value)}
                className="cm-input text-xs"
              />
            </div>
            <div>
              <label className="cm-label">Mandatory Audit Verification Reason</label>
              <input
                required
                minLength={5}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="cm-input text-xs"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setModalMatch(null)} className="cm-btn-outline text-xs">
                Cancel
              </button>
              <button type="submit" disabled={Boolean(busyId)} className="cm-btn-primary text-xs">
                {busyId && <Loader2 className="h-4 w-4 animate-spin" />}
                Confirm &amp; Distribute Prizes (₹)
              </button>
            </div>
          </form>
        </div>
      )}

      {unfinalizeModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form onSubmit={handleUnfinalize} className="bg-white rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl">
            <h3 className="text-base font-black text-rose-700">
              Unfinalize &amp; Re-open {unfinalizeModal.team1Short} vs {unfinalizeModal.team2Short}
            </h3>
            <p className="text-xs text-slate-600">
              Super Admin override: re-opens match to LIVE status so you can fix player points or scorecards and re-settle contests.
            </p>
            <label className="flex items-center gap-2 text-xs font-bold">
              <input
                type="checkbox"
                checked={reversePrizes}
                onChange={(e) => setReversePrizes(e.target.checked)}
                className="accent-rose-600"
              />
              Reverse previously credited Winnings (₹) from winners&apos; wallets
            </label>
            <div>
              <label className="cm-label">Mandatory Audit Reason (min 6 chars)</label>
              <input
                required
                minLength={6}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g., Official scorecard run-out correction needed"
                className="cm-input text-xs"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setUnfinalizeModal(null)} className="cm-btn-outline text-xs">
                Cancel
              </button>
              <button
                type="submit"
                disabled={Boolean(busyId)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white px-4 py-2 text-xs font-black"
              >
                {busyId && <Loader2 className="h-4 w-4 animate-spin" />}
                Confirm Unfinalize
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
