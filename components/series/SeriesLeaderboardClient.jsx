"use client";

import { useState } from "react";
import Link from "next/link";
import { Medal, Trophy, Calendar, ArrowRight } from "lucide-react";
import { useLang } from "@/components/common/LangProvider";

export default function SeriesLeaderboardClient({ seriesList = [], currentUserId }) {
  const { tx } = useLang();
  const [selectedId, setSelectedId] = useState(seriesList[0]?.tournament?._id || "");
  const active = seriesList.find((s) => s.tournament._id === selectedId) || seriesList[0];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-3xl bg-gradient-to-br from-[#071321] via-[#071B2D] to-[#113A2F] text-white p-6 shadow-xl flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 border border-amber-400/40 px-3 py-1 text-[11px] font-black text-[#FFB020]">
            <Medal className="h-3.5 w-3.5" /> {tx("TOURNAMENT & SERIES LEADERBOARD", "टूर्नामेंट और सीरीज़ लीडरबोर्ड")}
          </span>
          <h1 className="text-2xl font-black">
            {tx("Season-Long Series Standings", "सीज़न-लॉन्ग सीरीज़ स्टैंडिंग्स")}
          </h1>
          <p className="text-xs text-slate-300 max-w-xl">
            {tx(
              "Your best Fantasy XI score from every match in a series automatically adds up here. Rule the entire tournament!",
              "सीरीज़ के हर मैच में आपकी बेस्ट फ़ैंटेसी XI का स्कोर यहाँ अपने आप जुड़ता है। पूरे टूर्नामेंट पर राज करें!"
            )}
          </p>
        </div>
        <Link href="/home" className="cm-btn-primary text-xs">
          {tx("Play Matches", "मैच खेलें")} <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {/* Series Selector Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
        {seriesList.map((s) => {
          const isSelected = active?.tournament?._id === s.tournament._id;
          return (
            <button
              key={s.tournament._id}
              type="button"
              onClick={() => setSelectedId(s.tournament._id)}
              className={`shrink-0 rounded-2xl px-4 py-2.5 text-left border transition ${
                isSelected
                  ? "bg-[#071B2D] text-white border-[#071B2D] shadow-md"
                  : "bg-white text-[#071B2D] border-slate-200 hover:border-emerald-300"
              }`}
            >
              <p className="text-xs font-black">{s.tournament.name}</p>
              <p className={`text-[10px] mt-0.5 ${isSelected ? "text-[#00D97E]" : "text-slate-500"}`}>
                {s.matchCount} {tx("Matches", "मैच")} • {s.standings.length} {tx("Ranked Players", "रैंक्ड खिलाड़ी")}
              </p>
            </button>
          );
        })}
      </div>

      {active ? (
        <div className="cm-card overflow-hidden">
          <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-black text-[#071B2D] flex items-center gap-2">
                <Trophy className="h-4 w-4 text-[#FFB020]" /> {active.tournament.name}
              </h2>
              <p className="text-[11px] text-slate-500 inline-flex items-center gap-2 mt-0.5">
                <Calendar className="h-3.5 w-3.5" /> {active.matchCount} {tx("Matches", "मैच")} • {active.liveCount} {tx("Live", "लाइव")} • {active.upcomingCount} {tx("Upcoming", "आने वाले")}
              </p>
            </div>
            <Link href="/matches" className="text-xs font-bold text-[#00B86B] hover:underline">
              {tx("Browse Series Matches →", "सीरीज़ के मैच देखें →")}
            </Link>
          </div>

          {active.standings.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">
              {tx(
                "No fantasy teams scored in this series yet. Create a team on any match in this series to take Rank #1!",
                "इस सीरीज़ में अभी किसी फ़ैंटेसी टीम का स्कोर नहीं हुआ है। रैंक #1 पाने के लिए इस सीरीज़ के किसी भी मैच में टीम बनाएं!"
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/70 text-[10px] font-extrabold uppercase text-slate-500 border-b border-slate-100">
                  <tr>
                    <th className="px-4 py-3 w-16">{tx("Rank", "रैंक")}</th>
                    <th className="px-3 py-3">{tx("Player", "खिलाड़ी")}</th>
                    <th className="px-3 py-3 text-center">{tx("Matches", "मैच")}</th>
                    <th className="px-3 py-3 text-center">{tx("Teams", "टीमें")}</th>
                    <th className="px-4 py-3 text-right">{tx("Series Pts", "सीरीज़ पॉइंट्स")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {active.standings.map((r) => {
                    const isMe = r.userId === currentUserId;
                    return (
                      <tr key={r.userId} className={isMe ? "bg-emerald-50/70" : "hover:bg-slate-50"}>
                        <td className="px-4 py-3 font-black text-[#071B2D]">
                          {r.rank <= 3 ? (
                            <span
                              className={`inline-flex items-center justify-center h-6 w-6 rounded-full text-[11px] ${
                                r.rank === 1
                                  ? "bg-[#FFB020] text-[#071B2D]"
                                  : r.rank === 2
                                  ? "bg-slate-300 text-[#071B2D]"
                                  : "bg-amber-700 text-white"
                              }`}
                            >
                              {r.rank}
                            </span>
                          ) : (
                            `#${r.rank}`
                          )}
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex items-center gap-2.5">
                            <span
                              className="h-8 w-8 rounded-full flex items-center justify-center text-[11px] font-black text-white shrink-0"
                              style={{ backgroundColor: r.avatarColor }}
                            >
                              {(r.displayName || r.username).slice(0, 2).toUpperCase()}
                            </span>
                            <div>
                              <p className="font-extrabold text-[#071B2D]">
                                {r.displayName}{" "}
                                {isMe && (
                                  <span className="ml-1 rounded bg-[#00B86B] text-white px-1.5 py-0.5 text-[9px]">
                                    {tx("YOU", "आप")}
                                  </span>
                                )}
                              </p>
                              <p className="text-[10px] text-slate-500">@{r.username}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3 text-center font-bold">{r.matchesPlayed}</td>
                        <td className="px-3 py-3 text-center text-slate-500">{r.totalTeams}</td>
                        <td className="px-4 py-3 text-right font-black text-[#009656] text-sm tabular-nums">
                          {r.seriesPoints}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="cm-card p-10 text-center text-xs text-slate-500">
          {tx("No active tournaments found.", "कोई सक्रिय टूर्नामेंट नहीं मिला।")}
        </div>
      )}
    </div>
  );
}
