"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { adminReplySupportTicketAction } from "@/app/actions/support";
import { useUIStore } from "@/stores/useUIStore";
import { LifeBuoy, Loader2, CheckCircle2, Clock } from "lucide-react";

export default function AdminSupportClient({ tickets = [] }) {
  const router = useRouter();
  const addToast = useUIStore((s) => s.addToast);
  const [replyText, setReplyText] = useState({});
  const [busyId, setBusyId] = useState(null);

  async function sendReply(ticketId, status) {
    const message = (replyText[ticketId] || "").trim();
    if (!message) {
      addToast("Enter a reply message first.", "error");
      return;
    }
    setBusyId(ticketId);
    try {
      const res = await adminReplySupportTicketAction({ ticketId, message, status });
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) {
        setReplyText((p) => ({ ...p, [ticketId]: "" }));
        router.refresh();
      }
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-black text-[#071B2D] flex items-center gap-2">
          <LifeBuoy className="h-6 w-6 text-[#00B86B]" /> Help &amp; Support Desk ({tickets.length})
        </h1>
        <p className="text-xs text-slate-500">
          Reply to user deposit, withdrawal, KYC &amp; scoring tickets with real-time notifications.
        </p>
      </div>

      {tickets.length === 0 ? (
        <div className="cm-card p-10 text-center text-xs text-slate-500">
          No user support tickets yet.
        </div>
      ) : (
        <div className="space-y-4">
          {tickets.map((t) => (
            <div key={t._id} className="cm-card p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-black text-[#071B2D]">
                    <span className="font-mono text-[#009656] mr-1.5">{t.ticketNo}</span>
                    {t.subject}
                  </p>
                  <p className="text-xs text-slate-500">
                    @{t.username} ({t.email}) • {t.category} {t.reference ? `• Ref: ${t.reference}` : ""}
                  </p>
                </div>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-black ${
                    t.status === "RESOLVED"
                      ? "bg-emerald-50 text-emerald-700"
                      : t.status === "IN_PROGRESS"
                      ? "bg-sky-50 text-sky-700"
                      : "bg-amber-50 text-amber-800"
                  }`}
                >
                  {t.status === "RESOLVED" ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Clock className="h-3.5 w-3.5" />}
                  {t.status}
                </span>
              </div>

              <div className="space-y-2 bg-slate-50 rounded-2xl p-3 border border-slate-200">
                {(t.messages || []).map((m, idx) => (
                  <div
                    key={idx}
                    className={`rounded-xl p-2.5 text-xs ${
                      m.sender === "ADMIN"
                        ? "bg-emerald-50 border border-emerald-200"
                        : "bg-white border border-slate-200"
                    }`}
                  >
                    <p className="text-[10px] font-black text-slate-600 mb-0.5">{m.senderName}</p>
                    <p className="text-slate-800">{m.text}</p>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={replyText[t._id] || ""}
                  onChange={(e) => setReplyText({ ...replyText, [t._id]: e.target.value })}
                  placeholder="Write official support response..."
                  className="cm-input text-xs flex-1 min-w-[200px]"
                />
                <button
                  type="button"
                  disabled={busyId === t._id}
                  onClick={() => sendReply(t._id, "IN_PROGRESS")}
                  className="cm-btn-secondary py-2 px-3 text-xs"
                >
                  {busyId === t._id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Reply (In Progress)"}
                </button>
                <button
                  type="button"
                  disabled={busyId === t._id}
                  onClick={() => sendReply(t._id, "RESOLVED")}
                  className="cm-btn-primary py-2 px-3 text-xs"
                >
                  Reply &amp; Resolve
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
