"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { claimDailyQuestAction } from "@/app/actions/wallet";
import { useUIStore } from "@/stores/useUIStore";
import { useLang } from "@/components/common/LangProvider";
import { Sparkles, CheckCircle2, Loader2, Coins } from "lucide-react";

const QUESTS_HI = {
  daily_checkin: {
    title: "डेली स्टेडियम चेक-इन",
    description: "लॉग इन करें और आज के मैचों का शेड्यूल देखें",
    requirementText: "दिन में एक बार उपलब्ध",
  },
  create_team: {
    title: "आज एक फ़ैंटेसी XI बनाएं",
    description: "आज कम से कम 1 फ़ैंटेसी टीम बनाएं या अपडेट करें",
    requirementText: "आज 1 टीम बनाएं",
  },
  join_contest: {
    title: "किसी कॉन्टेस्ट में जुड़ें",
    description: "आज कम से कम 1 प्रैक्टिस या कैश कॉन्टेस्ट खेलें",
    requirementText: "आज 1 कॉन्टेस्ट खेलें",
  },
  multi_team: {
    title: "मल्टी-टीम स्ट्रैटेजिस्ट",
    description: "अपने अकाउंट में कम से कम 2 फ़ैंटेसी टीमें रखें",
    requirementText: "2+ टीमें रखें",
  },
};

export default function DailyQuestsCard({ quests = [] }) {
  const router = useRouter();
  const addToast = useUIStore((s) => s.addToast);
  const { tx, isHi } = useLang();
  const [claimingKey, setClaimingKey] = useState(null);

  async function claim(key) {
    setClaimingKey(key);
    try {
      const res = await claimDailyQuestAction(key);
      addToast(
        res.ok
          ? res.message || tx("Reward claimed!", "रिवॉर्ड क्लेम हो गया!")
          : res.error || tx("Could not claim reward", "रिवॉर्ड क्लेम नहीं हो सका"),
        res.ok ? "success" : "error"
      );
      if (res.ok) router.refresh();
    } finally {
      setClaimingKey(null);
    }
  }

  return (
    <div className="cm-card overflow-hidden">
      <div className="px-4 py-3 bg-[#071B2D] text-white flex items-center justify-between">
        <h2 className="text-sm font-black flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[#FFB020]" /> {tx("Daily Cash Bonus Quests", "डेली कैश बोनस क्वेस्ट्स")}
        </h2>
        <span className="text-[10px] font-bold text-[#00D97E]">
          {tx("Earn Bonus Cash Daily", "रोज़ाना कैश बोनस कमाएं")}
        </span>
      </div>

      <div className="divide-y divide-slate-100">
        {quests.map((q) => {
          const hiQ = QUESTS_HI[q.key];
          const title = isHi && hiQ ? hiQ.title : q.title;
          const description = isHi && hiQ ? hiQ.description : q.description;
          const reqText = isHi && hiQ ? hiQ.requirementText : q.requirementText;
          return (
            <div key={q.key} className="px-4 py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-[#071B2D]">{title}</p>
                <p className="text-[11px] text-slate-500">{description}</p>
              </div>

              {q.claimed ? (
                <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-[11px] font-black text-emerald-700 shrink-0">
                  <CheckCircle2 className="h-3.5 w-3.5" /> {tx("Claimed", "क्लेम किया गया")}
                </span>
              ) : (
                <button
                  type="button"
                  disabled={!q.eligible || claimingKey === q.key}
                  onClick={() => claim(q.key)}
                  className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-black inline-flex items-center gap-1 transition ${
                    q.eligible
                      ? "bg-[#00B86B] hover:bg-[#009656] text-white shadow-sm"
                      : "bg-slate-100 text-slate-400 cursor-not-allowed"
                  }`}
                >
                  {claimingKey === q.key ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Coins className="h-3.5 w-3.5 text-[#FFB020]" />
                  )}
                  {q.eligible
                    ? tx(`Claim +₹${q.rewardCoins}`, `क्लेम करें +₹${q.rewardCoins}`)
                    : reqText}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
