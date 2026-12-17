"use client";

import { useState } from "react";
import Link from "next/link";
import EmptyState from "@/components/common/EmptyState";
import { CalendarDays, Trophy, Users, ArrowRight } from "lucide-react";
import { useLang } from "@/components/common/LangProvider";

export default function MyMatchesClient({ items }) {
  const { tx, translateStatus } = useLang();
  const [tab, setTab] = useState("LIVE");

  const byTab = {
    UPCOMING: items.filter((x) => x.match?.status === "UPCOMING"),
    LIVE: items.filter((x) => x.match?.status === "LIVE"),
    COMPLETED: items.filter((x) => x.match?.status === "COMPLETED"),
  };

  // Default to whichever tab actually has matches if LIVE is empty
  const activeTab =
    byTab[tab].length > 0
      ? tab
      : byTab.LIVE.length > 0
      ? "LIVE"
      : byTab.UPCOMING.length > 0
      ? "UPCOMING"
      : tab;

  const list = byTab[tab];

  const emptyTitle =
    tab === "LIVE"
      ? tx("No live matches joined", "कोई लाइव मैच जॉइन नहीं किया गया")
      : tab === "UPCOMING"
      ? tx("No upcoming matches joined", "कोई आने वाला मैच जॉइन नहीं किया गया")
      : tx("No completed matches joined", "कोई पूरा हुआ मैच नहीं है");

  return (
    <div className="space-y-4">
      <div className="cm-card p-1.5 grid grid-cols-3 gap-1">
        {[
          { key: "UPCOMING", label: `${tx("Upcoming", "आने वाले")} (${byTab.UPCOMING.length})` },
          { key: "LIVE", label: `${tx("Live", "लाइव")} (${byTab.LIVE.length})` },
          { key: "COMPLETED", label: `${tx("Completed", "पूरे हुए")} (${byTab.COMPLETED.length})` },
        ].map((tabItem) => (
          <button
            key={tabItem.key}
            onClick={() => setTab(tabItem.key)}
            className={`py-2.5 rounded-xl text-xs font-black transition ${
              tab === tabItem.key
                ? "bg-[#071B2D] text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            {tabItem.label}
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title={emptyTitle}
          description={tx(
            "Create a team and join contests on upcoming fixtures to track them here.",
            "आने वाले मैचों में टीम बनाएं और कॉन्टेस्ट जॉइन करें, ताकि उन्हें यहाँ ट्रैक कर सकें।"
          )}
          actionHref="/home"
          actionLabel={tx("Explore Cricket Matches", "क्रिकेट मैच देखें")}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {list.map((item) => (
            <div key={item.match._id} className="cm-card p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-bold text-slate-500">
                    {item.match.format} • {item.match.venue}
                  </p>
                  <h3 className="text-base font-black text-[#071B2D]">
                    {item.match.team1Short} {tx("vs", "बनाम")} {item.match.team2Short}
                  </h3>
                </div>
                <span
                  className={
                    item.match.status === "LIVE"
                      ? "cm-badge-live"
                      : item.match.status === "UPCOMING"
                      ? "cm-badge-upcoming"
                      : "cm-badge-completed"
                  }
                >
                  {translateStatus(item.match.status)}
                </span>
              </div>

              {item.match.liveScore?.summary && (
                <p className="text-xs font-semibold text-[#009656] bg-emerald-50 rounded-lg px-2.5 py-1.5">
                  {item.match.liveScore.summary}
                </p>
              )}

              <div className="grid grid-cols-4 gap-2 rounded-xl bg-slate-50 p-3 text-center text-xs">
                <div>
                  <p className="text-[10px] font-bold text-slate-400">{tx("TEAMS", "टीमें")}</p>
                  <p className="font-black text-[#071B2D]">{item.teamCount}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400">{tx("CONTESTS", "कॉन्टेस्ट")}</p>
                  <p className="font-black text-[#071B2D]">{item.contestCount}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400">{tx("BEST PTS", "बेस्ट पॉइंट्स")}</p>
                  <p className="font-black text-[#009656]">{item.bestPoints}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400">{tx("BEST RANK", "बेस्ट रैंक")}</p>
                  <p className="font-black text-[#071B2D]">
                    {item.bestRank ? `#${item.bestRank}` : "—"}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1 text-xs">
                <span className="inline-flex items-center gap-1 font-semibold text-slate-600">
                  {item.totalWonCoins > 0 ? (
                    <>
                      <Trophy className="h-3.5 w-3.5 text-[#FFB020]" />{" "}
                      {tx(`Won ₹${item.totalWonCoins}`, `₹${item.totalWonCoins} जीते`)}
                    </>
                  ) : (
                    <>
                      <Users className="h-3.5 w-3.5 text-slate-400" />{" "}
                      {tx(`Active in ${item.contestCount} leagues`, `${item.contestCount} लीग में सक्रिय`)}
                    </>
                  )}
                </span>
                <Link
                  href={
                    item.primaryContestId && item.match.status !== "UPCOMING"
                      ? `/leaderboard/${item.primaryContestId}`
                      : `/match/${item.match._id}`
                  }
                  className="font-bold text-[#00B86B] inline-flex items-center gap-1 hover:underline"
                >
                  {item.match.status === "UPCOMING"
                    ? tx("Manage Teams", "टीमें मैनेज करें")
                    : tx("Live Ranks", "लाइव रैंक")}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
