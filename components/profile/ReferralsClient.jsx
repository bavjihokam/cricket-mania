"use client";

import { useState } from "react";
import { Copy, Check, Gift, Users, Coins } from "lucide-react";
import { useLang } from "@/components/common/LangProvider";

const REFERRAL_STATUS_HI = {
  REWARDED: "रिवॉर्ड मिला",
  CREDITED: "क्रेडिट हो गया",
  PENDING: "लंबित",
  COMPLETED: "पूरा हुआ",
  REJECTED: "अस्वीकृत",
};

export default function ReferralsClient({
  referralCode,
  appUrl,
  referrals,
  rewardReferrer,
  rewardReferee,
}) {
  const { tx, isHi, translateStatus } = useLang();
  const [copied, setCopied] = useState("");
  const inviteLink = `${appUrl.replace(/\/+$/, "")}/register?ref=${referralCode}`;
  const totalEarned = (referrals || []).reduce(
    (sum, r) => sum + Number(r.referrerRewardCoins || 0),
    0
  );

  function copy(text, tag) {
    navigator.clipboard?.writeText(text);
    setCopied(tag);
    setTimeout(() => setCopied(""), 1800);
  }

  function formatStatus(status) {
    if (!status) return "";
    const key = String(status).toUpperCase();
    return isHi ? REFERRAL_STATUS_HI[key] || translateStatus(status) : status;
  }

  return (
    <div className="space-y-5">
      <div className="rounded-3xl bg-gradient-to-br from-[#071B2D] to-[#0D3A4F] text-white p-6 shadow-xl space-y-4">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#00B86B]/20 border border-[#00B86B]/40 px-3 py-1 text-xs font-bold text-[#00D97E]">
          <Gift className="h-3.5 w-3.5" /> {tx("Invite Friends & Earn Cash Bonus", "दोस्तों को बुलाएं और कैश बोनस कमाएं")}
        </span>
        <h1 className="text-2xl sm:text-3xl font-black">
          {tx(
            `Get ₹${rewardReferrer} Cash Bonus for Every Friend Who Joins!`,
            `हर दोस्त के जुड़ने पर पाएं ₹${rewardReferrer} कैश बोनस!`
          )}
        </h1>
        <p className="text-xs text-slate-300 max-w-xl">
          {tx(
            `Your friend also receives ₹${rewardReferee} Cash Bonus on registration. Anti-abuse checks enforce one reward per eligible account and block self-referrals.`,
            `रजिस्ट्रेशन पर आपके दोस्त को भी ₹${rewardReferee} कैश बोनस मिलेगा। एंटी-एब्यूज़ सुरक्षा प्रति पात्र अकाउंट एक रिवॉर्ड सुनिश्चित करती है और सेल्फ़-रेफ़रल रोकती है।`
          )}
        </p>

        <div className="grid sm:grid-cols-2 gap-3 pt-1">
          <div className="rounded-2xl bg-white/10 border border-white/15 p-3.5 flex items-center justify-between gap-2">
            <div>
              <p className="text-[10px] uppercase text-slate-300 font-bold">
                {tx("Your Referral Code", "आपका रेफ़रल कोड")}
              </p>
              <p className="text-xl font-black font-mono tracking-widest text-[#FFB020]">
                {referralCode}
              </p>
            </div>
            <button
              onClick={() => copy(referralCode, "code")}
              className="rounded-xl bg-[#00B86B] hover:bg-[#009656] px-3 py-2 text-xs font-bold inline-flex items-center gap-1.5"
            >
              {copied === "code" ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied === "code" ? tx("Copied", "कॉपी हो गया") : tx("Copy", "कॉपी करें")}
            </button>
          </div>

          <div className="rounded-2xl bg-white/10 border border-white/15 p-3.5 flex items-center justify-between gap-2 min-w-0">
            <div className="min-w-0">
              <p className="text-[10px] uppercase text-slate-300 font-bold">
                {tx("Shareable Link", "शेयर करने का लिंक")}
              </p>
              <p className="text-xs font-mono text-emerald-200 truncate">{inviteLink}</p>
            </div>
            <button
              onClick={() => copy(inviteLink, "link")}
              className="rounded-xl bg-white/15 hover:bg-white/25 px-3 py-2 text-xs font-bold shrink-0 inline-flex items-center gap-1.5"
            >
              {copied === "link" ? <Check className="h-4 w-4 text-[#00D97E]" /> : <Copy className="h-4 w-4" />}
              {copied === "link" ? tx("Copied", "कॉपी हो गया") : tx("Copy Link", "लिंक कॉपी करें")}
            </button>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4">
        <div className="cm-card p-5 flex items-center gap-3.5">
          <div className="h-11 w-11 rounded-2xl bg-emerald-50 text-[#00B86B] flex items-center justify-center">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold text-slate-500 uppercase">
              {tx("Successful Referrals", "सफ़ल रेफ़रल")}
            </p>
            <p className="text-2xl font-black text-[#071B2D]">{referrals.length}</p>
          </div>
        </div>
        <div className="cm-card p-5 flex items-center gap-3.5">
          <div className="h-11 w-11 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <Coins className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold text-slate-500 uppercase">
              {tx("Total Referral Bonus", "कुल रेफ़रल बोनस")}
            </p>
            <p className="text-2xl font-black text-[#009656]">₹{totalEarned.toLocaleString("en-IN")}</p>
          </div>
        </div>
      </div>

      {/* Referral History */}
      <div className="cm-card overflow-hidden">
        <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 text-sm font-black text-[#071B2D]">
          {tx("Referral History", "रेफ़रल इतिहास")}
        </div>
        <div className="divide-y divide-slate-100">
          {referrals.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              {tx(
                "No friends invited yet. Share your code above to earn Cash Bonus!",
                "अभी तक किसी दोस्त को आमंत्रित नहीं किया गया है। कैश बोनस कमाने के लिए ऊपर अपना कोड शेयर करें!"
              )}
            </div>
          ) : (
            referrals.map((r) => (
              <div key={r._id} className="px-4 py-3 flex items-center justify-between text-xs">
                <div>
                  <p className="font-extrabold text-[#071B2D]">@{r.refereeUsername}</p>
                  <p className="text-[10px] text-slate-500">
                    {tx("Joined", "जुड़े")} {new Date(r.createdAt).toLocaleDateString(isHi ? "hi-IN" : "en-IN")} • {formatStatus(r.status)}
                  </p>
                </div>
                <span className="font-black text-[#009656]">+₹{r.referrerRewardCoins}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
