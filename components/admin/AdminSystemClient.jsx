"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  adminForceLogoutAllUsersAction,
  adminPurgeOldCompletedMatchesAction,
} from "@/app/actions/admin-deep";
import {
  adminTriggerSportsSyncAction,
  adminRunAutoLifecycleAction,
} from "@/app/actions/admin";
import { useUIStore } from "@/stores/useUIStore";
import { Cpu, Database, RefreshCw, ShieldAlert, Trash2, Zap, LogOut, Loader2 } from "lucide-react";

export default function AdminSystemClient({ collectionStats, apiLogs, sportsStatus, quota }) {
  const router = useRouter();
  const addToast = useUIStore((s) => s.addToast);
  const [busy, setBusy] = useState(false);
  const [purgeDays, setPurgeDays] = useState(14);

  async function runSync() {
    setBusy(true);
    try {
      const res = await adminTriggerSportsSyncAction();
      addToast(res.message || (res.ok ? "Synced!" : "Sync failed"), res.ok ? "success" : "error");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function runLifecycle() {
    setBusy(true);
    try {
      const res = await adminRunAutoLifecycleAction();
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function forceLogoutAll() {
    const reason = window.prompt("EMERGENCY ACTION: Enter audit reason (min 6 chars) to force logout ALL players:");
    if (!reason || reason.trim().length < 6) return;
    setBusy(true);
    try {
      const res = await adminForceLogoutAllUsersAction({ reason });
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function purgeStale() {
    const reason = window.prompt(`Audit reason to purge empty completed matches older than ${purgeDays} days:`);
    if (!reason || reason.trim().length < 5) return;
    setBusy(true);
    try {
      const res = await adminPurgeOldCompletedMatchesAction({ olderThanDays: purgeDays, reason });
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  const quotaPct = quota ? Math.min(100, Math.round((quota.hitsToday / Math.max(1, quota.hitsLimit)) * 100)) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-[#071B2D] flex items-center gap-2">
            <Cpu className="h-6 w-6 text-[#00B86B]" /> Super Admin System Operations
          </h1>
          <p className="text-xs text-slate-500">
            Sports API quota diagnostics, MongoDB collection health across {collectionStats.length} collections, and emergency kill switches.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button disabled={busy} onClick={runSync} className="cm-btn-primary text-xs">
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
            Force Sports API Sync
          </button>
          <button disabled={busy} onClick={runLifecycle} className="cm-btn-secondary text-xs">
            <Zap className="h-3.5 w-3.5 text-[#FFB020]" /> Run Auto-Settle &amp; Refunds
          </button>
        </div>
      </div>

      {/* Sports API Daily Quota Meter */}
      <div className="cm-card p-5 space-y-3 bg-[#071B2D] text-white">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-black uppercase text-[#00D97E]">CricketData.org Free Quota Monitor</p>
            <p className="text-sm font-black">{sportsStatus.providerLabel || "Sports Provider"}</p>
          </div>
          <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-black">
            {quota ? `${quota.hitsToday} / ${quota.hitsLimit} hits today (${quotaPct}%)` : "No hits logged today"}
          </span>
        </div>
        <div className="h-2.5 rounded-full bg-white/15 overflow-hidden">
          <div
            className={`h-full transition-all ${quotaPct > 85 ? "bg-rose-500" : "bg-[#00D97E]"}`}
            style={{ width: `${quotaPct}%` }}
          />
        </div>
      </div>

      {/* Emergency Super Admin Controls */}
      <div className="grid md:grid-cols-2 gap-4">
        <div className="cm-card p-5 border-rose-200 bg-rose-50/40 space-y-3">
          <h2 className="text-sm font-black text-rose-700 flex items-center gap-2">
            <ShieldAlert className="h-4 w-4" /> Global Session Kill Switch
          </h2>
          <p className="text-xs text-rose-700">
            Immediately logs out ALL non-admin players across all browsers &amp; devices by bumping every player&apos;s sessionVersion.
          </p>
          <button
            disabled={busy}
            onClick={forceLogoutAll}
            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white px-4 py-2 text-xs font-black"
          >
            <LogOut className="h-3.5 w-3.5" /> Force Logout All Players
          </button>
        </div>

        <div className="cm-card p-5 space-y-3">
          <h2 className="text-sm font-black text-[#071B2D] flex items-center gap-2">
            <Trash2 className="h-4 w-4 text-amber-600" /> Purge Stale Empty Completed Matches
          </h2>
          <p className="text-xs text-slate-500">
            Safely removes old COMPLETED matches that have 0 user contest entries to keep the database fast.
          </p>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={1}
              max={365}
              value={purgeDays}
              onChange={(e) => setPurgeDays(Number(e.target.value))}
              className="cm-input text-xs w-24"
            />
            <span className="text-xs text-slate-500">days old</span>
            <button disabled={busy} onClick={purgeStale} className="cm-btn-outline py-2 px-3 text-xs ml-auto">
              Purge Empty Matches
            </button>
          </div>
        </div>
      </div>

      {/* MongoDB Collections Health */}
      <div className="cm-card p-5 space-y-3">
        <h2 className="text-sm font-black text-[#071B2D] flex items-center gap-2">
          <Database className="h-4 w-4 text-[#00B86B]" /> MongoDB Atlas Collections ({collectionStats.length})
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-2.5 text-xs">
          {collectionStats.map((c) => (
            <div key={c.name} className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] truncate text-slate-700">{c.name}</span>
              <span className="font-black text-[#071B2D] tabular-nums">{c.count}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Sports API Logs */}
      <div className="cm-card overflow-x-auto">
        <div className="px-4 py-3 bg-slate-50 border-b text-sm font-black text-[#071B2D]">
          Recent Sports API Call Logs ({apiLogs.length})
        </div>
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-[10px] font-extrabold uppercase text-slate-500 border-b">
            <tr>
              <th className="px-4 py-2.5">Endpoint</th>
              <th className="px-3 py-2.5">Status</th>
              <th className="px-3 py-2.5 text-center">Quota Used</th>
              <th className="px-3 py-2.5">Error / Note</th>
              <th className="px-4 py-2.5 text-right">Time</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {apiLogs.map((l) => (
              <tr key={l._id}>
                <td className="px-4 py-2 font-mono font-bold text-[#071B2D]">{l.endpoint}</td>
                <td className="px-3 py-2">
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold">{l.status || "OK"}</span>
                </td>
                <td className="px-3 py-2 text-center font-bold">
                  {typeof l.hitsToday === "number" ? `${l.hitsToday} / ${l.hitsLimit || 100}` : "—"}
                </td>
                <td className="px-3 py-2 text-rose-600 text-[11px]">{l.errorMessage || l.error || "—"}</td>
                <td className="px-4 py-2 text-right text-slate-500 whitespace-nowrap">
                  {new Date(l.createdAt).toLocaleString("en-IN")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
