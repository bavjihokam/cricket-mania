"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import JoinContestModal from "@/components/contests/JoinContestModal";
import VirtualCoinBanner from "@/components/common/VirtualCoinBanner";
import { useLang } from "@/components/common/LangProvider";
import { buildPrizeDistribution } from "@/models/index";
import { Trophy, Users, Coins, Lock, Copy, Check, ArrowRight, ShieldCheck, Share2 } from "lucide-react";

export default function ContestDetailClient({
  contest,
  match,
  leaderboardRows,
  userTeams,
  userEntriesInContest,
  deadlinePassed,
}) {
  const { tx, isHi } = useLang();
  const [joinOpen, setJoinOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [winningsTab, setWinningsTab] = useState("MAX"); // "MAX" | "CURRENT"

  const currentPrizeInfo = useMemo(() => {
    const joined = Math.max(1, Number(contest.joinedCount || 0));
    const maxP = Math.max(1, Number(contest.maxParticipants || 1));
    if (!contest.isFlexible || joined >= maxP) {
      return {
        pool: Number(contest.prizePoolCoins || 0),
        tiers: contest.prizeDistribution || [],
      };
    }
    const ratio = joined / maxP;
    const scaledPool = Math.max(0, Math.round(Number(contest.prizePoolCoins || 0) * ratio));
    const scaledWinners = Math.max(1, Math.min(joined, Math.round(Number(contest.winnerCount || 1) * ratio)));
    return {
      pool: scaledPool,
      tiers: buildPrizeDistribution(scaledPool, scaledWinners),
    };
  }, [contest]);

  const joinedTeamIds = (userEntriesInContest || []).map((e) => e.fantasyTeamId);
  const spotsLeft = Math.max(0, contest.maxParticipants - (contest.joinedCount || 0));
  const fillPct = Math.min(100, Math.round(((contest.joinedCount || 0) / contest.maxParticipants) * 100));
  const canJoin = !deadlinePassed && contest.status === "OPEN" && spotsLeft > 0;

  function copyInvite() {
    navigator.clipboard?.writeText(contest.inviteCode || "");
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="rounded-3xl bg-[#071B2D] text-white p-5 sm:p-6 shadow-xl space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <Link
              href={`/contests/${match._id}`}
              className="text-xs font-bold text-[#00D97E] hover:underline"
            >
              ← {match.team1Short} vs {match.team2Short} {tx("Contests", "कॉन्टेस्ट")}
            </Link>
            <h1 className="text-2xl font-black mt-1">{contest.name}</h1>
            <p className="text-xs text-slate-300 mt-0.5">{contest.description}</p>
          </div>

          <div className="flex items-center gap-2">
            {canJoin ? (
              <button onClick={() => setJoinOpen(true)} className="cm-btn-primary text-xs px-5">
                <Coins className="h-4 w-4 text-[#FFB020]" />
                {tx("Join", "जुड़ें")} ({contest.entryCoins === 0 ? tx("FREE", "फ़्री") : `₹${contest.entryCoins}`})
              </button>
            ) : (
              <Link href={`/leaderboard/${contest._id}`} className="cm-btn-primary text-xs px-5">
                {tx("Live Leaderboard", "लाइव लीडरबोर्ड")} <ArrowRight className="h-4 w-4" />
              </Link>
            )}
          </div>
        </div>

        {/* Metrics Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-[#071321] rounded-2xl p-3.5 border border-slate-800">
          <div>
            <p className="text-[10px] text-slate-400 uppercase font-bold">
              {tx("Prize Pool", "प्राइज़ पूल")}
            </p>
            <p className="text-lg font-black text-[#00D97E]">
              {contest.prizePoolCoins > 0
                ? `₹${contest.prizePoolCoins.toLocaleString("en-IN")}`
                : tx("Practice", "प्रैक्टिस")}
            </p>
          </div>
          <div>
            <p className="text-[10px] text-slate-400 uppercase font-bold">
              {tx("Entry", "एंट्री फ़ीस")}
            </p>
            <p className="text-lg font-black">₹{contest.entryCoins}</p>
          </div>
          <div>
            <p className="text-[10px] text-slate-400 uppercase font-bold">
              {tx("Winners", "विजेता")}
            </p>
            <p className="text-lg font-black">{contest.winnerCount}</p>
          </div>
          <div>
            <p className="text-[10px] text-slate-400 uppercase font-bold">
              {tx("Max / User", "अधिकतम / यूज़र")}
            </p>
            <p className="text-lg font-black">
              {tx(
                `${contest.maxEntriesPerUser} ${contest.maxEntriesPerUser === 1 ? "Team" : "Teams"}`,
                `${contest.maxEntriesPerUser} ${contest.maxEntriesPerUser === 1 ? "टीम" : "टीमें"}`
              )}
            </p>
          </div>
        </div>

        {/* Capacity Bar */}
        <div className="space-y-1.5">
          <div className="h-2.5 rounded-full bg-white/10 overflow-hidden">
            <div className="h-full bg-[#00D97E] rounded-full" style={{ width: `${Math.max(4, fillPct)}%` }} />
          </div>
          <div className="flex justify-between text-xs text-slate-300 font-semibold">
            <span>{tx(`${spotsLeft} spots left`, `${spotsLeft} जगह बाकी`)}</span>
            <span>
              {tx(
                `${contest.joinedCount} / ${contest.maxParticipants} joined`,
                `${contest.joinedCount} / ${contest.maxParticipants} जुड़े`
              )}
            </span>
          </div>
        </div>

        {contest.isPrivate && contest.inviteCode && (
          <div className="rounded-xl bg-white/10 border border-white/15 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-2">
              <Lock className="h-4 w-4 text-[#FFB020]" />
              {tx("Private Invite Code:", "प्राइवेट इनवाइट कोड:")}{" "}
              <strong className="font-mono text-sm tracking-wider">{contest.inviteCode}</strong>
            </span>
            <div className="flex items-center gap-2">
              <button onClick={copyInvite} className="rounded-lg bg-white/15 hover:bg-white/25 px-2.5 py-1 font-bold inline-flex items-center gap-1">
                {copied ? <Check className="h-3.5 w-3.5 text-[#00D97E]" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? tx("Copied", "कॉपी हो गया") : tx("Copy", "कॉपी करें")}
              </button>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(
                  tx(
                    `Join my Cricket Mania Private Contest "${contest.name}" for ${match.team1Short} vs ${match.team2Short}! Invite Code: ${contest.inviteCode}`,
                    `${match.team1Short} vs ${match.team2Short} के मेरे Cricket Mania प्राइवेट कॉन्टेस्ट "${contest.name}" में जुड़ें! इनवाइट कोड: ${contest.inviteCode}`
                  )
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-lg bg-[#00B86B] hover:bg-[#009656] px-2.5 py-1 font-bold inline-flex items-center gap-1 text-white"
              >
                <Share2 className="h-3.5 w-3.5" /> WhatsApp
              </a>
            </div>
          </div>
        )}
      </div>

      {/* Main Grid: Prize Distribution + Leaderboard Preview */}
      <div className="grid md:grid-cols-12 gap-5">
        {/* Prize Distribution & Rules */}
        <div className="md:col-span-5 space-y-4">
          <div className="cm-card overflow-hidden">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
              <h2 className="text-sm font-black text-[#071B2D] flex items-center gap-2">
                <Trophy className="h-4 w-4 text-[#FFB020]" /> {tx("Prize Breakup", "इनाम विवरण")}
              </h2>
              <div className="inline-flex rounded-lg bg-slate-200/70 p-0.5 text-[10px] font-black">
                <button
                  type="button"
                  onClick={() => setWinningsTab("MAX")}
                  className={`px-2 py-1 rounded-md transition ${
                    winningsTab === "MAX" ? "bg-[#071B2D] text-white" : "text-slate-600"
                  }`}
                >
                  {tx("Max Winnings", "अधिकतम इनाम")}
                </button>
                <button
                  type="button"
                  onClick={() => setWinningsTab("CURRENT")}
                  className={`px-2 py-1 rounded-md transition ${
                    winningsTab === "CURRENT" ? "bg-[#00B86B] text-white" : "text-slate-600"
                  }`}
                >
                  {tx("Current Winnings", "मौजूदा इनाम")}
                </button>
              </div>
            </div>

            {winningsTab === "CURRENT" && (
              <div className="px-4 py-2 bg-emerald-50 border-b border-emerald-100 text-[11px] font-bold text-emerald-800 flex items-center justify-between">
                <span>
                  {contest.isFlexible
                    ? tx(
                        `Live Flexible Pool (${contest.joinedCount}/${contest.maxParticipants} filled)`,
                        `लाइव फ़्लेक्सिबल पूल (${contest.joinedCount}/${contest.maxParticipants} भरे)`
                      )
                    : tx(
                        "Guaranteed Pool (Fixed regardless of fill)",
                        "गारंटीड पूल (सीटें भरें या न भरें, इनाम पक्का)"
                      )}
                </span>
                <span className="font-black">₹{currentPrizeInfo.pool.toLocaleString("en-IN")}</span>
              </div>
            )}

            <div className="divide-y divide-slate-100">
              {(winningsTab === "CURRENT" ? currentPrizeInfo.tiers : contest.prizeDistribution || []).map(
                (tier, idx) => (
                  <div key={idx} className="px-4 py-3 flex items-center justify-between text-xs">
                    <span className="font-bold text-[#071B2D]">
                      {tier.label
                        ? isHi
                          ? String(tier.label).replace(/^Rank\s*/i, "रैंक ")
                          : tier.label
                        : tier.rankFrom === tier.rankTo
                        ? tx(`Rank #${tier.rankFrom}`, `रैंक #${tier.rankFrom}`)
                        : tx(`Rank #${tier.rankFrom} – #${tier.rankTo}`, `रैंक #${tier.rankFrom} – #${tier.rankTo}`)}
                    </span>
                    <span className="font-black text-[#009656] tabular-nums">
                      {tier.prizeCoins > 0
                        ? `₹${tier.prizeCoins.toLocaleString("en-IN")}`
                        : tx("Practice", "प्रैक्टिस")}
                    </span>
                  </div>
                )
              )}
            </div>
          </div>

          <div className="cm-card p-4 space-y-2 text-xs text-slate-600">
            <h3 className="text-sm font-black text-[#071B2D] flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-[#00B86B]" /> {tx("Contest Rules", "कॉन्टेस्ट के नियम")}
            </h3>
            <ul className="list-disc pl-4 space-y-1">
              <li>
                {tx(
                  "Entries lock strictly at the official match deadline.",
                  "मैच की आधिकारिक डेडलाइन पर एंट्री अपने आप लॉक हो जाती है।"
                )}
              </li>
              <li>
                {tx(
                  "Duplicate entries using the exact same Fantasy XI are prevented.",
                  "एक ही फ़ैंटेसी XI टीम से दोबारा एंट्री नहीं की जा सकती।"
                )}
              </li>
              <li>
                {tx(
                  `Up to ${contest.maxEntriesPerUser} distinct teams allowed per user.`,
                  `प्रति यूज़र अधिकतम ${contest.maxEntriesPerUser} अलग-अलग टीमों की अनुमति है।`
                )}
              </li>
              <li>
                {tx(
                  "All prizes are credited directly to your Withdrawable Winnings wallet (₹) upon match finalization.",
                  "मैच फ़ाइनल होने पर सभी इनाम सीधे आपके विनिंग्स वॉलेट (₹) में क्रेडिट कर दिए जाते हैं।"
                )}
              </li>
            </ul>
          </div>
        </div>

        {/* Participants / Leaderboard Preview */}
        <div className="md:col-span-7 cm-card overflow-hidden">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-black text-[#071B2D] flex items-center gap-2">
              <Users className="h-4 w-4 text-[#00B86B]" />{" "}
              {tx("Participants & Standings", "प्रतिभागी और रैंकिंग")}
            </h2>
            <Link
              href={`/leaderboard/${contest._id}`}
              className="text-xs font-bold text-[#00B86B] hover:underline"
            >
              {tx("Full Live Leaderboard →", "पूरा लाइव लीडरबोर्ड →")}
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {leaderboardRows.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                {tx("Be the first player to join this contest!", "इस कॉन्टेस्ट में जुड़ने वाले पहले खिलाड़ी बनें!")}
              </div>
            ) : (
              leaderboardRows.map((r) => (
                <div key={r._id} className="px-4 py-3 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-3">
                    <span className="font-black text-slate-500 w-8">#{r.rank}</span>
                    <div>
                      <p className="font-extrabold text-[#071B2D]">@{r.username}</p>
                      <p className="text-[11px] text-slate-500">{r.teamName}</p>
                    </div>
                  </div>
                  <span className="font-black text-[#071B2D] tabular-nums">
                    {r.totalPoints} {tx("pts", "अंक")}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <VirtualCoinBanner compact />

      {joinOpen && (
        <JoinContestModal
          contest={contest}
          matchId={match._id}
          userTeams={userTeams}
          existingTeamIdsInContest={joinedTeamIds}
          onClose={() => setJoinOpen(false)}
        />
      )}
    </div>
  );
}
