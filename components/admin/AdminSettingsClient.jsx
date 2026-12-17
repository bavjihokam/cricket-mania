"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { adminUpdateAppSettingsAction, adminTriggerSportsSyncAction } from "@/app/actions/admin";
import { useUIStore } from "@/stores/useUIStore";
import { Save, Loader2, RefreshCw } from "lucide-react";

export default function AdminSettingsClient({ settings, envStatus }) {
  const router = useRouter();
  const addToast = useUIStore((s) => s.addToast);
  const tr = settings.teamRules || {};
  const cats = tr.categories || {};

  const [form, setForm] = useState({
    upiId: settings.upiId || "cricketmania@upi",
    upiMerchantName: settings.upiMerchantName || "Cricket Mania",
    minDepositInr: settings.minDepositInr ?? 50,
    maxDepositInr: settings.maxDepositInr ?? 50000,
    minWithdrawInr: settings.minWithdrawInr ?? 100,
    maxWithdrawInr: settings.maxWithdrawInr ?? 25000,
    depositsEnabled: settings.depositsEnabled !== false,
    withdrawalsEnabled: settings.withdrawalsEnabled !== false,
    requireKycForWithdrawal: Boolean(settings.requireKycForWithdrawal),
    dreamCoinsPerEntryPercent: settings.dreamCoinsPerEntryPercent ?? 10,
    sportsApiBaseUrl: settings.sportsApiBaseUrl || "https://api.cricapi.com/v1",
    sportsApiKey: "",
    autoSyncEnabled: Boolean(settings.autoSyncEnabled),
    autoSyncIntervalSeconds: settings.autoSyncIntervalSeconds ?? 60,
    welcomeBonusCoins: settings.welcomeBonusCoins ?? 500,
    promotionalWelcomeCoins: settings.promotionalWelcomeCoins ?? 100,
    referralRewardReferrer: settings.referralRewardReferrer ?? 150,
    referralRewardReferee: settings.referralRewardReferee ?? 100,
    dailyPracticeRewardCoins: settings.dailyPracticeRewardCoins ?? 50,
    promoCoinMaxUsagePercent: settings.promoCoinMaxUsagePercent ?? 25,
    deadlineMinutesBeforeStart: settings.deadlineMinutesBeforeStart ?? 5,
    totalPlayers: tr.totalPlayers ?? 11,
    maxCredits: tr.maxCredits ?? 100,
    maxPerRealTeam: tr.maxPerRealTeam ?? 7,
    maxTeamsPerUserPerMatch: tr.maxTeamsPerUserPerMatch ?? 6,
    captainMultiplier: tr.captainMultiplier ?? 2,
    viceCaptainMultiplier: tr.viceCaptainMultiplier ?? 1.5,
    wkMin: cats.WK?.min ?? 1,
    wkMax: cats.WK?.max ?? 4,
    batMin: cats.BAT?.min ?? 3,
    batMax: cats.BAT?.max ?? 6,
    arMin: cats.AR?.min ?? 1,
    arMax: cats.AR?.max ?? 4,
    bowlMin: cats.BOWL?.min ?? 3,
    bowlMax: cats.BOWL?.max ?? 6,
    allowNewRegistrations: settings.allowNewRegistrations !== false,
    allowPrivateContests: settings.allowPrivateContests !== false,
    maintenanceMode: Boolean(settings.maintenanceMode),
    reason: "Updated Cricket Mania platform settings",
  });
  const [busy, setBusy] = useState(false);
  const [syncingApi, setSyncingApi] = useState(false);

  async function handleTestSync() {
    setSyncingApi(true);
    try {
      const res = await adminTriggerSportsSyncAction();
      addToast(res.message || (res.ok ? "Synced!" : "Sync failed"), res.ok ? "success" : "error");
      if (res.ok) router.refresh();
    } finally {
      setSyncingApi(false);
    }
  }

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await adminUpdateAppSettingsAction(form);
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-black text-[#071B2D]">Platform &amp; Fantasy Team Settings</h1>
        <p className="text-xs text-slate-500">
          Configure fantasy team composition constraints, UPI limits, INR bonus rates, and live sports API sync.
        </p>
      </div>

      {/* Integration Status Overview */}
      <div className="grid sm:grid-cols-3 gap-3 text-xs">
        <div className="cm-card p-4">
          <p className="text-[10px] font-bold uppercase text-slate-400">MongoDB Atlas</p>
          <p className="font-black text-[#009656] mt-0.5">Connected (cricket_mania)</p>
        </div>
        <div className="cm-card p-4">
          <p className="text-[10px] font-bold uppercase text-slate-400">Firebase Auth &amp; Admin</p>
          <p className={`font-black mt-0.5 ${envStatus.firebaseConfigured ? "text-[#009656]" : "text-amber-600"}`}>
            {envStatus.firebaseConfigured ? "Configured & Active" : "Local Fallback Mode (Set Env Vars)"}
          </p>
        </div>
        <div className="cm-card p-4">
          <p className="text-[10px] font-bold uppercase text-slate-400">Sports Data API</p>
          <p className={`font-black mt-0.5 ${envStatus.sportsConfigured ? "text-[#009656]" : "text-amber-600"}`}>
            {envStatus.sportsConfigured
              ? `Connected (${envStatus.sportsProviderLabel || "CricketData.org"})`
              : "Unconfigured (Add API Key)"}
          </p>
          {envStatus.hitsToday !== null && envStatus.hitsLimit !== null && (
            <p className="text-[10px] text-slate-500 mt-0.5 font-semibold">
              Daily Quota: {envStatus.hitsToday} / {envStatus.hitsLimit} hits used
            </p>
          )}
        </div>
      </div>

      <form onSubmit={save} className="space-y-5">
        {/* Fantasy Team Constraints */}
        <div className="cm-card p-5 space-y-4">
          <h2 className="text-sm font-black text-[#071B2D]">
            Configurable Fantasy Team Constraints
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {[
              ["totalPlayers", "Total Players"],
              ["maxCredits", "Max Credits"],
              ["maxPerRealTeam", "Max / Real Team"],
              ["maxTeamsPerUserPerMatch", "Max Teams / User"],
              ["captainMultiplier", "Captain Multiplier"],
              ["viceCaptainMultiplier", "VC Multiplier"],
            ].map(([k, lbl]) => (
              <div key={k}>
                <label className="cm-label">{lbl}</label>
                <input
                  type="number"
                  step="0.5"
                  value={form[k]}
                  onChange={(e) => setForm({ ...form, [k]: Number(e.target.value) })}
                  className="cm-input text-xs"
                />
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-100">
            {[
              ["WK", "wkMin", "wkMax"],
              ["BAT", "batMin", "batMax"],
              ["AR", "arMin", "arMax"],
              ["BOWL", "bowlMin", "bowlMax"],
            ].map(([lbl, minK, maxK]) => (
              <div key={lbl} className="rounded-xl bg-slate-50 p-3 space-y-2">
                <p className="text-xs font-black text-[#071B2D]">{lbl} Bounds</p>
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    type="number"
                    min={0}
                    max={11}
                    value={form[minK]}
                    onChange={(e) => setForm({ ...form, [minK]: Number(e.target.value) })}
                    className="cm-input text-xs py-1"
                    placeholder="Min"
                  />
                  <input
                    type="number"
                    min={1}
                    max={11}
                    value={form[maxK]}
                    onChange={(e) => setForm({ ...form, [maxK]: Number(e.target.value) })}
                    className="cm-input text-xs py-1"
                    placeholder="Max"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Manual UPI Deposit & Withdrawal Settings */}
        <div className="cm-card p-5 space-y-4">
          <h2 className="text-sm font-black text-[#071B2D]">
            Manual UPI Deposit &amp; Withdrawal Settings (INR ₹)
          </h2>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="cm-label">Merchant UPI ID (Shown on QR)</label>
              <input
                required
                value={form.upiId}
                onChange={(e) => setForm({ ...form, upiId: e.target.value })}
                placeholder="yourname@okaxis"
                className="cm-input text-xs font-mono"
              />
            </div>
            <div>
              <label className="cm-label">Merchant Display Name</label>
              <input
                required
                value={form.upiMerchantName}
                onChange={(e) => setForm({ ...form, upiMerchantName: e.target.value })}
                placeholder="Cricket Mania"
                className="cm-input text-xs"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              ["minDepositInr", "Min Deposit (₹)"],
              ["maxDepositInr", "Max Deposit (₹)"],
              ["minWithdrawInr", "Min Withdraw (₹)"],
              ["maxWithdrawInr", "Max Withdraw (₹)"],
            ].map(([k, lbl]) => (
              <div key={k}>
                <label className="cm-label">{lbl}</label>
                <input
                  type="number"
                  min={1}
                  value={form[k]}
                  onChange={(e) => setForm({ ...form, [k]: Number(e.target.value) })}
                  className="cm-input text-xs"
                />
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-5 text-xs font-bold">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.depositsEnabled}
                onChange={(e) => setForm({ ...form, depositsEnabled: e.target.checked })}
                className="accent-[#00B86B]"
              />
              Enable UPI Deposits
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.withdrawalsEnabled}
                onChange={(e) => setForm({ ...form, withdrawalsEnabled: e.target.checked })}
                className="accent-[#00B86B]"
              />
              Enable Withdrawals
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.requireKycForWithdrawal}
                onChange={(e) => setForm({ ...form, requireKycForWithdrawal: e.target.checked })}
                className="accent-[#00B86B]"
              />
              Require Approved KYC Before Withdraw
            </label>
          </div>
        </div>

        {/* Live Sports Cricket API Integration (CricketData.org / CricAPI Free Tier) */}
        <div className="cm-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-black text-[#071B2D]">
                Live Cricket Sports API Sync (Free Tier Supported)
              </h2>
              <p className="text-[11px] text-slate-500">
                Get a free API key at cricketdata.org (100 free calls/day, no credit card) and paste below — stored server-side only!
              </p>
            </div>
            <button
              type="button"
              disabled={syncingApi}
              onClick={handleTestSync}
              className="cm-btn-outline py-1.5 px-3 text-xs"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncingApi ? "animate-spin" : ""}`} />
              Test &amp; Sync Live Matches
            </button>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="cm-label">Sports API Base URL</label>
              <input
                value={form.sportsApiBaseUrl}
                onChange={(e) => setForm({ ...form, sportsApiBaseUrl: e.target.value })}
                placeholder="https://api.cricapi.com/v1"
                className="cm-input text-xs font-mono"
              />
            </div>
            <div>
              <label className="cm-label">
                Sports API Key {settings.hasSavedSportsApiKey ? "(Saved — leave blank to keep)" : ""}
              </label>
              <input
                type="password"
                value={form.sportsApiKey}
                onChange={(e) => setForm({ ...form, sportsApiKey: e.target.value })}
                placeholder="Paste CricketData.org / CricAPI key"
                className="cm-input text-xs font-mono"
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-xs font-bold pt-1">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.autoSyncEnabled}
                onChange={(e) => setForm({ ...form, autoSyncEnabled: e.target.checked })}
                className="accent-[#00B86B]"
              />
              Enable Automatic 60-Second Live Match &amp; Scorecard Sync Worker
            </label>
          </div>
        </div>

        {/* INR Bonus & Platform Controls */}
        <div className="cm-card p-5 space-y-4">
          <h2 className="text-sm font-black text-[#071B2D]">
            INR Bonus Rewards &amp; Platform Controls
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {[
              ["welcomeBonusCoins", "Welcome Deposit Credit (₹)"],
              ["promotionalWelcomeCoins", "Welcome Cash Bonus (₹)"],
              ["referralRewardReferrer", "Referrer Bonus (₹)"],
              ["referralRewardReferee", "Referee Bonus (₹)"],
              ["dailyPracticeRewardCoins", "Daily Check-In Bonus (₹)"],
              ["deadlineMinutesBeforeStart", "Deadline Offset (min)"],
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

          <div className="flex flex-wrap gap-5 pt-2 text-xs font-bold">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.allowNewRegistrations}
                onChange={(e) => setForm({ ...form, allowNewRegistrations: e.target.checked })}
                className="accent-[#00B86B]"
              />
              Allow New Registrations
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.allowPrivateContests}
                onChange={(e) => setForm({ ...form, allowPrivateContests: e.target.checked })}
                className="accent-[#00B86B]"
              />
              Allow Private Contests
            </label>
            <label className="flex items-center gap-2 text-rose-600">
              <input
                type="checkbox"
                checked={form.maintenanceMode}
                onChange={(e) => setForm({ ...form, maintenanceMode: e.target.checked })}
                className="accent-rose-600"
              />
              Maintenance Mode
            </label>
          </div>

          <div>
            <label className="cm-label">Audit Reason</label>
            <input
              required
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
              className="cm-input text-xs"
            />
          </div>

          <button type="submit" disabled={busy} className="cm-btn-primary text-xs">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save Platform Settings
          </button>
        </div>
      </form>
    </div>
  );
}
