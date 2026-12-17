"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { adminPrecisionWalletAction, adminBulkBonusAction } from "@/app/actions/admin-deep";
import { useUIStore } from "@/stores/useUIStore";
import { Coins, Gift, Loader2 } from "lucide-react";

export default function AdminWalletClient({ adminRole = "ADMIN", users, summary }) {
  const router = useRouter();
  const addToast = useUIStore((s) => s.addToast);
  const isSuper = adminRole === "SUPER_ADMIN";

  const [form, setForm] = useState({
    userId: users[0]?._id || "",
    amount: 100,
    bucket: "depositBalance",
    reason: "",
  });

  const [bulkForm, setBulkForm] = useState({
    amount: 50,
    bucket: "promotionalCoins",
    target: "ACTIVE_USERS",
    usernamesCsv: "",
    title: "Festival Bonus Drop!",
    reason: "",
  });

  const [busy, setBusy] = useState(false);

  async function submitPrecision(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await adminPrecisionWalletAction(form);
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) {
        setForm({ ...form, reason: "" });
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function submitBulk(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await adminBulkBonusAction(bulkForm);
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) {
        setBulkForm({ ...bulkForm, reason: "" });
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-[#071B2D]">5-Bucket INR Wallet Governance &amp; Bulk Bonus</h1>
        <p className="text-xs text-slate-500">
          Precision control over Unutilized Deposits, Withdrawable Winnings, Cash Bonus, Locked Withdrawals, and DreamCoins.
        </p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="cm-card p-4">
          <p className="text-[10px] font-bold uppercase text-slate-400">Deposits (Unutilized)</p>
          <p className="text-xl font-black text-[#071B2D] mt-1">
            ₹{Number(summary.depositBalance || 0).toLocaleString("en-IN")}
          </p>
        </div>
        <div className="cm-card p-4">
          <p className="text-[10px] font-bold uppercase text-slate-400">Winnings (Withdrawable)</p>
          <p className="text-xl font-black text-[#009656] mt-1">
            ₹{Number(summary.winningsBalance || 0).toLocaleString("en-IN")}
          </p>
        </div>
        <div className="cm-card p-4">
          <p className="text-[10px] font-bold uppercase text-slate-400">Cash Bonus</p>
          <p className="text-xl font-black text-amber-600 mt-1">
            ₹{Number(summary.promotionalCoins || 0).toLocaleString("en-IN")}
          </p>
        </div>
        <div className="cm-card p-4">
          <p className="text-[10px] font-bold uppercase text-slate-400">Locked Withdrawals</p>
          <p className="text-xl font-black text-rose-600 mt-1">
            ₹{Number(summary.lockedBalance || 0).toLocaleString("en-IN")}
          </p>
        </div>
        <div className="cm-card p-4">
          <p className="text-[10px] font-bold uppercase text-slate-400">DreamCoins</p>
          <p className="text-xl font-black text-indigo-600 mt-1">
            {Number(summary.dreamCoins || 0).toLocaleString("en-IN")} DC
          </p>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        {/* Precision 5-Bucket Adjustment */}
        <form onSubmit={submitPrecision} className="cm-card p-5 space-y-4">
          <h2 className="text-sm font-black text-[#071B2D] flex items-center gap-2">
            <Coins className="h-4 w-4 text-[#FFB020]" /> 5-Bucket Precision User Adjustment
          </h2>
          <div>
            <label className="cm-label">User Account</label>
            <select
              value={form.userId}
              onChange={(e) => setForm({ ...form, userId: e.target.value })}
              className="cm-input text-xs"
            >
              {users.map((u) => (
                <option key={u._id} value={u._id}>
                  @{u.username} — Dep ₹{u.depositBalance} | Win ₹{u.winningsBalance} | Bonus ₹{u.promotionalCoins} | {u.dreamCoins} DC
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="cm-label">Target Bucket</label>
              <select
                value={form.bucket}
                onChange={(e) => setForm({ ...form, bucket: e.target.value })}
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
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })}
                className="cm-input text-xs"
              />
            </div>
          </div>
          <div>
            <label className="cm-label">Mandatory Audit Reason</label>
            <input
              required
              minLength={5}
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
              placeholder="e.g., Manual UTR deposit reconciliation"
              className="cm-input text-xs"
            />
          </div>
          <button type="submit" disabled={busy} className="cm-btn-primary text-xs">
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            Apply Atomic Adjustment
          </button>
        </form>

        {/* Super Admin Bulk Bonus Drop */}
        {isSuper && (
          <form onSubmit={submitBulk} className="cm-card p-5 space-y-4 border-emerald-200">
            <h2 className="text-sm font-black text-[#071B2D] flex items-center gap-2">
              <Gift className="h-4 w-4 text-[#00B86B]" /> Super Admin Bulk Bonus Drop
            </h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="cm-label">Bonus Bucket</label>
                <select
                  value={bulkForm.bucket}
                  onChange={(e) => setBulkForm({ ...bulkForm, bucket: e.target.value })}
                  className="cm-input text-xs"
                >
                  <option value="promotionalCoins">Cash Bonus (₹)</option>
                  <option value="dreamCoins">DreamCoins (DC)</option>
                  <option value="depositBalance">Deposit Cash (₹)</option>
                </select>
              </div>
              <div>
                <label className="cm-label">Amount per User</label>
                <input
                  type="number"
                  min={1}
                  max={10000}
                  required
                  value={bulkForm.amount}
                  onChange={(e) => setBulkForm({ ...bulkForm, amount: Number(e.target.value) })}
                  className="cm-input text-xs"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="cm-label">Audience</label>
                <select
                  value={bulkForm.target}
                  onChange={(e) => setBulkForm({ ...bulkForm, target: e.target.value })}
                  className="cm-input text-xs"
                >
                  <option value="ACTIVE_USERS">All Active Players</option>
                  <option value="CUSTOM">Specific Usernames (CSV)</option>
                </select>
              </div>
              <div>
                <label className="cm-label">Notification Title</label>
                <input
                  required
                  value={bulkForm.title}
                  onChange={(e) => setBulkForm({ ...bulkForm, title: e.target.value })}
                  className="cm-input text-xs"
                />
              </div>
            </div>
            {bulkForm.target === "CUSTOM" && (
              <div>
                <label className="cm-label">Usernames (comma or space separated)</label>
                <input
                  required
                  value={bulkForm.usernamesCsv}
                  onChange={(e) => setBulkForm({ ...bulkForm, usernamesCsv: e.target.value })}
                  placeholder="virat_fan, rohit99, ms_dhoni"
                  className="cm-input text-xs"
                />
              </div>
            )}
            <div>
              <label className="cm-label">Mandatory Audit Reason</label>
              <input
                required
                minLength={5}
                value={bulkForm.reason}
                onChange={(e) => setBulkForm({ ...bulkForm, reason: e.target.value })}
                placeholder="e.g., IPL Final weekend cashback drop"
                className="cm-input text-xs"
              />
            </div>
            <button type="submit" disabled={busy} className="cm-btn-secondary text-xs">
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              Distribute Bulk Bonus Now
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
