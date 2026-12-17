"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  adminEditContestAction,
  adminDeleteContestAction,
  adminCloneContestToMatchesAction,
  adminRefundSingleEntryAction,
  adminOverrideContestEntryRankAction,
} from "@/app/actions/admin-deep";
import { useUIStore } from "@/stores/useUIStore";
import { ArrowLeft, Plus, Trash2, Copy, RotateCcw, Loader2, Save, Eye, Crown, X } from "lucide-react";

export default function AdminContestDetailClient({ adminRole = "ADMIN", contest, match, upcomingMatches, entries }) {
  const router = useRouter();
  const addToast = useUIStore((s) => s.addToast);
  const isSuper = adminRole === "SUPER_ADMIN";
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({
    name: contest.name || "",
    description: contest.description || "",
    category: contest.category || "MEGA",
    inningsMode: contest.inningsMode || "FULL_MATCH",
    entryCoins: Number(contest.entryCoins || 0),
    prizePoolCoins: Number(contest.prizePoolCoins || 0),
    maxParticipants: Number(contest.maxParticipants || 10),
    winnerCount: Number(contest.winnerCount || 1),
    maxEntriesPerUser: Number(contest.maxEntriesPerUser || 1),
    guaranteed: Boolean(contest.guaranteed),
    isFlexible: Boolean(contest.isFlexible),
    autoClone: Boolean(contest.autoClone),
    reason: "",
  });

  const [tiers, setTiers] = useState(
    Array.isArray(contest.prizeDistribution) && contest.prizeDistribution.length > 0
      ? contest.prizeDistribution
      : [{ rankFrom: 1, rankTo: 1, prizeCoins: Number(contest.prizePoolCoins || 0), label: "Rank #1" }]
  );

  const [cloneMatchIds, setCloneMatchIds] = useState([]);
  const [cloneReason, setCloneReason] = useState("");
  const [inspectEntry, setInspectEntry] = useState(null);
  const [rankModal, setRankModal] = useState(null);

  const totalBreakupPayout = tiers.reduce(
    (sum, t) => sum + Math.max(0, Number(t.rankTo) - Number(t.rankFrom) + 1) * Number(t.prizeCoins || 0),
    0
  );

  async function saveContest(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await adminEditContestAction({
        contestId: contest._id,
        ...form,
        prizeDistribution: tiers,
      });
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) {
        setForm((p) => ({ ...p, reason: "" }));
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleClone(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await adminCloneContestToMatchesAction({
        contestId: contest._id,
        targetMatchIds: cloneMatchIds,
        reason: cloneReason || "Clone contest template to upcoming matches",
      });
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) {
        setCloneMatchIds([]);
        setCloneReason("");
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteContest(refundEntries) {
    const reason = window.prompt("Mandatory audit reason to delete this contest:");
    if (!reason || reason.trim().length < 4) return;
    setBusy(true);
    try {
      const res = await adminDeleteContestAction({ contestId: contest._id, refundEntries, reason });
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) router.push("/admin/contests");
    } finally {
      setBusy(false);
    }
  }

  async function refundEntry(entryId) {
    const reason = window.prompt("Audit reason to cancel & refund this single entry:");
    if (!reason || reason.trim().length < 4) return;
    setBusy(true);
    try {
      const res = await adminRefundSingleEntryAction({ entryId, reason });
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function saveRankOverride(e) {
    e.preventDefault();
    if (!rankModal) return;
    setBusy(true);
    try {
      const res = await adminOverrideContestEntryRankAction({
        entryId: rankModal.entryId,
        manualScoreOverride:
          rankModal.manualScoreOverride === "" ? "" : Number(rankModal.manualScoreOverride),
        pinnedRank: rankModal.pinnedRank === "" ? "" : Number(rankModal.pinnedRank),
        reason: rankModal.reason,
      });
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) {
        setRankModal(null);
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function clearRankOverride(e) {
    e.preventDefault();
    if (!rankModal) return;
    setBusy(true);
    try {
      const res = await adminOverrideContestEntryRankAction({
        entryId: rankModal.entryId,
        clearOverrides: true,
        reason: rankModal.reason || "Cleared manual score/rank overrides to restore natural leaderboard",
      });
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) {
        setRankModal(null);
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/admin/contests" className="cm-btn-outline py-1.5 px-3 text-xs">
            <ArrowLeft className="h-3.5 w-3.5" /> Contests
          </Link>
          <div>
            <h1 className="text-xl font-black text-[#071B2D]">{contest.name}</h1>
            <p className="text-xs text-slate-500">
              {match ? `${match.team1Short} vs ${match.team2Short} (${match.status})` : "Match"} •{" "}
              {contest.joinedCount}/{contest.maxParticipants} Filled • Status: <strong>{contest.status}</strong>
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={() => handleDeleteContest(entries.length > 0)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white px-3.5 py-2 text-xs font-black"
        >
          <Trash2 className="h-3.5 w-3.5" />
          {entries.length > 0 ? "Delete & Auto-Refund All" : "Delete Contest"}
        </button>
      </div>

      {/* Deep Edit Contest & Custom Rank Prize Breakup */}
      <form onSubmit={saveContest} className="cm-card p-5 space-y-4">
        <h2 className="text-sm font-black text-[#071B2D] flex items-center gap-2">
          <Save className="h-4 w-4 text-[#00B86B]" /> Deep Contest &amp; Custom Prize Breakup Editor
        </h2>

        <div className="grid sm:grid-cols-4 gap-3">
          <div className="sm:col-span-2">
            <label className="cm-label">Contest Name</label>
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="cm-input text-xs" />
          </div>
          <div>
            <label className="cm-label">Category</label>
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="cm-input text-xs">
              {["MEGA", "HEAD_TO_HEAD", "SMALL_LEAGUE", "PRACTICE", "BEGINNER", "PRIVATE"].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="cm-label">Innings Mode</label>
            <select value={form.inningsMode} onChange={(e) => setForm({ ...form, inningsMode: e.target.value })} className="cm-input text-xs">
              <option value="FULL_MATCH">FULL_MATCH</option>
              <option value="SECOND_INNINGS">SECOND_INNINGS</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {[
            ["entryCoins", "Entry (₹)"],
            ["prizePoolCoins", "Prize Pool (₹)"],
            ["maxParticipants", "Max Spots"],
            ["winnerCount", "Winners"],
            ["maxEntriesPerUser", "Max / User"],
          ].map(([k, lbl]) => (
            <div key={k}>
              <label className="cm-label">{lbl}</label>
              <input
                type="number"
                min={0}
                value={form[k]}
                onChange={(e) => setForm({ ...form, [k]: Number(e.target.value) })}
                className="cm-input text-xs"
              />
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-5 text-xs font-bold">
          {[
            ["guaranteed", "Guaranteed Prize Pool"],
            ["isFlexible", "Flexible Contest"],
            ["autoClone", "Auto-Clone When Full"],
          ].map(([k, lbl]) => (
            <label key={k} className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form[k]}
                onChange={(e) => setForm({ ...form, [k]: e.target.checked })}
                className="accent-[#00B86B]"
              />
              {lbl}
            </label>
          ))}
        </div>

        {/* Rank-by-Rank Prize Breakup Editor */}
        <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-black text-[#071B2D]">
              Custom Rank-by-Rank Prize Breakup (Calculated Total: ₹{totalBreakupPayout.toLocaleString("en-IN")})
            </p>
            <button
              type="button"
              onClick={() => {
                const lastTo = tiers[tiers.length - 1]?.rankTo || 0;
                setTiers([...tiers, { rankFrom: lastTo + 1, rankTo: lastTo + 1, prizeCoins: 100, label: `Rank #${lastTo + 1}` }]);
              }}
              className="cm-btn-outline py-1 px-2.5 text-[11px]"
            >
              <Plus className="h-3 w-3" /> Add Rank Tier
            </button>
          </div>
          <div className="space-y-2">
            {tiers.map((tier, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <input
                  type="number"
                  min={1}
                  value={tier.rankFrom}
                  onChange={(e) => {
                    const copy = [...tiers];
                    copy[idx] = { ...copy[idx], rankFrom: Number(e.target.value) };
                    setTiers(copy);
                  }}
                  placeholder="From"
                  className="col-span-2 cm-input py-1.5 text-xs"
                />
                <input
                  type="number"
                  min={1}
                  value={tier.rankTo}
                  onChange={(e) => {
                    const copy = [...tiers];
                    copy[idx] = { ...copy[idx], rankTo: Number(e.target.value) };
                    setTiers(copy);
                  }}
                  placeholder="To"
                  className="col-span-2 cm-input py-1.5 text-xs"
                />
                <input
                  type="number"
                  min={0}
                  value={tier.prizeCoins}
                  onChange={(e) => {
                    const copy = [...tiers];
                    copy[idx] = { ...copy[idx], prizeCoins: Number(e.target.value) };
                    setTiers(copy);
                  }}
                  placeholder="Prize ₹"
                  className="col-span-3 cm-input py-1.5 text-xs"
                />
                <input
                  value={tier.label || ""}
                  onChange={(e) => {
                    const copy = [...tiers];
                    copy[idx] = { ...copy[idx], label: e.target.value };
                    setTiers(copy);
                  }}
                  placeholder="Label"
                  className="col-span-4 cm-input py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() => setTiers(tiers.filter((_, i) => i !== idx))}
                  className="col-span-1 p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg justify-self-center"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[220px]">
            <label className="cm-label">Mandatory Audit Reason</label>
            <input
              required
              minLength={4}
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
              placeholder="e.g., Adjusted mega prize breakup tiers"
              className="cm-input text-xs"
            />
          </div>
          <button type="submit" disabled={busy} className="cm-btn-primary text-xs h-10">
            {busy && <Loader2 className="h-4 w-4 animate-spin" />} Save Contest Changes
          </button>
        </div>
      </form>

      {/* Multi-Match Contest Cloner */}
      {upcomingMatches.length > 0 && (
        <form onSubmit={handleClone} className="cm-card p-5 space-y-3">
          <h2 className="text-sm font-black text-[#071B2D] flex items-center gap-2">
            <Copy className="h-4 w-4 text-indigo-600" /> Clone This Contest Template to Other Matches
          </h2>
          <div className="flex flex-wrap gap-2">
            {upcomingMatches.map((m) => {
              const checked = cloneMatchIds.includes(m._id);
              return (
                <button
                  key={m._id}
                  type="button"
                  onClick={() =>
                    setCloneMatchIds(
                      checked ? cloneMatchIds.filter((id) => id !== m._id) : [...cloneMatchIds, m._id]
                    )
                  }
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                    checked ? "bg-[#00B86B] text-white border-[#00B86B]" : "bg-white text-slate-600 border-slate-200"
                  }`}
                >
                  {m.team1Short} vs {m.team2Short} ({m.format})
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              value={cloneReason}
              onChange={(e) => setCloneReason(e.target.value)}
              placeholder="Reason (optional)"
              className="cm-input text-xs flex-1 min-w-[200px]"
            />
            <button
              type="submit"
              disabled={busy || cloneMatchIds.length === 0}
              className="cm-btn-secondary text-xs"
            >
              Clone to {cloneMatchIds.length} Match(es)
            </button>
          </div>
        </form>
      )}

      {/* Joined Entries & Fantasy XI Inspector */}
      <div className="cm-card overflow-x-auto">
        <div className="px-4 py-3 bg-slate-50 border-b text-sm font-black text-[#071B2D]">
          Joined Entries &amp; Fantasy XI Inspector ({entries.length})
        </div>
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-[10px] font-extrabold uppercase text-slate-500 border-b">
            <tr>
              <th className="px-4 py-3">Rank / User</th>
              <th className="px-3 py-3">Team (C / VC)</th>
              <th className="px-3 py-3 text-right">Points</th>
              <th className="px-3 py-3 text-right">Paid / Won</th>
              <th className="px-3 py-3 text-center">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {entries.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                  No users have joined this contest yet.
                </td>
              </tr>
            ) : (
              entries.map((e) => (
                <tr key={e._id}>
                  <td className="px-4 py-2.5">
                    <Link href={`/admin/users/${e.userId}`} className="font-black text-[#071B2D] hover:text-[#00B86B]">
                      #{e.rank || "—"} @{e.username}
                    </Link>
                  </td>
                  <td className="px-3 py-2.5">
                    <p className="font-bold">{e.teamName}</p>
                    <p className="text-[10px] text-slate-500">C: {e.captainName} • VC: {e.viceCaptainName}</p>
                  </td>
                  <td className="px-3 py-2.5 text-right font-black text-[#009656]">{e.totalPoints || 0}</td>
                  <td className="px-3 py-2.5 text-right font-bold">
                    ₹{e.entryCoinsPaid || 0} / <span className="text-[#009656]">₹{e.prizeWonCoins || 0}</span>
                  </td>
                  <td className="px-3 py-2.5 text-center font-bold">{e.status}</td>
                  <td className="px-4 py-2.5 text-right space-x-1.5 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => setInspectEntry(e)}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-[10px] font-bold"
                    >
                      <Eye className="h-3 w-3" /> XI
                    </button>
                    {isSuper && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          setRankModal({
                            entryId: e._id,
                            label: `@${e.username} — ${e.teamName}`,
                            manualScoreOverride: typeof e.manualScoreOverride === "number" ? String(e.manualScoreOverride) : "",
                            pinnedRank: typeof e.pinnedRank === "number" ? String(e.pinnedRank) : "",
                            reason: "",
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-amber-50 text-amber-800 px-2 py-1 text-[10px] font-bold hover:bg-amber-100"
                        title="Pin this entry's rank or override its points"
                      >
                        <Crown className="h-3 w-3" /> Rank
                      </button>
                    )}
                    {e.status !== "CANCELLED" && e.status !== "REFUNDED" && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => refundEntry(e._id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-rose-50 text-rose-600 px-2 py-1 text-[10px] font-bold"
                      >
                        <RotateCcw className="h-3 w-3" /> Refund
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {inspectEntry && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 space-y-3 shadow-2xl">
            <h3 className="text-base font-black text-[#071B2D]">
              @{inspectEntry.username} — {inspectEntry.teamName}
            </h3>
            <p className="text-xs text-slate-600">
              <strong>Captain (2x):</strong> {inspectEntry.captainName} • <strong>VC (1.5x):</strong> {inspectEntry.viceCaptainName}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {(inspectEntry.playerNames || []).map((n, i) => (
                <span key={i} className="rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-xs font-bold text-[#071B2D]">
                  {n}
                </span>
              ))}
            </div>
            <button onClick={() => setInspectEntry(null)} className="cm-btn-primary w-full text-xs">
              Close XI Preview
            </button>
          </div>
        </div>
      )}

      {rankModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form onSubmit={saveRankOverride} className="bg-white rounded-2xl max-w-md w-full p-5 space-y-3.5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-[#071B2D]">Override Entry Rank / Points</h3>
              <button type="button" onClick={() => setRankModal(null)}><X className="h-4 w-4" /></button>
            </div>
            <p className="text-[11px] text-slate-500">{rankModal.label}</p>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="cm-label">Points override (blank = natural)</label>
                <input type="number" step="0.5" min={-500} max={10000} value={rankModal.manualScoreOverride} onChange={(e) => setRankModal({ ...rankModal, manualScoreOverride: e.target.value })} className="cm-input text-xs" placeholder="Natural" />
              </div>
              <div>
                <label className="cm-label">Pinned rank (blank = natural)</label>
                <input type="number" min={1} max={100000} value={rankModal.pinnedRank} onChange={(e) => setRankModal({ ...rankModal, pinnedRank: e.target.value })} className="cm-input text-xs" placeholder="Natural" />
              </div>
            </div>
            <div>
              <label className="cm-label">Mandatory Audit Reason (min 5 chars)</label>
              <input required minLength={5} value={rankModal.reason} onChange={(e) => setRankModal({ ...rankModal, reason: e.target.value })} placeholder="e.g., Official result correction — pinned to rank 1" className="cm-input text-xs" />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRankModal(null)} className="cm-btn-outline text-xs">Cancel</button>
              <button type="button" disabled={busy} onClick={clearRankOverride} className="rounded-lg bg-rose-50 text-rose-700 px-3 py-2 text-xs font-bold hover:bg-rose-100">Clear Overrides</button>
              <button type="submit" disabled={busy} className="cm-btn-primary text-xs">
                {busy && <Loader2 className="h-4 w-4 animate-spin" />} Apply Override
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
