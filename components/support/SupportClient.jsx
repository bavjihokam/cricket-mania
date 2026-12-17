"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  createSupportTicketAction,
  replySupportTicketAction,
} from "@/app/actions/support";
import { useUIStore } from "@/stores/useUIStore";
import { useLang } from "@/components/common/LangProvider";
import {
  LifeBuoy,
  Send,
  PlusCircle,
  Loader2,
  CheckCircle2,
  Clock,
  MessageSquare,
} from "lucide-react";

const CATEGORIES = [
  { key: "DEPOSIT_UPI", en: "UPI Deposit / UTR Issue", hi: "UPI डिपॉज़िट / UTR समस्या" },
  { key: "WITHDRAWAL", en: "Withdrawal / Payout Delay", hi: "निकासी / पेआउट में देरी" },
  { key: "KYC", en: "PAN / Bank KYC Help", hi: "PAN / बैंक KYC सहायता" },
  { key: "POINTS_SCORING", en: "Fantasy Points / Scorecard", hi: "फ़ैंटेसी पॉइंट्स / स्कोरकार्ड" },
  { key: "CONTEST", en: "Contest / Prize Distribution", hi: "कॉन्टेस्ट / प्राइज़ वितरण" },
  { key: "ACCOUNT", en: "Account / Login Help", hi: "अकाउंट / लॉग इन सहायता" },
];

