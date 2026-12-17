"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createPrivateContestAction } from "@/app/actions/contests";
import { useLang } from "@/components/common/LangProvider";
import { useUIStore } from "@/stores/useUIStore";
import { X, Loader2, Lock, Copy, Check } from "lucide-react";

export default function CreatePrivateContestModal({ open, onClose, matchId }) {
  const router = useRouter();
  const addToast = useUIStore((s) => s.addToast);
  const { tx } = useLang();
  const [form, setForm] = useState({
    name: "Friends Premier League",
    entryCoins: 25,
    maxParticipants: 6,
    winnerCount: 2,
    maxEntriesPerUser: 1,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [createdCode, setCreatedCode] = useState("");
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await createPrivateContestAction({ matchId, ...form });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setCreatedCode(res.inviteCode);
      addToast(
        tx(
          `Private contest created! Code: ${res.inviteCode}`,
          `प्राइवेट कॉन्टेस्ट बन गया! कोड: ${res.inviteCode}`
        ),
        "success"
      );
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  function copyCode() {
    navigator.clipboard?.writeText(createdCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden">
        <div className="bg-[#071B2D] text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-[#00D97E]" />
            <h3 className="text-base font-black">
              {tx("Create Private Contest", "प्राइवेट कॉन्टेस्ट बनाएं")}
            </h3>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5">
          {createdCode ? (
            <div className="text-center space-y-4 py-3">
              <p className="text-xs font-bold uppercase text-emerald-700">
                {tx("Private Contest Ready!", "प्राइवेट कॉन्टेस्ट तैयार है!")}
              </p>
              <div className="rounded-2xl bg-slate-100 border border-slate-200 p-4 flex items-center justify-center gap-3">
                <span className="text-2xl font-black tracking-widest text-[#071B2D] font-mono">
                  {createdCode}
                </span>
                <button onClick={copyCode} className="cm-btn-outline py-1.5 px-2.5 text-xs">
                  {copied ? <Check className="h-4 w-4 text-[#00B86B]" /> : <Copy className="h-4 w-4" />}
                </button>
              </div>
              <p className="text-xs text-slate-600">
                {tx(
                  "Share this invite code with friends so they can join your private fantasy cricket league.",
                  "यह इनवाइट कोड दोस्तों के साथ शेयर करें ताकि वे आपकी प्राइवेट फ़ैंटेसी क्रिकेट लीग में जुड़ सकें।"
                )}
              </p>
              <button onClick={onClose} className="cm-btn-primary w-full">
                {tx("Done", "हो गया")}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3.5">
              {error && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700">
                  {error}
                </div>
              )}
              <div>
                <label className="cm-label">{tx("Contest Name", "कॉन्टेस्ट का नाम")}</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="cm-input"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="cm-label">
                    {tx("Entry Fee (₹)", "एंट्री फ़ीस (₹)")}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={50000}
                    required
                    value={form.entryCoins}
                    onChange={(e) => setForm({ ...form, entryCoins: Number(e.target.value) })}
                    className="cm-input"
                  />
                </div>
                <div>
                  <label className="cm-label">
                    {tx("Max Spots (2–100)", "अधिकतम जगहें (2–100)")}
                  </label>
                  <input
                    type="number"
                    min={2}
                    max={100}
                    required
                    value={form.maxParticipants}
                    onChange={(e) => setForm({ ...form, maxParticipants: Number(e.target.value) })}
                    className="cm-input"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="cm-label">{tx("Winners", "विजेता")}</label>
                  <input
                    type="number"
                    min={1}
                    max={form.maxParticipants}
                    required
                    value={form.winnerCount}
                    onChange={(e) => setForm({ ...form, winnerCount: Number(e.target.value) })}
                    className="cm-input"
                  />
                </div>
                <div>
                  <label className="cm-label">
                    {tx("Max Teams / User", "अधिकतम टीमें / यूज़र")}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={6}
                    required
                    value={form.maxEntriesPerUser}
                    onChange={(e) => setForm({ ...form, maxEntriesPerUser: Number(e.target.value) })}
                    className="cm-input"
                  />
                </div>
              </div>
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-900 flex justify-between">
                <span>
                  {tx("Estimated Prize Pool:", "अनुमानित प्राइज़ पूल:")}
                </span>
                <strong>₹{(form.entryCoins * form.maxParticipants).toLocaleString("en-IN")}</strong>
              </div>
              <button type="submit" disabled={loading} className="cm-btn-primary w-full py-2.5">
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                {tx("Create & Generate Invite Code", "बनाएं और इनवाइट कोड पाएं")}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
