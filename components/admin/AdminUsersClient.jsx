"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { adminUpdateUserStatusAction } from "@/app/actions/admin";
import { adminForceLogoutUserAction } from "@/app/actions/admin-deep";
import { useUIStore } from "@/stores/useUIStore";
import { Search, ShieldAlert, CheckCircle2, Loader2, Sliders, LogOut, Snowflake } from "lucide-react";

export default function AdminUsersClient({ users }) {
  const router = useRouter();
  const addToast = useUIStore((s) => s.addToast);
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [modalUser, setModalUser] = useState(null);
  const [nextStatus, setNextStatus] = useState("SUSPENDED");
  const [reason, setReason] = useState("");

  const filtered = (users || []).filter((u) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    async function quickLogout(u) {
    const r = window.prompt(`Audit reason to force logout @${u.username}:`);
    if (!r || r.trim().length < 4) return;
    setBusyId(u._id);
    try {
      const res = await adminForceLogoutUserAction({ userId: u._id, reason: r });
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
      (u.username || "").toLowerCase().includes(q) ||
      (u.email || "").toLowerCase().includes(q) ||
      (u.displayName || "").toLowerCase().includes(q) ||
      (u.role || "").toLowerCase().includes(q)
    );
  });

  async function applyStatus(e) {
    e.preventDefault();
    if (!modalUser) return;
    setBusyId(modalUser._id);
    try {
      const res = await adminUpdateUserStatusAction({
        userId: modalUser._id,
        status: nextStatus,
        reason,
      });
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) {
        setModalUser(null);
        setReason("");
        router.refresh();
      }
    } finally {
      setBusyId(null);
    }
  }

  async function quickLogout(u) {
    const r = window.prompt(`Audit reason to force logout @${u.username}:`);
    if (!r || r.trim().length < 4) return;
    setBusyId(u._id);
    try {
      const res = await adminForceLogoutUserAction({ userId: u._id, reason: r });
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-[#071B2D]">User Management</h1>
          <p className="text-xs text-slate-500">
            Search users, audit teams &amp; INR wallet balances, and suspend/reactivate accounts.
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search username, email, role..."
            className="cm-input pl-9 py-2 text-xs"
          />
        </div>
      </div>

      <div className="cm-card overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-[10px] font-extrabold uppercase text-slate-500 border-b border-slate-200">
            <tr>
              <th className="px-4 py-3">User</th>
              <th className="px-3 py-3">Role</th>
              <th className="px-3 py-3">Status</th>
              <th className="px-3 py-3 text-right">Wallet (₹)</th>
              <th className="px-3 py-3 text-center">Teams / Entries</th>
              <th className="px-4 py-3 text-right">Moderation</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((u) => (
              <tr key={u._id} className="hover:bg-slate-50">
                <td className="px-4 py-3">
                  <p className="font-extrabold text-[#071B2D]">{u.displayName}</p>
                  <p className="text-[11px] text-slate-500">@{u.username} • {u.email}</p>
                </td>
                <td className="px-3 py-3">
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold">
                    {u.role}
                  </span>
                </td>
                <td className="px-3 py-3 space-y-1">
                  <span className={u.status === "ACTIVE" ? "cm-badge-upcoming" : "cm-badge-live"}>
                    {u.status}
                  </span>
                  {u.withdrawalsFrozen && (
                    <span className="block text-[9px] font-black text-sky-700 inline-flex items-center gap-0.5">
                      <Snowflake className="h-2.5 w-2.5" /> Frozen
                    </span>
                  )}
                </td>
                <td className="px-3 py-3 text-right font-black text-[#009656] tabular-nums">
                  ₹{Number(u.walletCoins || 0).toLocaleString("en-IN")}
                </td>
                <td className="px-3 py-3 text-center font-bold text-slate-600">
                  {u.teamsCount} / {u.entriesCount}
                </td>
                <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                  <Link
                    href={`/admin/users/${u._id}`}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#071B2D] text-white hover:bg-[#0D2E4A] px-2.5 py-1.5 text-[11px] font-bold"
                  >
                    <Sliders className="h-3 w-3 text-[#00D97E]" /> 360° Control
                  </Link>
                  {u.role !== "SUPER_ADMIN" && (
                    <>
                      <button
                        type="button"
                        disabled={busyId === u._id}
                        onClick={() => quickLogout(u)}
                        title="Force Logout All Devices"
                        className="inline-flex items-center gap-1 rounded-lg bg-amber-50 text-amber-800 hover:bg-amber-100 px-2 py-1.5 text-[11px] font-bold"
                      >
                        <LogOut className="h-3 w-3" />
                      </button>
                      <button
                        onClick={() => {
                          setModalUser(u);
                          setNextStatus(u.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE");
                          setReason("");
                        }}
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold ${
                          u.status === "ACTIVE"
                            ? "bg-rose-50 text-rose-600 hover:bg-rose-100"
                            : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                        }`}
                      >
                        {u.status === "ACTIVE" ? (
                          <>
                            <ShieldAlert className="h-3.5 w-3.5" /> Suspend
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5" /> Reactivate
                          </>
                        )}
                      </button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modalUser && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form onSubmit={applyStatus} className="bg-white rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl">
            <h3 className="text-base font-black text-[#071B2D]">
              {nextStatus === "ACTIVE" ? "Reactivate" : "Suspend"} @{modalUser.username}
            </h3>
            <p className="text-xs text-slate-600">
              All account moderation actions require a reason and are permanently logged in the audit trail.
            </p>
            <div>
              <label className="cm-label">Audit Reason</label>
              <input
                required
                minLength={4}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g., Referral abuse verified / appeal approved"
                className="cm-input"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setModalUser(null)} className="cm-btn-outline text-xs">
                Cancel
              </button>
              <button type="submit" disabled={Boolean(busyId)} className="cm-btn-primary text-xs">
                {busyId && <Loader2 className="h-4 w-4 animate-spin" />}
                Confirm {nextStatus}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