export default function SupportClient({ tickets = [] }) {
  const router = useRouter();
  const addToast = useUIStore((s) => s.addToast);
  const { tx, isHi, translateStatus } = useLang();
  const [form, setForm] = useState({
    category: "DEPOSIT_UPI",
    subject: "",
    reference: "",
    message: "",
  });
  const [creating, setCreating] = useState(false);
  const [replies, setReplies] = useState({});
  const [replyingId, setReplyingId] = useState(null);

  function getCategoryLabel(key) {
    const found = CATEGORIES.find((c) => c.key === key);
    if (found) return isHi ? found.hi : found.en;
    return String(key || "").replaceAll("_", " ");
  }

  async function handleCreate(e) {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await createSupportTicketAction(form);
      addToast(
        res.ok
          ? res.message || tx("Support ticket submitted!", "सपोर्ट टिकट सबमिट हो गया!")
          : res.error || tx("Could not submit ticket", "टिकट सबमिट नहीं हो सका"),
        res.ok ? "success" : "error"
      );
      if (res.ok) {
        setForm({ category: "DEPOSIT_UPI", subject: "", reference: "", message: "" });
        router.refresh();
      }
    } finally {
      setCreating(false);
    }
  }

  async function handleReply(ticketId) {
    const text = (replies[ticketId] || "").trim();
    if (!text) return;
    setReplyingId(ticketId);
    try {
      const res = await replySupportTicketAction({ ticketId, message: text });
      addToast(
        res.ok
          ? res.message || tx("Reply sent!", "जवाब भेज दिया गया!")
          : res.error || tx("Could not send reply", "जवाब नहीं भेजा जा सका"),
        res.ok ? "success" : "error"
      );
      if (res.ok) {
        setReplies((prev) => ({ ...prev, [ticketId]: "" }));
        router.refresh();
      }
    } finally {
      setReplyingId(null);
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="rounded-3xl bg-gradient-to-br from-[#071321] via-[#071B2D] to-[#0E314E] text-white p-6 shadow-xl flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 px-3 py-1 text-[11px] font-black text-[#00D97E]">
            <LifeBuoy className="h-3.5 w-3.5" /> {tx("24×7 HELP & SUPPORT DESK", "24×7 सहायता और सपोर्ट डेस्क")}
          </span>
          <h1 className="text-2xl font-black">{tx("How can we help you?", "हम आपकी क्या मदद कर सकते हैं?")}</h1>
          <p className="text-xs text-slate-300">
            {tx(
              "Raise a support ticket for UPI deposits, withdrawals, KYC, or match points — our admins respond directly here.",
              "UPI डिपॉज़िट, निकासी, KYC या मैच पॉइंट्स के लिए सपोर्ट टिकट दर्ज करें — हमारी टीम सीधे यहीं जवाब देगी।"
            )}
          </p>
        </div>
      </div>

      {/* Raise Ticket Form */}
      <form onSubmit={handleCreate} className="cm-card p-5 space-y-4">
        <h2 className="text-sm font-black text-[#071B2D] flex items-center gap-2">
          <PlusCircle className="h-4 w-4 text-[#00B86B]" /> {tx("Raise a New Support Ticket", "नया सपोर्ट टिकट दर्ज करें")}
        </h2>
        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className="cm-label">{tx("Issue Category", "समस्या की श्रेणी")}</label>
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="cm-input text-xs"
            >
              {CATEGORIES.map((c) => (
                <option key={c.key} value={c.key}>
                  {isHi ? c.hi : c.en}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="cm-label">
              {tx("UTR / Contest / Match Ref (Optional)", "UTR / कॉन्टेस्ट / मैच रेफ़रेंस (वैकल्पिक)")}
            </label>
            <input
              type="text"
              value={form.reference}
              onChange={(e) => setForm({ ...form, reference: e.target.value })}
              placeholder={tx("e.g., UTR 435129874512", "जैसे, UTR 435129874512")}
              className="cm-input text-xs font-mono"
            />
          </div>
        </div>
        <div>
          <label className="cm-label">{tx("Subject *", "विषय *")}</label>
          <input
            type="text"
            required
            value={form.subject}
            onChange={(e) => setForm({ ...form, subject: e.target.value })}
            placeholder={tx("Short summary of your issue", "अपनी समस्या का संक्षिप्त विवरण")}
            className="cm-input text-xs"
          />
        </div>
        <div>
          <label className="cm-label">{tx("Detailed Message *", "विस्तृत संदेश *")}</label>
          <textarea
            rows={3}
            required
            value={form.message}
            onChange={(e) => setForm({ ...form, message: e.target.value })}
            placeholder={tx(
              "Share exact details, amount, date/time so we resolve it faster...",
              "सटीक विवरण, राशि, तारीख/समय लिखें ताकि हम जल्दी समाधान कर सकें..."
            )}
            className="cm-input text-xs"
          />
        </div>
        <button type="submit" disabled={creating} className="cm-btn-primary text-xs px-6">
          {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
          {tx("Submit Support Ticket", "सपोर्ट टिकट सबमिट करें")}
        </button>
      </form>

      {/* Ticket Threads */}
      <div className="space-y-4">
        <h2 className="text-base font-black text-[#071B2D] flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-[#00B86B]" /> {tx("My Support Tickets", "मेरे सपोर्ट टिकट")} ({tickets.length})
        </h2>
        {tickets.length === 0 ? (
          <div className="cm-card p-8 text-center text-xs text-slate-500">
            {tx("No support tickets raised yet.", "अभी तक कोई सपोर्ट टिकट दर्ज नहीं किया गया है।")}
          </div>
        ) : (
          tickets.map((t) => (
            <div key={t._id} className="cm-card p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-black text-[#071B2D]">
                    <span className="font-mono text-[#009656] mr-1.5">{t.ticketNo}</span>
                    {t.subject}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {getCategoryLabel(t.category)} {t.reference ? `• ${tx("Ref", "रेफ़")}: ${t.reference}` : ""}
                  </p>
                </div>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-black ${
                    t.status === "RESOLVED"
                      ? "bg-emerald-50 text-emerald-700"
                      : t.status === "IN_PROGRESS"
                      ? "bg-sky-50 text-sky-700"
                      : "bg-amber-50 text-amber-800"
                  }`}
                >
                  {t.status === "RESOLVED" ? (
                    <CheckCircle2 className="h-3 w-3" />
                  ) : (
                    <Clock className="h-3 w-3" />
                  )}
                  {translateStatus(t.status)}
                </span>
              </div>

              <div className="space-y-2 bg-slate-50 rounded-2xl p-3 border border-slate-200/80">
                {(t.messages || []).map((m, idx) => (
                  <div
                    key={idx}
                    className={`rounded-xl p-2.5 text-xs ${
                      m.sender === "ADMIN"
                        ? "bg-emerald-50 border border-emerald-200 text-emerald-950"
                        : "bg-white border border-slate-200 text-slate-700"
                    }`}
                  >
                    <p className="text-[10px] font-black mb-0.5 flex items-center justify-between">
                      <span>{m.senderName}</span>
                      <span className="text-slate-400 font-normal">
                        {new Date(m.createdAt).toLocaleString(isHi ? "hi-IN" : "en-IN")}
                      </span>
                    </p>
                    <p>{m.text}</p>
                  </div>
                ))}
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={replies[t._id] || ""}
                  onChange={(e) => setReplies({ ...replies, [t._id]: e.target.value })}
                  placeholder={tx("Write a follow-up message...", "फ़ॉलो-अप संदेश लिखें...")}
                  className="cm-input text-xs flex-1 py-2"
                />
                <button
                  type="button"
                  disabled={replyingId === t._id}
                  onClick={() => handleReply(t._id)}
                  className="cm-btn-secondary px-4 py-2 text-xs"
                >
                  {replyingId === t._id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : tx("Reply", "जवाब दें")}
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
