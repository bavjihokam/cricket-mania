"use client";

import { useState } from "react";
import { X, ShieldPlus, BarChart2 } from "lucide-react";
import PlayerAvatar from "@/components/common/PlayerAvatar";
import { useLang } from "@/components/common/LangProvider";

const ROWS = [
  { key: "WK", label: "WICKET-KEEPERS", labelHi: "विकेटकीपर" },
  { key: "BAT", label: "BATTERS", labelHi: "बल्लेबाज़" },
  { key: "AR", label: "ALL-ROUNDERS", labelHi: "ऑल-राउंडर" },
  { key: "BOWL", label: "BOWLERS", labelHi: "गेंदबाज़" },
];

export default function PitchPreviewModal({
  open,
  onClose,
  players = [],
  backups = [],
  captainId,
  viceCaptainId,
  teamName,
  team1Short = "T1",
  team2Short = "T2",
  creditsUsed = 0,
}) {
  const { tx, translateRole } = useLang();
  const [inspectPlayer, setInspectPlayer] = useState(null);

  if (!open) return null;

  const displayTeamName = teamName || tx("Team Preview", "टीम प्रीव्यू");

  const grouped = { WK: [], BAT: [], AR: [], BOWL: [] };
  for (const p of players) {
    if (grouped[p.category]) grouped[p.category].push(p);
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-6">
      <div className="w-full max-w-md rounded-3xl overflow-hidden shadow-2xl border border-emerald-500/30 bg-[#0B3B1E] text-white flex flex-col max-h-[94vh] relative">
        {/* Header */}
        <div className="px-4 py-3 bg-[#071B2D] flex items-center justify-between gap-2 border-b border-white/10">
          <div className="min-w-0">
            <h3 className="text-sm font-black truncate">{displayTeamName}</h3>
            <p className="text-[11px] text-slate-300">
              {players.length}/11 {tx("Players", "खिलाड़ी")} • {creditsUsed} {tx("Cr", "क्रेडिट")} •{" "}
              {tx("Tap any player for breakdown", "पॉइंट्स विवरण के लिए खिलाड़ी पर टैप करें")}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 transition shrink-0"
            aria-label={tx("Close preview", "प्रीव्यू बंद करें")}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Cricket Pitch Field */}
        <div
          className="relative flex-1 overflow-y-auto px-3 py-5 space-y-5 bg-cover bg-center"
          style={{
            backgroundImage:
              "radial-gradient(circle at center, #1F8D4D 0%, #136B36 58%, #0B4D25 100%)",
          }}
        >
          {/* Decorative boundary & pitch lines */}
          <div className="pointer-events-none absolute inset-4 rounded-[120px] border-2 border-white/25" />
          <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-14 h-36 rounded bg-[#E3C79A]/25 border border-white/25" />

          {ROWS.map((row) => (
            <div key={row.key} className="relative z-10 text-center space-y-2">
              <p className="text-[10px] font-extrabold tracking-widest text-emerald-100/90 uppercase">
                {tx(row.label, row.labelHi)} ({grouped[row.key].length})
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                {grouped[row.key].length === 0 ? (
                  <span className="text-[11px] text-emerald-200/60 italic">
                    {tx("None selected", "कोई नहीं चुना गया")}
                  </span>
                ) : (
                  grouped[row.key].map((p) => {
                    const pid = String(p._id || p.playerId);
                    const isC = pid === String(captainId);
                    const isVC = pid === String(viceCaptainId);
                    const isTeam1 = p.teamShortName === team1Short;

                    return (
                      <button
                        type="button"
                        key={pid}
                        onClick={() => setInspectPlayer({ ...p, isC, isVC })}
                        className="flex flex-col items-center w-[76px] relative group focus:outline-none"
                      >
                        {isC && (
                          <span className="absolute -top-1 right-1 z-20 h-5 w-5 rounded-full bg-[#FFB020] text-[#071B2D] font-black text-[10px] flex items-center justify-center shadow ring-2 ring-white">
                            C
                          </span>
                        )}
                        {isVC && (
                          <span className="absolute -top-1 right-1 z-20 h-5 w-5 rounded-full bg-white text-[#071B2D] font-black text-[9px] flex items-center justify-center shadow ring-2 ring-[#071B2D]">
                            VC
                          </span>
                        )}
                        <div className="group-hover:scale-105 transition">
                          <PlayerAvatar
                            name={p.name}
                            avatarUrl={p.avatarUrl}
                            teamShortName={p.teamShortName}
                            size="lg"
                            ringClass={isTeam1 ? "border-white" : "border-[#071B2D]"}
                          />
                        </div>
                        <span
                          className={`mt-1 px-1.5 py-0.5 rounded text-[10px] font-bold truncate max-w-full shadow ${
                            isTeam1 ? "bg-[#071B2D] text-white" : "bg-white text-[#071B2D]"
                          }`}
                        >
                          {p.shortName || p.name}
                        </span>
                        <span className="text-[10px] font-bold text-emerald-100 mt-0.5">
                          {p.effectivePoints !== undefined
                            ? `${p.effectivePoints} ${tx("pts", "अंक")}`
                            : p.matchPoints > 0
                            ? `${Math.round(p.matchPoints * (isC ? 2 : isVC ? 1.5 : 1) * 10) / 10} ${tx("pts", "अंक")}`
                            : `${p.credits} ${tx("Cr", "क्रेडिट")}`}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          ))}
        </div>

        {/* 4 Priority Backups Strip (B1-B4) */}
        {backups.length > 0 && (
          <div className="px-3.5 py-2.5 bg-[#082415] border-t border-white/10 space-y-1.5">
            <p className="text-[10px] font-black uppercase tracking-wider text-[#00D97E] flex items-center gap-1">
              <ShieldPlus className="h-3 w-3" />{" "}
              {tx("Priority Backups (Auto-Swap Ready)", "प्राथमिकता बैकअप (ऑटो-स्वैप तैयार)")}
            </p>
            <div className="grid grid-cols-4 gap-1.5">
              {backups.slice(0, 4).map((b, i) => (
                <div
                  key={b._id || i}
                  className="rounded-lg bg-white/10 border border-white/10 px-1.5 py-1 text-center"
                >
                  <span className="text-[9px] font-black text-[#FFB020]">B{i + 1}</span>
                  <p className="text-[10px] font-bold text-white truncate">{b.shortName || b.name}</p>
                  <p className="text-[9px] text-emerald-200">{translateRole(b.category)}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Inline Tap-on-Player Points Breakdown Sheet */}
        {inspectPlayer && (
          <div className="absolute inset-x-3 bottom-12 z-30 rounded-2xl bg-[#071B2D] border border-emerald-400/50 p-4 shadow-2xl space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <PlayerAvatar
                  name={inspectPlayer.name}
                  avatarUrl={inspectPlayer.avatarUrl}
                  teamShortName={inspectPlayer.teamShortName}
                  size="sm"
                />
                <div>
                  <p className="text-xs font-black text-white">
                    {inspectPlayer.name}{" "}
                    {inspectPlayer.isC ? "(2x C)" : inspectPlayer.isVC ? "(1.5x VC)" : ""}
                  </p>
                  <p className="text-[10px] text-slate-300">
                    {inspectPlayer.teamShortName} • {translateRole(inspectPlayer.category)} •{" "}
                    {inspectPlayer.credits} {tx("Cr", "क्रेडिट")}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInspectPlayer(null)}
                className="p-1 rounded-lg bg-white/10 hover:bg-white/20"
                aria-label={tx("Close", "बंद करें")}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            {Array.isArray(inspectPlayer.matchBreakdown) && inspectPlayer.matchBreakdown.length > 0 ? (
              <div className="space-y-1 max-h-36 overflow-y-auto text-[11px] bg-[#071321] rounded-xl p-2.5">
                {inspectPlayer.matchBreakdown.map((item, idx) => (
                  <div key={idx} className="flex items-center justify-between text-slate-200">
                    <span>{item.label}</span>
                    <span className="font-black text-[#00D97E]">
                      {item.points > 0 ? `+${item.points}` : item.points}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[11px] text-slate-300 flex items-center gap-1.5 bg-[#071321] rounded-xl p-2.5">
                <BarChart2 className="h-3.5 w-3.5 text-[#00D97E] shrink-0" />
                {tx("Avg", "औसत")} {inspectPlayer.recentPointsAvg || 42}{" "}
                {tx("pts/match", "अंक/मैच")} • {tx("Selected by", "चयन")}{" "}
                {inspectPlayer.selectionPercent || 50}%
              </p>
            )}
          </div>
        )}

        {/* Footer Legend */}
        <div className="px-4 py-2.5 bg-[#071B2D] flex items-center justify-between text-[11px] text-slate-300 border-t border-white/10">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#071B2D] border border-white" />
              {team1Short}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-white border border-slate-400" />
              {team2Short}
            </span>
          </div>
          <span>C = 2x • VC = 1.5x</span>
        </div>
      </div>
    </div>
  );
}
