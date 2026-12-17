"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSocket } from "@/hooks/useSocket";
import { sendGroupMessageAction } from "@/app/actions/dream11";
import { useUIStore } from "@/stores/useUIStore";
import { useLang } from "@/components/common/LangProvider";
import {
  Send,
  Radio,
  Trophy,
  Copy,
  Share2,
  ArrowLeft,
  Loader2,
} from "lucide-react";

export default function GroupChatClient({
  group,
  initialMessages = [],
  leaderboard = [],
  currentUserId,
}) {
  const addToast = useUIStore((s) => s.addToast);
  const { tx, isHi } = useLang();
  const [messages, setMessages] = useState(initialMessages);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef(null);

  const { connected } = useSocket({
    groupId: group._id,
    onEvent: (event, data) => {
      if (event === "group:message" && data?._id) {
        setMessages((prev) => (prev.some((m) => m._id === data._id) ? prev : [...prev, data]));
      }
    },
  });

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  async function handleSend(e) {
    e.preventDefault();
    if (!text.trim()) return;
    setSending(true);
    try {
      const res = await sendGroupMessageAction({ groupId: group._id, text });
      if (!res.ok) {
        addToast(res.error || tx("Failed to send", "संदेश नहीं भेजा जा सका"), "error");
        return;
      }
      if (res.messageDoc) {
        setMessages((prev) =>
          prev.some((m) => m._id === res.messageDoc._id) ? prev : [...prev, res.messageDoc]
        );
      }
      setText("");
    } finally {
      setSending(false);
    }
  }

  function copyInvite() {
    navigator.clipboard?.writeText(group.inviteCode);
    addToast(
      tx(`Invite code ${group.inviteCode} copied!`, `इनवाइट कोड ${group.inviteCode} कॉपी हो गया!`),
      "success"
    );
  }

  function shareWhatsApp() {
    const msg = isHi
      ? `मेरे Cricket Mania ग्रुप "${group.name}" से जुड़ें! कोड: ${group.inviteCode}`
      : `Join my Cricket Mania Group "${group.name}"! Code: ${group.inviteCode}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank", "noopener,noreferrer");
  }

  return (
    <div className="space-y-4">
      <div className="rounded-3xl bg-[#071B2D] text-white p-5 shadow-xl flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/groups" className="text-[11px] font-bold text-[#00D97E] inline-flex items-center gap-1 hover:underline">
            <ArrowLeft className="h-3 w-3" /> {tx("All Groups", "सभी ग्रुप्स")}
          </Link>
          <h1 className="text-xl font-black mt-0.5">{group.name}</h1>
          <p className="text-xs text-slate-300">
            {group.description || tx("Real-time Fantasy Cricket Group Chat", "रियल-टाइम फ़ैंटेसी क्रिकेट ग्रुप चैट")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold">
            <Radio className={`h-3 w-3 ${connected ? "text-[#00D97E] animate-pulse" : "text-slate-400"}`} />
            {connected ? tx("Live Chat", "लाइव चैट") : tx("Connecting", "कनेक्ट हो रहा है")}
          </span>
          <button
            type="button"
            onClick={copyInvite}
            className="rounded-xl bg-white/10 hover:bg-white/20 px-3 py-1.5 text-xs font-mono font-black inline-flex items-center gap-1.5"
          >
            <Copy className="h-3.5 w-3.5 text-[#00D97E]" /> {group.inviteCode}
          </button>
          <button
            type="button"
            onClick={shareWhatsApp}
            className="rounded-xl bg-[#00B86B] hover:bg-[#009656] px-3 py-1.5 text-xs font-black inline-flex items-center gap-1.5"
          >
            <Share2 className="h-3.5 w-3.5" /> WhatsApp
          </button>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-5">
        {/* Live Chat Pane */}
        <div className="lg:col-span-8 cm-card flex flex-col h-[540px] overflow-hidden">
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/70">
            {messages.length === 0 && (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                {tx("No messages yet. Start the match discussion!", "अभी कोई संदेश नहीं है। मैच की चर्चा शुरू करें!")}
              </div>
            )}
            {messages.map((m) => {
              const isMine = m.userId === currentUserId;
              if (m.isSystem) {
                return (
                  <div key={m._id} className="text-center">
                    <span className="inline-block rounded-full bg-slate-200/80 px-3 py-1 text-[10px] font-bold text-slate-600">
                      {m.text}
                    </span>
                  </div>
                );
              }
              return (
                <div key={m._id} className={`flex ${isMine ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 shadow-sm space-y-1 ${
                      isMine
                        ? "bg-[#071B2D] text-white rounded-br-md"
                        : "bg-white border border-slate-200 text-[#071B2D] rounded-bl-md"
                    }`}
                  >
                    {!isMine && (
                      <p className="text-[10px] font-black text-[#009656]">
                        {m.displayName} (@{m.username})
                      </p>
                    )}
                    <p className="text-xs leading-relaxed break-words">{m.text}</p>
                    <p className={`text-[9px] text-right ${isMine ? "text-slate-400" : "text-slate-400"}`}>
                      {new Date(m.createdAt).toLocaleTimeString(isHi ? "hi-IN" : "en-IN", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                </div>
              );
            })}
            <div ref={bottomRef} />
          </div>

          <form onSubmit={handleSend} className="p-3 bg-white border-t border-slate-200 flex items-center gap-2">
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={tx(
                "Discuss Playing XI, Captain picks, or share a contest code...",
                "प्लेइंग XI, कप्तान पिक पर चर्चा करें या कॉन्टेस्ट कोड शेयर करें..."
              )}
              className="cm-input text-xs flex-1"
            />
            <button type="submit" disabled={sending || !text.trim()} className="cm-btn-primary px-4 py-2.5 text-xs">
              {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            </button>
          </form>
        </div>

        {/* Group Skill Leaderboard */}
        <div className="lg:col-span-4 cm-card overflow-hidden h-fit">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-xs font-black text-[#071B2D] flex items-center gap-1.5">
              <Trophy className="h-4 w-4 text-[#FFB020]" /> {tx("Group Leaderboard", "ग्रुप लीडरबोर्ड")}
            </h2>
            <span className="text-[10px] font-bold text-slate-500">
              {leaderboard.length} {tx("Members", "सदस्य")}
            </span>
          </div>
          <div className="divide-y divide-slate-100">
            {leaderboard.map((m, idx) => (
              <div key={m.userId} className="px-4 py-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="text-xs font-black text-slate-400 w-5">#{idx + 1}</span>
                  <span
                    className="h-8 w-8 rounded-full flex items-center justify-center text-[10px] font-black text-white shrink-0"
                    style={{ backgroundColor: m.avatarColor }}
                  >
                    {(m.displayName || m.username).slice(0, 2).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-[#071B2D] truncate">{m.displayName}</p>
                    <p className="text-[10px] text-slate-500">
                      @{m.username} • {m.contestsWon} {tx("wins", "जीत")}
                    </p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-xs font-black text-[#009656]">
                    {m.skillScore} {tx("Skill", "स्किल")}
                  </p>
                  <p className="text-[10px] text-slate-400">
                    {m.totalPoints} {tx("pts", "पॉइंट्स")}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
