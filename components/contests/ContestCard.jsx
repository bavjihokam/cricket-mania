"use client";

import Link from "next/link";
import { Trophy, Users, Lock, ShieldCheck, Coins } from "lucide-react";
import { useLang } from "@/components/common/LangProvider";

const CATEGORY_LABELS = {
  MEGA: { label: "Mega Contest", labelHi: "मेगा कॉन्टेस्ट", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  HEAD_TO_HEAD: { label: "Head-to-Head", labelHi: "हेड-टू-हेड", cls: "bg-sky-50 text-sky-700 border-sky-200" },
  SMALL_LEAGUE: { label: "Small League", labelHi: "स्मॉल लीग", cls: "bg-indigo-50 text-indigo-700 border-indigo-200" },
  PRACTICE: { label: "Practice", labelHi: "प्रैक्टिस", cls: "bg-slate-100 text-slate-700 border-slate-200" },
  BEGINNER: { label: "Beginner", labelHi: "बिगिनर", cls: "bg-amber-50 text-amber-800 border-amber-200" },
  PRIVATE: { label: "Private", labelHi: "प्राइवेट", cls: "bg-purple-50 text-purple-700 border-purple-200" },
};

export default function ContestCard({ contest, onJoinClick, userJoinedCount = 0, locked = false }) {
  const { tx, translateStatus } = useLang();
  const maxSpots = Number(contest.maxParticipants || 1);
  const joined = Number(contest.joinedCount || 0);
  const spotsLeft = Math.max(0, maxSpots - joined);
  const fillPct = Math.min(100, Math.round((joined / maxSpots) * 100));
  const winPct = Math.min(100, Math.round((Number(contest.winnerCount || 1) / maxSpots) * 100));
  const cat = CATEGORY_LABELS[contest.category] || CATEGORY_LABELS.MEGA;
  const isJoinable = !locked && contest.status === "OPEN" && spotsLeft > 0;

  return (
    <div className="cm-card-hover p-4 space-y-3">
      {/* Top Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-extrabold ${cat.cls}`}>
              {contest.isPrivate && <Lock className="h-2.5 w-2.5" />}
              {tx(cat.label, cat.labelHi)}
            </span>
            {contest.guaranteed && (
              <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-slate-500">
                <ShieldCheck className="h-3 w-3 text-[#00B86B]" /> {tx("Guaranteed", "गारंटीड")}
              </span>
            )}
            {contest.isFlexible && (
              <span className="rounded-md bg-sky-50 border border-sky-200 text-sky-700 px-1.5 py-0.5 text-[10px] font-bold">
                {tx("Flexible", "फ़्लेक्सिबल")}
              </span>
            )}
            {userJoinedCount > 0 && (
              <span className="rounded-md bg-emerald-600 text-white px-1.5 py-0.5 text-[10px] font-bold">
                {tx(`Joined (${userJoinedCount})`, `जुड़े (${userJoinedCount})`)}
              </span>
            )}
          </div>
          <Link
            href={`/contest/${contest._id}`}
            className="block text-sm font-black text-[#071B2D] hover:text-[#00B86B] transition truncate"
          >
            {contest.name}
          </Link>
        </div>

        {/* Join CTA Button */}
        {isJoinable && onJoinClick ? (
          <button
            type="button"
            onClick={() => onJoinClick(contest)}
            className="shrink-0 rounded-xl bg-[#00B86B] hover:bg-[#009656] px-3.5 py-2 text-xs font-black text-white shadow-sm flex items-center gap-1 transition"
          >
            <Coins className="h-3.5 w-3.5 text-[#FFB020]" />
            {contest.entryCoins === 0 ? tx("FREE", "फ़्री") : `₹${contest.entryCoins}`}
          </button>
        ) : (
          <Link
            href={`/leaderboard/${contest._id}`}
            className="shrink-0 rounded-xl bg-[#071B2D] hover:bg-[#0B243B] px-3 py-2 text-xs font-bold text-white transition"
          >
            {contest.status === "LIVE" || contest.status === "COMPLETED"
              ? tx("Leaderboard", "लीडरबोर्ड")
              : translateStatus(contest.status)}
          </Link>
        )}
      </div>

      {/* Prize Pool */}
      <div className="flex items-baseline justify-between">
        <div>
          <p className="text-[10px] uppercase tracking-wider font-bold text-slate-400">
            {tx("Prize Pool", "प्राइज़ पूल")}
          </p>
          <p className="text-lg font-black text-[#071B2D] tabular-nums">
            {contest.prizePoolCoins > 0
              ? `₹${Number(contest.prizePoolCoins).toLocaleString("en-IN")}`
              : tx("Practice XP & Rank", "प्रैक्टिस XP और रैंक")}
          </p>
        </div>
        <Link
          href={`/contest/${contest._id}`}
          className="text-xs font-bold text-[#00B86B] hover:underline"
        >
          {tx("Details & Prizes →", "विवरण और इनाम →")}
        </Link>
      </div>

      {/* Capacity Progress Bar */}
      <div className="space-y-1">
        <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#00B86B] to-[#00D97E] transition-all"
            style={{ width: `${Math.max(4, fillPct)}%` }}
          />
        </div>
        <div className="flex items-center justify-between text-[11px] font-semibold">
          <span className={spotsLeft <= 3 && spotsLeft > 0 ? "text-rose-600 font-bold" : "text-slate-500"}>
            {spotsLeft === 0
              ? tx("Contest Full", "कॉन्टेस्ट भर गया")
              : tx(
                  `${spotsLeft.toLocaleString("en-IN")} spots left`,
                  `${spotsLeft.toLocaleString("en-IN")} जगह बाकी`
                )}
          </span>
          <span className="text-slate-400">
            {tx(
              `${maxSpots.toLocaleString("en-IN")} spots`,
              `${maxSpots.toLocaleString("en-IN")} कुल जगह`
            )}
          </span>
        </div>
      </div>

      {/* Footer Metadata */}
      <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1 font-semibold">
          <Trophy className="h-3.5 w-3.5 text-[#FFB020]" />
          {tx(
            `${contest.winnerCount} ${contest.winnerCount === 1 ? "Winner" : "Winners"} (${winPct}%)`,
            `${contest.winnerCount} विजेता (${winPct}%)`
          )}
        </span>
        <span className="inline-flex items-center gap-1 font-semibold">
          <Users className="h-3.5 w-3.5 text-slate-400" />
          {tx(
            `Up to ${contest.maxEntriesPerUser || 1} ${contest.maxEntriesPerUser === 1 ? "Team" : "Teams"}`,
            `अधिकतम ${contest.maxEntriesPerUser || 1} ${contest.maxEntriesPerUser === 1 ? "टीम" : "टीमें"}`
          )}
        </span>
      </div>
    </div>
  );
}
