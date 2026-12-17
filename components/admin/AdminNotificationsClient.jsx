"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { adminBroadcastNotificationAction } from "@/app/actions/admin";
import { useUIStore } from "@/stores/useUIStore";
import { Send, Loader2 } from "lucide-react";

export default function AdminNotificationsClient({ recentBroadcasts }) {
  const router = useRouter();
  const addToast = useUIStore((s) => s.addToast);
  const [form, setForm] = useState({
    title: "",
    message: "",
    link: "/home",
    targetRole: "ALL",
  });
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await adminBroadcastNotificationAction(form);
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) {
        setForm({ title: "", message: "", link: "/home", targetRole: "ALL" });
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-[#071B2D]">Broadcast Notifications</h1>
        <p className="text-xs text-slate-500">
          Deliver real-time Socket.IO &amp; in-app announcements to active Cricket Mania users.
        </p>
      </div>

      <form onSubmit={submit} className="cm-card p-5 space-y-4 max-w-2xl">
        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className="cm-label">Announcement Title</label>
            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Playing XI Out for IND vs AUS!"
              className="cm-input text-xs"
            />
          </div>
          <div>
            <label className="cm-label">Audience</label>
            <select
              value={form.targetRole}
              onChange={(e) => setForm({ ...form, targetRole: e.target.value })}
              className="cm-input text-xs"
            >
              <option value="ALL">All Active Users</option>
              <option value="USER">Players Only (USER)</option>
              <option value="ADMIN">Administrators Only</option>
            </select>
          </div>
        </div>
        <div>
          <label className="cm-label">Message Body</label>
          <textarea
            required
            rows={3}
            value={form.message}
            onChange={(e) => setForm({ ...form, message: e.target.value })}
            placeholder="Lock your Captain & Vice-Captain before the 5-minute deadline..."
            className="cm-input text-xs"
          />
        </div>
        <div>
          <label className="cm-label">Destination Link</label>
          <input
            value={form.link}
            onChange={(e) => setForm({ ...form, link: e.target.value })}
            className="cm-input text-xs"
          />
        </div>
        <button type="submit" disabled={busy} className="cm-btn-primary text-xs">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          Broadcast Announcement
        </button>
      </form>

      <div className="cm-card overflow-hidden">
        <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 text-sm font-black text-[#071B2D]">
          Recent Admin Broadcast History
        </div>
        <div className="divide-y divide-slate-100">
          {recentBroadcasts.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">No broadcasts sent yet.</div>
          ) : (
            recentBroadcasts.map((b) => (
              <div key={b._id} className="px-4 py-3 flex items-center justify-between text-xs">
                <div>
                  <p className="font-extrabold text-[#071B2D]">{b.reason}</p>
                  <p className="text-[10px] text-slate-500">Sent by @{b.actorUsername}</p>
                </div>
                <span className="text-[10px] text-slate-400">
                  {new Date(b.createdAt).toLocaleString("en-IN")}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
