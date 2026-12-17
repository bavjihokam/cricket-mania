"use client";

import { useState } from "react";
import {
  updateNotificationPrefsAction,
  changePasswordAction,
  logoutAction,
} from "@/app/actions/auth";
import { useUIStore } from "@/stores/useUIStore";
import { useLang } from "@/components/common/LangProvider";
import { Loader2, Bell, Lock, LogOut } from "lucide-react";

export default function SettingsClient({ initialPrefs }) {
  const addToast = useUIStore((s) => s.addToast);
  const { tx, t } = useLang();
  const [prefs, setPrefs] = useState(
    initialPrefs || {
      matchReminders: true,
      playingXI: true,
      leaderboardUpdates: true,
      contestResults: true,
      announcements: true,
      pushEnabled: false,
    }
  );
  const [savingPrefs, setSavingPrefs] = useState(false);

  const [pwd, setPwd] = useState({ currentPassword: "", newPassword: "" });
  const [savingPwd, setSavingPwd] = useState(false);

  async function savePrefs(e) {
    e.preventDefault();
    setSavingPrefs(true);
    try {
      const res = await updateNotificationPrefsAction(prefs);
      addToast(
        res.ok
          ? res.message || tx("Preferences saved!", "प्राथमिकताएं सेव हो गईं!")
          : res.error || tx("Could not save preferences", "प्राथमिकताएं सेव नहीं हो सकीं"),
        res.ok ? "success" : "error"
      );
    } finally {
      setSavingPrefs(false);
    }
  }

  async function savePwd(e) {
    e.preventDefault();
    setSavingPwd(true);
    try {
      const res = await changePasswordAction(pwd);
      addToast(
        res.ok
          ? res.message || tx("Password updated!", "पासवर्ड अपडेट हो गया!")
          : res.error || tx("Could not update password", "पासवर्ड अपडेट नहीं हो सका"),
        res.ok ? "success" : "error"
      );
      if (res.ok) setPwd({ currentPassword: "", newPassword: "" });
    } finally {
      setSavingPwd(false);
    }
  }

  const toggleFields = [
    ["matchReminders", tx("Match Reminders & Deadline Alerts", "मैच रिमाइंडर और डेडलाइन अलर्ट")],
    ["playingXI", tx("Playing XI Lineup Announcements", "प्लेइंग XI लाइनअप घोषणाएं")],
    ["leaderboardUpdates", tx("Live Leaderboard Rank Movements", "लाइव लीडरबोर्ड रैंक अपडेट")],
    ["contestResults", tx("Contest Finalization & Coin Rewards", "कॉन्टेस्ट परिणाम और कॉइन रिवॉर्ड्स")],
    ["announcements", tx("Platform Announcements", "प्लेटफ़ॉर्म घोषणाएं")],
    [
      "pushEnabled",
      tx(
        "Firebase Push Notifications (when Firebase configured)",
        "फ़ायरबेस पुश नोटिफ़िकेशन (जब कॉन्फ़िगर हो)"
      ),
    ],
  ];

  return (
    <div className="space-y-5 max-w-3xl">
      <div>
        <h1 className="text-2xl font-black text-[#071B2D]">
          {tx("Account Settings", "अकाउंट सेटिंग्स")}
        </h1>
        <p className="text-xs text-slate-500">
          {tx(
            "Manage your Cricket Mania alerts, security credentials, and active session.",
            "अपने Cricket Mania अलर्ट, सुरक्षा पासवर्ड और सक्रिय सेशन को प्रबंधित करें।"
          )}
        </p>
      </div>

      <form onSubmit={savePrefs} className="cm-card p-5 space-y-4">
        <h2 className="text-base font-black text-[#071B2D] flex items-center gap-2">
          <Bell className="h-4 w-4 text-[#00B86B]" /> {tx("Notification Preferences", "नोटिफ़िकेशन प्राथमिकताएं")}
        </h2>
        <div className="divide-y divide-slate-100">
          {toggleFields.map(([key, label]) => (
            <label key={key} className="py-3 flex items-center justify-between gap-3 cursor-pointer">
              <span className="text-xs font-bold text-[#071B2D]">{label}</span>
              <input
                type="checkbox"
                checked={Boolean(prefs[key])}
                onChange={(e) => setPrefs({ ...prefs, [key]: e.target.checked })}
                className="h-4 w-4 accent-[#00B86B]"
              />
            </label>
          ))}
        </div>
        <button type="submit" disabled={savingPrefs} className="cm-btn-primary text-xs">
          {savingPrefs && <Loader2 className="h-4 w-4 animate-spin" />}
          {tx("Save Preferences", "प्राथमिकताएं सेव करें")}
        </button>
      </form>

      <form onSubmit={savePwd} className="cm-card p-5 space-y-4">
        <h2 className="text-base font-black text-[#071B2D] flex items-center gap-2">
          <Lock className="h-4 w-4 text-[#00B86B]" /> {tx("Security & Password", "सुरक्षा और पासवर्ड")}
        </h2>
        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className="cm-label">{tx("Current Password", "वर्तमान पासवर्ड")}</label>
            <input
              type="password"
              value={pwd.currentPassword}
              onChange={(e) => setPwd({ ...pwd, currentPassword: e.target.value })}
              className="cm-input"
              placeholder={tx("Current password", "वर्तमान पासवर्ड")}
            />
          </div>
          <div>
            <label className="cm-label">{tx("New Password (min 6 chars)", "नया पासवर्ड (न्यूनतम 6 अक्षर)")}</label>
            <input
              type="password"
              required
              minLength={6}
              value={pwd.newPassword}
              onChange={(e) => setPwd({ ...pwd, newPassword: e.target.value })}
              className="cm-input"
              placeholder={tx("New password", "नया पासवर्ड")}
            />
          </div>
        </div>
        <button type="submit" disabled={savingPwd} className="cm-btn-secondary text-xs">
          {savingPwd && <Loader2 className="h-4 w-4 animate-spin" />}
          {tx("Update Password", "पासवर्ड अपडेट करें")}
        </button>
      </form>

      <div className="cm-card p-5 flex items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-black text-[#071B2D]">
            {tx("Sign Out of Cricket Mania", "Cricket Mania से लॉग आउट करें")}
          </h3>
          <p className="text-xs text-slate-500">
            {tx(
              "Clears your HTTP-only authentication session cookie.",
              "आपके सुरक्षित लॉग इन सेशन को समाप्त कर देता है।"
            )}
          </p>
        </div>
        <form action={logoutAction}>
          <button type="submit" className="cm-btn-outline text-xs text-rose-600 border-rose-200 hover:bg-rose-50">
            <LogOut className="h-4 w-4" /> {t("signOut")}
          </button>
        </form>
      </div>
    </div>
  );
}
