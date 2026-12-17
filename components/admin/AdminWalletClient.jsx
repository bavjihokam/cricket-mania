"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { adminAdjustWalletAction } from "@/app/actions/admin";
import { useUIStore } from "@/stores/useUIStore";
import { Coins, Loader2 } from "lucide-react";

export default function AdminWalletClient({ users, summary }) {
  const router = useRouter();
  const addToast = useUIStore((s) => s.addToast);
  const [form, setForm] = useState({
    userId: users[0]?._id || "",
    amount: 100,
    coinBucket: "availableCoins",
    reason: "",
  });
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await adminAdjustWalletAction(form);
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) {
        setForm({ ...form, reason: "" });
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-[#071B2D]">INR Wallet Governance</h1>
        <p className="text-xs text-slate-500">
          Monitor INR wallet balances across users and perform audited atomic adjustments.
        </p>
      </div>

      <div className="grid sm:grid-cols-3 gap-4">
        <div className="cm-card p-5">
          <p className="text-[10px] font-bold uppercase text-slate-500">Total INR Balances</p>
          <p className="text-2xl font-black text-[#071B2D] mt-1">
            ₹{Number(summary.totalCoins || 0).toLocaleString("en-IN")}
          </p>
        </div>
        <div className="cm-card p-5">
          <p className="text-[10px] font-bold uppercase text-slate-500">Playable Cash (Deposits + Winnings)</p>
          <p className="text-2xl font-black text-[#009656] mt-1">
            ₹{Number(summary.availableCoins || 0).toLocaleString("en-IN")}
          </p>
        </div>
        <div className="cm-card p-5">
          <p className="text-[10px] font-bold uppercase text-slate-500">Cash Bonus Balance</p>
          <p className="text-2xl font-black text-amber-600 mt-1">
            ₹{Number(summary.promotionalCoins || 0).toLocaleString("en-IN")}
          </p>
        </div>
      </div>

      <form onSubmit={submit} className="cm-card p-5 space-y-4 max-w-2xl">
        <h2 className="text-sm font-black text-[#071B2D] flex items-center gap-2">
          <Coins className="h-4 w-4 text-[#FFB020]" /> Audited INR Wallet Adjustment
        </h2>
        <div className="grid sm:grid-cols-3 gap-3">
          <div>
            <label className="cm-label">User Account</label>
            <select
              value={form.userId}
              onChange={(e) => setForm({ ...form, userId: e.target.value })}
              className="cm-input text-xs"
            >
              {users.map((u) => (
                <option key={u._id} value={u._id}>
                  @{u.username} (₹{Number(u.totalCoins || 0).toLocaleString("en-IN")})
                </option>
              ))}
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
          <div>
            <label className="cm-label">Wallet Bucket</label>
            <select
              value={form.coinBucket}
              onChange={(e) => setForm({ ...form, coinBucket: e.target.value })}
              className="cm-input text-xs"
            >
              <option value="availableCoins">Playable Cash (INR)</option>
              <option value="promotionalCoins">Cash Bonus (INR)</option>
            </select>
          </div>
        </div>
        <div>
          <label className="cm-label">Mandatory Audit Reason</label>
          <input
            required
            minLength={5}
            value={form.reason}
            onChange={(e) => setForm({ ...form, reason: e.target.value })}
            placeholder="e.g., Community tournament promotional bonus"
            className="cm-input text-xs"
          />
        </div>
        <button type="submit" disabled={busy} className="cm-btn-primary text-xs">
          {busy && <Loader2 className="h-4 w-4 animate-spin" />}
          Apply Atomic Adjustment
        </button>
      </form>
    </div>
  );
}
