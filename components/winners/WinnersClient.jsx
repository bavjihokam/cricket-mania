"use client";

import { useState } from "react";
import Link from "next/link";
import PitchPreviewModal from "@/components/teams/PitchPreviewModal";
import { useLang } from "@/components/common/LangProvider";
import { Crown, Trophy, Eye, Award, ArrowRight } from "lucide-react";

export default function WinnersClient({ showcase = [] }) {
  const { tx, translateStatus } = useLang();
  const [previewBundle, setPreviewBundle] = useState(null);

  function openWinningTeam(item, winner) {
    if (!winner?.team) return;
    const playerMap = new Map((item.players || []).map((p) => [p._id, p]));
    const selectedPlayers = (winner.team.effectivePlayerIds || winner.team.playerIds || [])
      .map((id) => playerMap.get(id))
      .filter(Boolean);
    setPreviewBundle({
      teamName: `${winner.displayName} (@${winner.username}) • ${tx("Rank", "रैंक")} #${winner.rank}`,
      players: selectedPlayers,
      captainId: winner.team.effectiveCaptainId || winner.team.captainId,
      viceCaptainId: winner.team.effectiveViceCaptainId || winner.team.viceCaptainId,
      match: item.match,
    });
  }

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-[#071321] via-[#071B2D] to-[#113A2F] text-white p-6 shadow-xl flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1.5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 border border-amber-400/40 px-3 py-1 text-[11px] font-black text-[#FFB020]">
            <Crown className="h-3.5 w-3.5" /> {tx("HALL OF CHAMPIONS", "चैंपियंस हॉल ऑफ़ फ़ेम")}
          </span>
          <h1 className="text-2xl font-black tracking-tight">
            {tx("Mega Contest Winners", "मेगा कॉन्टेस्ट विजेता")}
          </h1>
          <p className="text-xs text-slate-300 max-w-xl">
            {tx(
              "Inspect verified Rank #1 winning XIs from recent matches, learn captaincy strategies, and climb the leaderboards.",
              "हाल के मैचों की वेरिफ़ाइड रैंक #1 विनिंग XI देखें, कप्तानी की रणनीति सीखें और लीडरबोर्ड पर टॉप करें।"
            )}
          </p>
        </div>
        <Link href="/home" className="cm-btn-primary text-xs">
          {tx("Play Upcoming Matches", "आने वाले मैच खेलें")} <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {showcase.length === 0 ? (
        <div className="cm-card p-10 text-center space-y-2">
          <Trophy className="h-10 w-10 text-amber-400 mx-auto" />
          <p className="text-sm font-black text-[#071B2D]">
            {tx("No settled Mega Contest winners yet", "अभी कोई मेगा कॉन्टेस्ट विजेता घोषित नहीं हुआ है")}
          </p>
          <p className="text-xs text-slate-500">
            {tx(
              "Join an upcoming match contest and watch winners appear here once matches finish!",
              "आने वाले मैच के कॉन्टेस्ट में जुड़ें — मैच पूरा होते ही विजेता यहाँ दिखाई देंगे!"
            )}
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {showcase.map((item) => (
            <div key={item.match._id} className="cm-card overflow-hidden">
              {/* Match Header */}
              <div className="bg-[#071B2D] text-white px-5 py-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex items-center -space-x-2">
                    <img
                      src={item.match.team1?.logoUrl || "/images/teams/default.svg"}
                      alt={item.match.team1Short}
                      className="h-9 w-9 rounded-full ring-2 ring-[#071B2D]"
                    />
                    <img
                      src={item.match.team2?.logoUrl || "/images/teams/default.svg"}
                      alt={item.match.team2Short}
                      className="h-9 w-9 rounded-full ring-2 ring-[#071B2D]"
                    />
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-[#00D97E] uppercase">
                      {item.match.tournament?.name} • {item.match.format} • {translateStatus(item.match.status)}
                    </p>
                    <h2 className="text-base font-black">
                      {item.match.team1Short} vs {item.match.team2Short}
                    </h2>
                  </div>
                </div>

                <div className="text-right">
                  <p className="text-[10px] text-slate-400 font-bold uppercase">{item.contest.name}</p>
                  <p className="text-sm font-black text-[#FFB020]">
                    {tx("Prize Pool", "प्राइज़ पूल")} ₹{Number(item.contest.prizePoolCoins || 0).toLocaleString("en-IN")}
                  </p>
                </div>
              </div>

              {/* Winners Strip */}
              <div className="p-4 grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {item.winners.map((w) => {
                  const isFirst = w.rank === 1;
                  return (
                    <div
                      key={w.entryId}
                      className={`rounded-2xl border p-4 space-y-3 transition ${
                        isFirst
                          ? "bg-gradient-to-br from-amber-50 to-emerald-50/40 border-amber-300 shadow-sm"
                          : "bg-slate-50/70 border-slate-200"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="h-10 w-10 rounded-full flex items-center justify-center text-xs font-black text-white shrink-0 shadow"
                            style={{ backgroundColor: w.avatarColor || "#00B86B" }}
                          >
                            {(w.displayName || "CM").slice(0, 2).toUpperCase()}
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-black text-[#071B2D] truncate flex items-center gap-1">
                              {isFirst && <Crown className="h-3.5 w-3.5 text-amber-500 shrink-0" />}
                              {w.displayName}
                            </p>
                            <p className="text-[11px] text-slate-500 truncate">@{w.username}</p>
                          </div>
                        </div>

                        <span
                          className={`rounded-full px-2.5 py-1 text-[11px] font-black shrink-0 ${
                            isFirst
                              ? "bg-[#FFB020] text-[#071B2D]"
                              : "bg-[#071B2D] text-white"
                          }`}
                        >
                          {tx("Rank", "रैंक")} #{w.rank}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-center">
                        <div className="rounded-xl bg-white border border-slate-200/80 p-2">
                          <p className="text-[10px] font-bold text-slate-400">{tx("WON", "जीते")}</p>
                          <p className="text-sm font-black text-[#009656] tabular-nums">
                            ₹{Number(w.prizeWonCoins || 0).toLocaleString("en-IN")}
                          </p>
                        </div>
                        <div className="rounded-xl bg-white border border-slate-200/80 p-2">
                          <p className="text-[10px] font-bold text-slate-400">{tx("POINTS", "पॉइंट्स")}</p>
                          <p className="text-sm font-black text-[#071B2D] tabular-nums">
                            {w.totalPoints} {tx("pts", "पॉइंट्स")}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {w.team && (
                          <button
                            type="button"
                            onClick={() => openWinningTeam(item, w)}
                            className="flex-1 cm-btn-primary py-2 text-[11px]"
                          >
                            <Eye className="h-3.5 w-3.5" /> {tx("View Winning Team", "विनिंग टीम देखें")}
                          </button>
                        )}
                        <Link
                          href={`/leaderboard/${item.contest._id}`}
                          className="cm-btn-outline py-2 px-3 text-[11px]"
                        >
                          <Award className="h-3.5 w-3.5" /> {tx("Board", "लीडरबोर्ड")}
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {previewBundle && (
        <PitchPreviewModal
          open={true}
          onClose={() => setPreviewBundle(null)}
          players={previewBundle.players}
          captainId={previewBundle.captainId}
          viceCaptainId={previewBundle.viceCaptainId}
          teamName={previewBundle.teamName}
          match={previewBundle.match}
        />
      )}
    </div>
  );
}
