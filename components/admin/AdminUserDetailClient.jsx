"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  adminEditUserProfileAction,
  adminForceResetPasswordAction,
  adminForceLogoutUserAction,
  adminToggleWithdrawalFreezeAction,
  adminPrecisionWalletAction,
  adminDeleteUserAction,
  adminRefundSingleEntryAction,
  adminEditUserFantasyTeamAction,
} from "@/app/actions/admin-deep";
import { useUIStore } from "@/stores/useUIStore";
import {
  ArrowLeft,
  ShieldAlert,
  Lock,
  LogOut,
  Coins,
  KeyRound,
  Trash2,
  Loader2,
  Snowflake,
  RotateCcw,
  Save,
  Pencil,
  X,
} from "lucide-react";

export default function AdminUserDetailClient({
  adminRole,
  user,
  profile,
  wallet,
  transactions,
  teams,
  entries,
  deposits,
  withdrawals,
  kyc,
  referrals,
  tickets,
}) {
  const router = useRouter();
  const addToast = useUIStore((s) => s.addToast);
  const isSuper = adminRole === "SUPER_ADMIN";

  const [tab, setTab] = useState("controls");
  const [busy, setBusy] = useState(false);

  const [editForm, setEditForm] = useState({
    displayName: user.displayName || "",
    username: user.username || "",
    email: user.email || "",
    mobile: user.mobile || "",
    status: user.status || "ACTIVE",
    withdrawalsFrozen: Boolean(user.withdrawalsFrozen),
    reason: "",
  });

  const [walletForm, setWalletForm] = useState({
    bucket: "depositBalance",
    amount: 100,
    reason: "",
  });

  const [pwForm, setPwForm] = useState({ newPassword: "", reason: "" });
  const [deleteForm, setDeleteForm] = useState({ confirmUsername: "", reason: "" });
  const [teamModal, setTeamModal] = useState(null);

  async function saveProfile(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await adminEditUserProfileAction({ userId: user._id, ...editForm });
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) {
        setEditForm((p) => ({ ...p, reason: "" }));
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function applyWallet(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await adminPrecisionWalletAction({ userId: user._id, ...walletForm });
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) {
        setWalletForm((p) => ({ ...p, reason: "" }));
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function resetPassword(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await adminForceResetPasswordAction({ userId: user._id, ...pwForm });
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) {
        setPwForm({ newPassword: "", reason: "" });
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function forceLogout() {
    const reason = window.prompt("Audit reason to force logout all devices:");
    if (!reason || reason.trim().length < 4) return;
    setBusy(true);
    try {
      const res = await adminForceLogoutUserAction({ userId: user._id, reason });
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function toggleFreeze() {
    const next = !user.withdrawalsFrozen;
    const reason = window.prompt(`Audit reason to ${next ? "FREEZE" : "UNFREEZE"} withdrawals:`);
    if (!reason || reason.trim().length < 4) return;
    setBusy(true);
    try {
      const res = await adminToggleWithdrawalFreezeAction({ userId: user._id, frozen: next, reason });
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function refundEntry(entryId) {
    const reason = window.prompt("Audit reason to cancel & refund this contest entry:");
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

  async function saveTeamEdit(e) {
    e.preventDefault();
    if (!teamModal) return;
    setBusy(true);
    try {
      const res = await adminEditUserFantasyTeamAction({
        fantasyTeamId: teamModal._id,
        teamName: teamModal.teamName,
        playerIds: teamModal.playerIds || [],
        captainId: teamModal.captainId,
        viceCaptainId: teamModal.viceCaptainId,
        manualScoreOverride:
          teamModal.manualScoreOverride === "" ? "" : Number(teamModal.manualScoreOverride),
        clearScoreOverride: Boolean(teamModal.clearScoreOverride),
        reason: teamModal.reason,
      });
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) {
        setTeamModal(null);
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function deleteUser(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await adminDeleteUserAction({ userId: user._id, ...deleteForm });
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) router.push("/admin/users");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/admin/users" className="cm-btn-outline py-1.5 px-3 text-xs">
            <ArrowLeft className="h-3.5 w-3.5" /> Users
          </Link>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-black text-[#071B2D]">{user.displayName}</h1>
              <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-black">{user.role}</span>
              <span className={user.status === "ACTIVE" ? "cm-badge-upcoming" : "cm-badge-live"}>
                {user.status}
              </span>
              {user.withdrawalsFrozen && (
                <span className="rounded-full bg-sky-100 text-sky-800 px-2 py-0.5 text-[10px] font-black inline-flex items-center gap-1">
                  <Snowflake className="h-3 w-3" /> Withdrawals Frozen
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500">
              @{user.username} • {user.email} • Session v{user.sessionVersion || 1} • Ref: {user.referralCode || "—"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={busy} onClick={toggleFreeze} className="cm-btn-outline py-1.5 px-3 text-xs">
            <Snowflake className="h-3.5 w-3.5 text-sky-600" />
            {user.withdrawalsFrozen ? "Unfreeze Withdrawals" : "Freeze Withdrawals"}
          </button>
          <button type="button" disabled={busy} onClick={forceLogout} className="cm-btn-secondary py-1.5 px-3 text-xs">
            <LogOut className="h-3.5 w-3.5 text-amber-400" /> Force Logout
          </button>
        </div>
      </div>

      {/* 5-Bucket Live Wallet Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          ["Deposit (Unutilized)", `₹${Number(wallet.depositBalance || 0).toLocaleString("en-IN")}`, "text-[#071B2D]"],
          ["Winnings (Withdrawable)", `₹${Number(wallet.winningsBalance || 0).toLocaleString("en-IN")}`, "text-[#009656]"],
          ["Cash Bonus", `₹${Number(wallet.promotionalCoins || 0).toLocaleString("en-IN")}`, "text-amber-600"],
          ["Locked (Withdrawals)", `₹${Number(wallet.lockedBalance || 0).toLocaleString("en-IN")}`, "text-rose-600"],
          ["DreamCoins (Loyalty)", `${Number(wallet.dreamCoins || 0).toLocaleString("en-IN")} DC`, "text-indigo-600"],
        ].map(([lbl, val, cls]) => (
          <div key={lbl} className="cm-card p-3.5">
            <p className="text-[10px] font-bold uppercase text-slate-400">{lbl}</p>
            <p className={`text-lg font-black mt-0.5 tabular-nums ${cls}`}>{val}</p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="cm-card p-1.5 flex overflow-x-auto gap-1 no-scrollbar">
        {[
          ["controls", "Deep Controls & Wallet"],
          ["transactions", `Transactions (${transactions.length})`],
          ["teams", `Fantasy XIs (${teams.length})`],
          ["entries", `Contest Entries (${entries.length})`],
          ["payments", `Deposits/Withdrawals (${deposits.length + withdrawals.length})`],
          ["kyc", `KYC & Support (${tickets.length})`],
        ].map(([k, lbl]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`shrink-0 px-3.5 py-2 rounded-xl text-xs font-bold transition ${
              tab === k ? "bg-[#071B2D] text-white shadow-sm" : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      {tab === "controls" && (
        <div className="grid lg:grid-cols-2 gap-5">
          {/* Edit Profile & Restrictions */}
          <form onSubmit={saveProfile} className="cm-card p-5 space-y-3">
            <h2 className="text-sm font-black text-[#071B2D] flex items-center gap-2">
              <Save className="h-4 w-4 text-[#00B86B]" /> Edit Profile &amp; Account Restrictions
            </h2>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="cm-label">Display Name</label>
                <input
                  required
                  value={editForm.displayName}
                  onChange={(e) => setEditForm({ ...editForm, displayName: e.target.value })}
                  className="cm-input text-xs"
                />
              </div>
              <div>
                <label className="cm-label">Username</label>
                <input
                  required
                  value={editForm.username}
                  onChange={(e) => setEditForm({ ...editForm, username: e.target.value })}
                  className="cm-input text-xs"
                />
              </div>
              <div>
                <label className="cm-label">Email</label>
                <input
                  required
                  type="email"
                  value={editForm.email}
                  onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                  className="cm-input text-xs"
                />
              </div>
              <div>
                <label className="cm-label">Mobile</label>
                <input
                  value={editForm.mobile}
                  onChange={(e) => setEditForm({ ...editForm, mobile: e.target.value })}
                  className="cm-input text-xs"
                />
              </div>
              <div>
                <label className="cm-label">Account Status</label>
                <select
                  value={editForm.status}
                  disabled={user.role === "SUPER_ADMIN"}
                  onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                  className="cm-input text-xs"
                >
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="SUSPENDED">SUSPENDED</option>
                  <option value="BANNED">BANNED</option>
                </select>
              </div>
              <label className="flex items-center gap-2 text-xs font-bold pt-5">
                <input
                  type="checkbox"
                  checked={editForm.withdrawalsFrozen}
                  onChange={(e) => setEditForm({ ...editForm, withdrawalsFrozen: e.target.checked })}
                  className="accent-[#00B86B]"
                />
                Freeze Withdrawals Only
              </label>
            </div>
            <div>
              <label className="cm-label">Mandatory Audit Reason</label>
              <input
                required
                minLength={4}
                value={editForm.reason}
                onChange={(e) => setEditForm({ ...editForm, reason: e.target.value })}
                placeholder="e.g., User requested email correction after KYC verification"
                className="cm-input text-xs"
              />
            </div>
            <button type="submit" disabled={busy} className="cm-btn-primary text-xs">
              {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Save Profile &amp; Controls
            </button>
          </form>

          {/* 5-Bucket Precision Wallet Adjustment */}
          <form onSubmit={applyWallet} className="cm-card p-5 space-y-3">
            <h2 className="text-sm font-black text-[#071B2D] flex items-center gap-2">
              <Coins className="h-4 w-4 text-[#FFB020]" /> 5-Bucket Precision Wallet Control
            </h2>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="cm-label">Target Bucket</label>
                <select
                  value={walletForm.bucket}
                  onChange={(e) => setWalletForm({ ...walletForm, bucket: e.target.value })}
                  className="cm-input text-xs"
                >
                  <option value="depositBalance">Unutilized Deposit (₹)</option>
                  <option value="winningsBalance">Withdrawable Winnings (₹)</option>
                  <option value="promotionalCoins">Cash Bonus (₹)</option>
                  <option value="dreamCoins">DreamCoins Loyalty (DC)</option>
                  {isSuper && <option value="unlockLocked">Unlock Stuck Locked → Winnings (₹)</option>}
                </select>
              </div>
              <div>
                <label className="cm-label">Amount (+Credit / -Debit)</label>
                <input
                  type="number"
                  required
                  value={walletForm.amount}
                  onChange={(e) => setWalletForm({ ...walletForm, amount: Number(e.target.value) })}
                  className="cm-input text-xs"
                />
              </div>
            </div>
            <div>
              <label className="cm-label">Mandatory Audit Reason</label>
              <input
                required
                minLength={5}
                value={walletForm.reason}
                onChange={(e) => setWalletForm({ ...walletForm, reason: e.target.value })}
                placeholder="e.g., Manual UTR credit / prize adjustment"
                className="cm-input text-xs"
              />
            </div>
            <button type="submit" disabled={busy} className="cm-btn-primary text-xs">
              {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Apply Precision Adjustment
            </button>
          </form>

          {/* Force Reset Password */}
          <form onSubmit={resetPassword} className="cm-card p-5 space-y-3">
            <h2 className="text-sm font-black text-[#071B2D] flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-indigo-600" /> Force Reset Password
            </h2>
            <p className="text-[11px] text-slate-500">
              Sets a new bcrypt password immediately and revokes all active login cookies.
            </p>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="cm-label">New Password (min 6 chars)</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={pwForm.newPassword}
                  onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
                  className="cm-input text-xs"
                />
              </div>
              <div>
                <label className="cm-label">Audit Reason</label>
                <input
                  required
                  minLength={4}
                  value={pwForm.reason}
                  onChange={(e) => setPwForm({ ...pwForm, reason: e.target.value })}
                  placeholder="Account recovery verified"
                  className="cm-input text-xs"
                />
              </div>
            </div>
            <button type="submit" disabled={busy} className="cm-btn-secondary text-xs">
              <Lock className="h-3.5 w-3.5" /> Reset Password &amp; Revoke Sessions
            </button>
          </form>

          {/* Super Admin Danger Zone: Delete User */}
          {isSuper && user.role !== "SUPER_ADMIN" && (
            <form onSubmit={deleteUser} className="cm-card p-5 space-y-3 border-rose-200 bg-rose-50/40">
              <h2 className="text-sm font-black text-rose-700 flex items-center gap-2">
                <ShieldAlert className="h-4 w-4" /> Danger Zone: Permanently Delete User
              </h2>
              <p className="text-[11px] text-rose-700">
                Deletes user account, profile, wallet, and active sessions. Historical financial ledger remains archived for audit compliance.
              </p>
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="cm-label">Type username: {user.username}</label>
                  <input
                    required
                    value={deleteForm.confirmUsername}
                    onChange={(e) => setDeleteForm({ ...deleteForm, confirmUsername: e.target.value })}
                    placeholder={user.username}
                    className="cm-input text-xs"
                  />
                </div>
                <div>
                  <label className="cm-label">Audit Reason (min 5 chars)</label>
                  <input
                    required
                    minLength={5}
                    value={deleteForm.reason}
                    onChange={(e) => setDeleteForm({ ...deleteForm, reason: e.target.value })}
                    placeholder="Fraudulent duplicate account"
                    className="cm-input text-xs"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white px-4 py-2 text-xs font-black transition"
              >
                <Trash2 className="h-3.5 w-3.5" /> Permanently Delete @{user.username}
              </button>
            </form>
          )}
        </div>
      )}

      {tab === "transactions" && (
        <div className="cm-card overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-[10px] font-extrabold uppercase text-slate-500 border-b">
              <tr>
                <th className="px-4 py-3">Tx ID</th>
                <th className="px-3 py-3">Type / Bucket</th>
                <th className="px-3 py-3">Description</th>
                <th className="px-3 py-3 text-right">Amount</th>
                <th className="px-4 py-3 text-right">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {transactions.map((tx) => (
                <tr key={tx._id}>
                  <td className="px-4 py-2.5 font-mono text-[11px]">{tx.txId}</td>
                  <td className="px-3 py-2.5">
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold">{tx.type}</span>
                    <span className="ml-1 text-[10px] text-slate-400">{tx.coinBucket}</span>
                  </td>
                  <td className="px-3 py-2.5">{tx.description}</td>
                  <td className={`px-3 py-2.5 text-right font-black ${tx.direction === "CREDIT" ? "text-[#009656]" : "text-rose-600"}`}>
                    {tx.direction === "CREDIT" ? "+" : "-"}₹{Number(tx.amount || 0).toLocaleString("en-IN")}
                  </td>
                  <td className="px-4 py-2.5 text-right text-slate-500 whitespace-nowrap">
                    {new Date(tx.createdAt).toLocaleString("en-IN")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "teams" && (
        <div className="grid md:grid-cols-2 gap-4">
          {teams.length === 0 ? (
            <div className="cm-card p-6 text-xs text-slate-500">No Fantasy Teams created by this user.</div>
          ) : (
            teams.map((t) => (
              <div key={t._id} className="cm-card p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-black text-[#071B2D]">{t.teamName} • {t.matchLabel}</p>
                  <span className="flex items-center gap-2">
                    <span className="font-black text-[#009656]">{t.totalPoints || 0} pts</span>
                    {isSuper && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          setTeamModal({
                            _id: t._id,
                            teamName: t.teamName || "",
                            playerIds: t.playerIds || [],
                            playerNames: t.playerNames || [],
                            captainId: t.captainId || "",
                            viceCaptainId: t.viceCaptainId || "",
                            manualScoreOverride:
                              typeof t.manualScoreOverride === "number" ? String(t.manualScoreOverride) : "",
                            clearScoreOverride: false,
                            reason: "",
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 px-2 py-1 text-[10px] font-bold"
                        title="Edit team name, C/VC and score override"
                      >
                        <Pencil className="h-3 w-3" /> Edit XI
                      </button>
                    )}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600">
                  <strong>C (2x):</strong> {t.captainName} • <strong>VC (1.5x):</strong> {t.viceCaptainName} •{" "}
                  <strong>Credits:</strong> {t.creditsUsed || t.totalCredits || 0}
                </p>
                <div className="flex flex-wrap gap-1 pt-1">
                  {(t.playerNames || []).map((n, i) => (
                    <span key={i} className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-[#071B2D]">
                      {n}
                    </span>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === "entries" && (
        <div className="cm-card overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-[10px] font-extrabold uppercase text-slate-500 border-b">
              <tr>
                <th className="px-4 py-3">Contest / Match</th>
                <th className="px-3 py-3 text-center">Status</th>
                <th className="px-3 py-3 text-right">Entry Paid</th>
                <th className="px-3 py-3 text-right">Points / Rank</th>
                <th className="px-3 py-3 text-right">Won</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {entries.map((e) => (
                <tr key={e._id}>
                  <td className="px-4 py-2.5">
                    <p className="font-extrabold text-[#071B2D]">{e.contestName}</p>
                    <p className="text-[10px] text-slate-500">{e.matchLabel}</p>
                  </td>
                  <td className="px-3 py-2.5 text-center font-bold">{e.status}</td>
                  <td className="px-3 py-2.5 text-right font-bold">₹{e.entryCoinsPaid || 0}</td>
                  <td className="px-3 py-2.5 text-right font-bold">
                    {e.totalPoints || 0} pts • #{e.rank || "—"}
                  </td>
                  <td className="px-3 py-2.5 text-right font-black text-[#009656]">₹{e.prizeWonCoins || 0}</td>
                  <td className="px-4 py-2.5 text-right">
                    {e.status !== "CANCELLED" && e.status !== "REFUNDED" && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => refundEntry(e._id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 px-2.5 py-1 text-[10px] font-bold"
                      >
                        <RotateCcw className="h-3 w-3" /> Cancel &amp; Refund
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "payments" && (
        <div className="grid md:grid-cols-2 gap-4">
          <div className="cm-card p-4 space-y-2">
            <h3 className="text-sm font-black text-[#071B2D]">UPI Deposits ({deposits.length})</h3>
            {deposits.length === 0 ? (
              <p className="text-xs text-slate-500">No deposits.</p>
            ) : (
              deposits.map((d) => (
                <div key={d._id} className="rounded-xl bg-slate-50 p-3 text-xs flex justify-between">
                  <div>
                    <p className="font-black">₹{d.amount} • UTR: {d.utrNumber}</p>
                    <p className="text-[10px] text-slate-500">{new Date(d.createdAt).toLocaleString("en-IN")}</p>
                  </div>
                  <span className="font-black text-[10px]">{d.status}</span>
                </div>
              ))
            )}
          </div>
          <div className="cm-card p-4 space-y-2">
            <h3 className="text-sm font-black text-[#071B2D]">Withdrawals ({withdrawals.length})</h3>
            {withdrawals.length === 0 ? (
              <p className="text-xs text-slate-500">No withdrawals.</p>
            ) : (
              withdrawals.map((w) => (
                <div key={w._id} className="rounded-xl bg-slate-50 p-3 text-xs flex justify-between">
                  <div>
                    <p className="font-black">₹{w.amount} via {w.payoutMethod}</p>
                    <p className="text-[10px] text-slate-500">{w.upiId || w.accountNumber}</p>
                  </div>
                  <span className="font-black text-[10px]">{w.status}</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === "kyc" && (
        <div className="grid md:grid-cols-2 gap-4">
          <div className="cm-card p-4 space-y-2 text-xs">
            <h3 className="text-sm font-black text-[#071B2D]">KYC &amp; Referrals ({referrals.length})</h3>
            {kyc ? (
              <div className="space-y-1">
                <p><strong>Status:</strong> {kyc.status}</p>
                <p><strong>PAN:</strong> {kyc.panNumber} ({kyc.panName})</p>
                <p><strong>Bank:</strong> {kyc.bankName} • {kyc.accountNumber} ({kyc.ifscCode})</p>
              </div>
            ) : (
              <p className="text-slate-500">KYC not submitted yet.</p>
            )}
          </div>
          <div className="cm-card p-4 space-y-2 text-xs">
            <h3 className="text-sm font-black text-[#071B2D]">Support Tickets ({tickets.length})</h3>
            {tickets.length === 0 ? (
              <p className="text-slate-500">No tickets.</p>
            ) : (
              tickets.map((t) => (
                <div key={t._id} className="rounded-xl bg-slate-50 p-2.5">
                  <p className="font-black">{t.subject} ({t.status})</p>
                  <p className="text-[11px] text-slate-600">{t.message}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {teamModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form onSubmit={saveTeamEdit} className="bg-white rounded-2xl max-w-lg w-full p-5 space-y-3.5 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-[#071B2D]">Edit User Fantasy XI</h3>
              <button type="button" onClick={() => setTeamModal(null)}><X className="h-4 w-4" /></button>
            </div>
            <div>
              <label className="cm-label">Team Name</label>
              <input required maxLength={40} value={teamModal.teamName} onChange={(e) => setTeamModal({ ...teamModal, teamName: e.target.value })} className="cm-input text-xs" />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="cm-label">Captain (2x)</label>
                <select value={teamModal.captainId} onChange={(e) => setTeamModal({ ...teamModal, captainId: e.target.value })} className="cm-input text-xs">
                  {(teamModal.playerIds || []).map((pid, i) => (
                    <option key={pid} value={pid}>{teamModal.playerNames?.[i] || pid}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="cm-label">Vice-Captain (1.5x)</label>
                <select value={teamModal.viceCaptainId} onChange={(e) => setTeamModal({ ...teamModal, viceCaptainId: e.target.value })} className="cm-input text-xs">
                  {(teamModal.playerIds || []).map((pid, i) => (
                    <option key={pid} value={pid}>{teamModal.playerNames?.[i] || pid}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex flex-wrap gap-1">
              {(teamModal.playerNames || []).map((n, i) => (
                <span key={i} className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-[#071B2D]">{n}</span>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2.5 items-end">
              <div>
                <label className="cm-label">Manual score override (blank = natural)</label>
                <input type="number" step="0.5" min={-500} max={10000} value={teamModal.manualScoreOverride} onChange={(e) => setTeamModal({ ...teamModal, manualScoreOverride: e.target.value, clearScoreOverride: false })} className="cm-input text-xs" placeholder="Natural" />
              </div>
              <label className="flex items-center gap-1.5 pb-2 text-[11px] font-bold text-slate-600">
                <input type="checkbox" checked={Boolean(teamModal.clearScoreOverride)} onChange={(e) => setTeamModal({ ...teamModal, clearScoreOverride: e.target.checked })} className="accent-[#E11D48]" />
                Clear score override
              </label>
            </div>
            <div>
              <label className="cm-label">Mandatory Audit Reason (min 5 chars)</label>
              <input required minLength={5} value={teamModal.reason} onChange={(e) => setTeamModal({ ...teamModal, reason: e.target.value })} placeholder="e.g., Official points correction for this XI" className="cm-input text-xs" />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setTeamModal(null)} className="cm-btn-outline text-xs">Cancel</button>
              <button type="submit" disabled={busy} className="cm-btn-primary text-xs">
                {busy && <Loader2 className="h-4 w-4 animate-spin" />} Save XI &amp; Recalculate
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
