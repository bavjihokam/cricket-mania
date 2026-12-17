"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from "@/app/actions/wallet";
import { useUIStore } from "@/stores/useUIStore";
import { useLang } from "@/components/common/LangProvider";
import { Bell, CheckCheck, Circle } from "lucide-react";

const NOTIF_CAT_HI = {
  ALERT: "अलर्ट",
  MATCH: "मैच",
  CONTEST: "कॉन्टेस्ट",
  WALLET: "वॉलेट",
  REWARD: "रिवॉर्ड",
  SYSTEM: "सिस्टम",
  KYC: "KYC",
  REFERRAL: "रेफ़रल",
  SOCIAL: "सोशल",
  GROUP: "ग्रुप",
  SUPPORT: "सपोर्ट",
  LINEUP: "लाइनअप",
  ANNOUNCEMENT: "घोषणा",
};

export default function NotificationsClient({ notifications }) {
  const router = useRouter();
  const addToast = useUIStore((s) => s.addToast);
  const { tx, isHi } = useLang();
  const [filter, setFilter] = useState("ALL");

  const filtered = (notifications || []).filter((n) => {
    if (filter === "UNREAD") return !n.isRead;
    return true;
  });

  function formatCategory(cat) {
    const raw = cat || "ALERT";
    const key = String(raw).toUpperCase();
    return isHi ? NOTIF_CAT_HI[key] || raw : raw;
  }

  async function markOne(id) {
    await markNotificationReadAction(id);
    router.refresh();
  }

  async function markAll() {
    const res = await markAllNotificationsReadAction();
    if (res.ok) {
      addToast(
        res.message || tx("All notifications marked as read!", "सभी नोटिफ़िकेशन पढ़े हुए चिह्नित किए गए!"),
        "success"
      );
      router.refresh();
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-black text-[#071B2D]">{tx("Notifications", "नोटिफ़िकेशन")}</h1>
          <p className="text-xs text-slate-500">
            {tx(
              "Match reminders, Playing XI announcements, leaderboard updates & Mania Coin rewards.",
              "मैच रिमाइंडर, प्लेइंग XI अपडेट, लीडरबोर्ड बदलाव और मेनिया कॉइन रिवॉर्ड्स।"
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl bg-white border border-slate-200 p-1">
            {["ALL", "UNREAD"].map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-3 py-1 rounded-lg text-xs font-bold ${
                  filter === f ? "bg-[#071B2D] text-white" : "text-slate-600"
                }`}
              >
                {f === "ALL" ? tx("All", "सभी") : tx("Unread", "अपठित")}
              </button>
            ))}
          </div>
          <button onClick={markAll} className="cm-btn-outline text-xs py-2">
            <CheckCheck className="h-4 w-4 text-[#00B86B]" /> {tx("Mark All Read", "सभी पढ़ा चिह्नित करें")}
          </button>
        </div>
      </div>

      <div className="cm-card divide-y divide-slate-100 overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Bell className="h-8 w-8 text-slate-300 mx-auto" />
            <p className="text-sm font-bold text-[#071B2D]">
              {tx("You're all caught up!", "आप सभी अपडेट देख चुके हैं!")}
            </p>
            <p className="text-xs text-slate-500">
              {tx("No notifications in this view.", "यहाँ कोई नोटिफ़िकेशन नहीं है।")}
            </p>
          </div>
        ) : (
          filtered.map((n) => (
            <div
              key={n._id}
              className={`p-4 flex items-start justify-between gap-3 transition ${
                n.isRead ? "bg-white" : "bg-emerald-50/50"
              }`}
            >
              <div className="flex items-start gap-3">
                <Circle
                  className={`h-2.5 w-2.5 mt-1.5 shrink-0 ${
                    n.isRead ? "text-slate-300" : "fill-[#00B86B] text-[#00B86B]"
                  }`}
                />
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                      {formatCategory(n.category)}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {new Date(n.createdAt).toLocaleString(isHi ? "hi-IN" : "en-IN")}
                    </span>
                  </div>
                  <p className="text-sm font-extrabold text-[#071B2D]">{n.title}</p>
                  <p className="text-xs text-slate-600">{n.message}</p>
                  {n.link && (
                    <Link
                      href={n.link}
                      onClick={() => !n.isRead && markOne(n._id)}
                      className="inline-block text-xs font-bold text-[#00B86B] hover:underline pt-0.5"
                    >
                      {tx("Open →", "खोलें →")}
                    </Link>
                  )}
                </div>
              </div>
              {!n.isRead && (
                <button
                  onClick={() => markOne(n._id)}
                  className="text-[11px] font-bold text-slate-500 hover:text-[#071B2D] shrink-0"
                >
                  {tx("Mark read", "पढ़ा चिह्नित करें")}
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
