"use client";

import { Award, Lock, Trophy, Flame } from "lucide-react";
import { useLang } from "@/components/common/LangProvider";

const SKILL_TIER_HI = {
  "Rookie Batter": "रूकी बैटर",
  "Club Tactician": "क्लब टैक्टिशियन",
  "Pro All-Rounder": "प्रो ऑल-राउंडर",
  "Champions Captain": "चैंपियंस कप्तान",
  "Hall of Fame Legend": "हॉल ऑफ़ फ़ेम लेजेंड",
};

const BADGE_HI = {
  first_xi: { label: "पहली XI", desc: "अपनी पहली फ़ैंटेसी XI बनाई" },
  squad_builder: { label: "स्क्वॉड टैक्टिशियन", desc: "3+ फ़ैंटेसी टीमें बनाईं" },
  arena_debut: { label: "कॉन्टेस्ट डेब्यू", desc: "अपने पहले कॉन्टेस्ट में जुड़े" },
  podium_winner: { label: "चैंपियन", desc: "वर्चुअल कॉइन कॉन्टेस्ट जीता" },
  points_500: { label: "500+ क्लब", desc: "500+ फ़ैंटेसी पॉइंट्स हासिल किए" },
  captain_scout: { label: "टीम रिक्रूटर", desc: "रेफ़रल से 1+ दोस्त को बुलाया" },
};

export default function SkillScoreCard({ skill }) {
  const { tx, isHi } = useLang();
  const pct = Math.min(100, Math.round((skill.skillScore / 999) * 100));
  const tierLabel = isHi ? SKILL_TIER_HI[skill.tier] || skill.tier : skill.tier;

  return (
    <div className="cm-card overflow-hidden">
      <div className="bg-gradient-to-r from-[#071321] via-[#071B2D] to-[#0E314E] text-white p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1 rounded-full bg-[#00B86B]/20 border border-[#00B86B]/40 px-2.5 py-0.5 text-[10px] font-black text-[#00D97E]">
            <Flame className="h-3 w-3" /> {tx("CAREER SKILL SCORE", "करियर स्किल स्कोर")}
          </span>
          <h2 className="text-lg font-black">{tierLabel}</h2>
          <p className="text-xs text-slate-300">
            {tx("Win Rate:", "जीत दर:")}{" "}
            <strong className="text-white">{skill.winRate}%</strong> •{" "}
            {tx("Avg Team Pts:", "औसत टीम पॉइंट्स:")}{" "}
            <strong className="text-[#00D97E]">{skill.avgPoints}</strong>
          </p>
        </div>

        {/* Circular Skill Gauge */}
        <div className="relative h-20 w-20 flex items-center justify-center shrink-0">
          <svg className="h-20 w-20 -rotate-90" viewBox="0 0 80 80">
            <circle cx="40" cy="40" r="34" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="7" />
            <circle
              cx="40"
              cy="40"
              r="34"
              fill="none"
              stroke="#00D97E"
              strokeWidth="7"
              strokeLinecap="round"
              strokeDasharray={`${Math.round((pct / 100) * 213.6)} 214`}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-xl font-black tabular-nums leading-none">{skill.skillScore}</span>
            <span className="text-[9px] font-bold text-slate-400">/ 999</span>
          </div>
        </div>
      </div>

      {/* Achievement Badges Grid */}
      <div className="p-4 space-y-2.5">
        <p className="text-xs font-black text-[#071B2D] flex items-center gap-1.5">
          <Trophy className="h-4 w-4 text-[#FFB020]" /> {tx("Career Badges", "करियर बैज")} (
          {skill.badges.filter((b) => b.unlocked).length}/{skill.badges.length} {tx("Unlocked", "अनलॉक")})
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {skill.badges.map((b) => {
            const hiB = BADGE_HI[b.key];
            const label = isHi && hiB ? hiB.label : b.label;
            const desc = isHi && hiB ? hiB.desc : b.desc;
            return (
              <div
                key={b.key}
                className={`rounded-2xl border p-3 space-y-1 transition ${
                  b.unlocked
                    ? "bg-emerald-50/70 border-emerald-200"
                    : "bg-slate-50 border-slate-200 opacity-60"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-[#071B2D]">{label}</span>
                  {b.unlocked ? (
                    <Award className="h-4 w-4 text-[#00B86B]" />
                  ) : (
                    <Lock className="h-3.5 w-3.5 text-slate-400" />
                  )}
                </div>
                <p className="text-[10px] text-slate-500">{desc}</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
