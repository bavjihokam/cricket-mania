"use client";

import { Crown, CheckCircle2, Sparkles } from "lucide-react";
import { useLang } from "@/components/common/LangProvider";

const TIER_HI = {
  BRONZE: {
    name: "ब्रॉन्ज़ क्लब",
    short: "ब्रॉन्ज़",
    perks: ["कॉन्टेस्ट एंट्री पर स्टैंडर्ड 10% ड्रीमकॉइन्स", "डेली प्रैक्टिस बोनस और क्वेस्ट्स"],
  },
  SILVER: {
    name: "सिल्वर क्लब",
    short: "सिल्वर",
    perks: ["हर कॉन्टेस्ट पर +10% एक्स्ट्रा ड्रीमकॉइन्स", "₹25 छूट सिल्वर पास का एक्सेस"],
  },
  GOLD: {
    name: "गोल्ड क्लब",
    short: "गोल्ड",
    perks: ["हर कॉन्टेस्ट पर +20% एक्स्ट्रा ड्रीमकॉइन्स", "प्रायोरिटी निकासी क्यू बैज", "एक्सक्लूसिव 50% मेगा पास"],
  },
  PLATINUM: {
    name: "प्लैटिनम क्लब",
    short: "प्लैटिनम",
    perks: ["हर कॉन्टेस्ट पर +35% एक्स्ट्रा ड्रीमकॉइन्स", "ज़ीरो-वेट VIP सपोर्ट डेस्क", "मासिक ₹100 ग्रैंड लीग पास"],
  },
  LEGEND: {
    name: "लेजेंड क्लब",
    short: "लेजेंड",
    perks: ["हर कॉन्टेस्ट पर +50% एक्स्ट्रा ड्रीमकॉइन्स", "VIP हॉल ऑफ़ फ़ेम प्रोफ़ाइल क्राउन", "एक्सक्लूसिव लेजेंड कैशबैक ड्रॉप्स"],
  },
};

export default function ChampionsClubCard({ club }) {
  const { tx, isHi } = useLang();
  if (!club) return null;

  const hiCurrent = TIER_HI[club.key];
  const displayName = isHi && hiCurrent ? hiCurrent.name : club.name;
  const nextTierName = club.nextTier
    ? isHi && TIER_HI[club.nextTier.key]
      ? TIER_HI[club.nextTier.key].name
      : club.nextTier.name
    : "";
  const perks = isHi && hiCurrent ? hiCurrent.perks : club.perks || [];

  return (
    <div className="cm-card overflow-hidden">
      <div className="bg-gradient-to-r from-[#071321] via-[#071B2D] to-[#1A2E44] text-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 border border-amber-400/40 px-2.5 py-0.5 text-[10px] font-black text-[#FFB020]">
              <Crown className="h-3 w-3" /> {tx("DREAM11 CHAMPIONS CLUB VIP", "DREAM11 चैंपियंस क्लब VIP")}
            </span>
            <h2 className="text-xl font-black flex items-center gap-2">
              <span
                className="h-3.5 w-3.5 rounded-full inline-block ring-2 ring-white/40"
                style={{ backgroundColor: club.color }}
              />
              {displayName}
            </h2>
            <p className="text-xs text-slate-300">
              {tx("DreamCoins Boost:", "ड्रीमकॉइन्स बूस्ट:")}{" "}
              <strong className="text-[#00D97E]">+{club.dcBoostPct}%</strong> •{" "}
              {club.nextTier
                ? tx(
                    `${club.remainingToNext} more contest entries to reach ${club.nextTier.name}`,
                    `${nextTierName} तक पहुँचने के लिए ${club.remainingToNext} और कॉन्टेस्ट एंट्री`
                  )
                : tx("Maximum Legend VIP Tier Unlocked!", "सर्वोच्च लेजेंड VIP टियर अनलॉक हो चुका है!")}
            </p>
          </div>

          <div className="rounded-2xl bg-white/10 border border-white/15 px-4 py-2.5 text-center">
            <p className="text-[10px] font-bold uppercase text-slate-300">
              {tx("Contests Played", "खेले गए कॉन्टेस्ट")}
            </p>
            <p className="text-xl font-black text-[#FFB020] tabular-nums">{club.entriesCount}</p>
          </div>
        </div>

        {/* Tier Progress Bar */}
        <div className="space-y-1.5">
          <div className="h-2.5 rounded-full bg-white/15 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#FFB020] to-[#00D97E] transition-all"
              style={{ width: `${Math.max(8, club.progressPct)}%` }}
            />
          </div>
          <div className="flex justify-between text-[10px] font-bold text-slate-300">
            {(club.allTiers || []).map((t) => (
              <span key={t.key} className={t.key === club.key ? "text-[#00D97E] font-black" : ""}>
                {isHi && TIER_HI[t.key] ? TIER_HI[t.key].short : t.name.replace(" Club", "")}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Active Tier Perks */}
      <div className="p-4 flex flex-wrap gap-2 bg-slate-50/70">
        {perks.map((perk, idx) => (
          <span
            key={idx}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-slate-200 px-3 py-1.5 text-[11px] font-bold text-[#071B2D]"
          >
            <CheckCircle2 className="h-3.5 w-3.5 text-[#00B86B] shrink-0" /> {perk}
          </span>
        ))}
        <span className="inline-flex items-center gap-1 rounded-xl bg-amber-50 border border-amber-200 px-3 py-1.5 text-[11px] font-black text-amber-800">
          <Sparkles className="h-3.5 w-3.5 text-[#FFB020]" /> {club.dreamCoins} DC {tx("Available", "उपलब्ध")}
        </span>
      </div>
    </div>
  );
}
