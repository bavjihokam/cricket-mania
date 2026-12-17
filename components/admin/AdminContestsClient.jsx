"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  adminSaveContestAction,
  adminUpdateContestStatusAction,
} from "@/app/actions/admin";
import { adminDeleteContestAction } from "@/app/actions/admin-deep";
import { useUIStore } from "@/stores/useUIStore";
import { Plus, Loader2, Sliders, Trash2 } from "lucide-react";

export default function AdminContestsClient({ contests, matches }) {
  const router = useRouter();
  const addToast = useUIStore((s) => s.addToast);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    matchId: matches[0]?._id || "",
    name: "Grand Mega Contest",
    description: "Official Fantasy Cricket Contest",
    category: "MEGA",
    entryCoins: 50,
    prizePoolCoins: 2500,
    maxParticipants: 60,
    winnerCount: 15,
    maxEntriesPerUser: 3,
    guaranteed: true,
  });

  const matchMap = new Map(matches.map((m) => [m._id, m]));

  async function createContest(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await adminSaveContestAction(form);
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function changeStatus(contestId, status) {
    setBusy(true);
    try {
      const res = await adminUpdateContestStatusAction({
        contestId,
        status,
        reason: `Admin contest control: set status to ${status}`,
      });
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function deleteContest(c) {
    const reason = window.prompt(`Audit reason to delete "${c.name}"${c.joinedCount > 0 ? " (entries will be auto-refunded)" : ""}:`);
    if (!reason || reason.trim().length < 4) return;
    setBusy(true);
    try {
      const res = await adminDeleteContestAction({
        contestId: c._id,
        refundEntries: c.joinedCount > 0,
        reason,
      });
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-[#071B2D]">Contest Management</h1>
        <p className="text-xs text-slate-500">
          Create INR fantasy cricket contests, manage capacity &amp; winners, or pause/cancel contests with automatic refunds.
        </p>
      </div>

      <form onSubmit={createContest} className="cm-card p-5 space-y-3.5">
        <h2 className="text-sm font-black text-[#071B2D] flex items-center gap-1.5">
          <Plus className="h-4 w-4 text-[#00B86B]" /> Create New Contest
        </h2>
        <div className="grid sm:grid-cols-4 gap-3">
          <div className="sm:col-span-2">
            <label className="cm-label">Match</label>
            <select
              value={form.matchId}
              onChange={(e) => setForm({ ...form, matchId: e.target.value })}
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
            <label className="cm-label">Contest Name</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="cm-input text-xs"
            />
          </div>
          <div>
            <label className="cm-label">Category</label>
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="cm-input text-xs"
            >
              <option value="MEGA">MEGA</option>
              <option value="HEAD_TO_HEAD">HEAD_TO_HEAD</option>
              <option value="SMALL_LEAGUE">SMALL_LEAGUE</option>
              <option value="PRACTICE">PRACTICE</option>
              <option value="BEGINNER">BEGINNER</option>
              <option value="PRIVATE">PRIVATE</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 items-end">
          <div>
            <label className="cm-label">Entry (₹)</label>
            <input
              type="number"
              min={0}
              value={form.entryCoins}
              onChange={(e) => setForm({ ...form, entryCoins: Number(e.target.value) })}
              className="cm-input text-xs"
            />
          </div>
          <div>
            <label className="cm-label">Prize Pool (₹)</label>
            <input
              type="number"
              min={0}
              value={form.prizePoolCoins}
              onChange={(e) => setForm({ ...form, prizePoolCoins: Number(e.target.value) })}
              className="cm-input text-xs"
            />
          </div>
          <div>
            <label className="cm-label">Max Spots</label>
            <input
              type="number"
              min={2}
              value={form.maxParticipants}
              onChange={(e) => setForm({ ...form, maxParticipants: Number(e.target.value) })}
              className="cm-input text-xs"
            />
          </div>
          <div>
            <label className="cm-label">Winners</label>
            <input
              type="number"
              min={1}
              value={form.winnerCount}
              onChange={(e) => setForm({ ...form, winnerCount: Number(e.target.value) })}
              className="cm-input text-xs"
            />
          </div>
          <button type="submit" disabled={busy} className="cm-btn-primary text-xs h-10">
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            Create Contest
          </button>
        </div>
      </form>

      <div className="cm-card overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-[10px] font-extrabold uppercase text-slate-500 border-b border-slate-200">
            <tr>
              <th className="px-4 py-3">Contest</th>
              <th className="px-3 py-3">Match</th>
              <th className="px-3 py-3 text-right">Entry / Pool</th>
              <th className="px-3 py-3 text-center">Filled</th>
              <th className="px-3 py-3">Status</th>
              <th className="px-4 py-3 text-right">Controls</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {contests.map((c) => {
              const m = matchMap.get(c.matchId);
              async function deleteContest(c) {
    const reason = window.prompt(`Audit reason to delete "${c.name}"${c.joinedCount > 0 ? " (entries will be auto-refunded)" : ""}:`);
    if (!reason || reason.trim().length < 4) return;
    setBusy(true);
    try {
      const res = await adminDeleteContestAction({
        contestId: c._id,
        refundEntries: c.joinedCount > 0,
        reason,
      });
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
                <tr key={c._id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <p className="font-extrabold text-[#071B2D]">{c.name}</p>
                    <p className="text-[10px] text-slate-500">{c.category} {c.inviteCode ? `• Code: ${c.inviteCode}` : ""}</p>
                  </td>
                  <td className="px-3 py-3 font-bold">
                    {m ? `${m.team1Short} vs ${m.team2Short}` : "Match"}
                  </td>
                  <td className="px-3 py-3 text-right font-bold">
                    ₹{c.entryCoins} / <span className="text-[#009656]">₹{c.prizePoolCoins}</span>
                  </td>
                  <td className="px-3 py-3 text-center font-bold">
                    {c.joinedCount} / {c.maxParticipants}
                  </td>
                  <td className="px-3 py-3">
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-extrabold">
                      {c.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right space-x-1 whitespace-nowrap">
                    <Link
                      href={`/admin/contests/${c._id}`}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#071B2D] text-white px-2 py-1 text-[10px] font-bold"
                    >
                      <Sliders className="h-3 w-3 text-[#00D97E]" /> Deep Edit
                    </Link>
                    {c.status !== "OPEN" && c.status !== "COMPLETED" && (
                      <button
                        disabled={busy}
                        onClick={() => changeStatus(c._id, "OPEN")}
                        className="rounded-lg bg-emerald-50 text-emerald-700 px-2 py-1 text-[10px] font-bold"
                      >
                        Open
                      </button>
                    )}
                    {c.status === "OPEN" && (
                      <button
                        disabled={busy}
                        onClick={() => changeStatus(c._id, "PAUSED")}
                        className="rounded-lg bg-amber-50 text-amber-800 px-2 py-1 text-[10px] font-bold"
                      >
                        Pause
                      </button>
                    )}
                    {c.status !== "CANCELLED" && c.status !== "COMPLETED" && (
                      <button
                        disabled={busy}
                        onClick={() => changeStatus(c._id, "CANCELLED")}
                        className="rounded-lg bg-rose-50 text-rose-600 px-2 py-1 text-[10px] font-bold"
                      >
                        Cancel &amp; Refund
                      </button>
                    )}
                    <button
                      disabled={busy}
                      onClick={() => deleteContest(c)}
                      title="Delete Contest"
                      className="inline-flex items-center rounded-lg bg-slate-100 hover:bg-rose-100 text-rose-600 px-1.5 py-1 text-[10px] font-bold"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
