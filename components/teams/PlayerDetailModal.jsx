"use client";

import PlayerAvatar from "@/components/common/PlayerAvatar";
import { useLang } from "@/components/common/LangProvider";
import { X, Plus, Minus, TrendingUp } from "lucide-react";

const STYLE_HI = {
  "right-hand bat": "दाएं हाथ के बल्लेबाज़",
  "right-handed bat": "दाएं हाथ के बल्लेबाज़",
  "left-hand bat": "बाएं हाथ के बल्लेबाज़",
  "left-handed bat": "बाएं हाथ के बल्लेबाज़",
  "aggressive batter": "आक्रामक बल्लेबाज़",
  "fast / spin": "तेज़ / स्पिन गेंदबाज़",
  occasional: "पार्ट-टाइम गेंदबाज़",
};

export default function PlayerDetailModal({
  player,
  onClose,
  selected = false,
  disabledReason = null,
  onToggle,
}) {
  const { isHi, tx, translateRole } = useLang();

  if (!player) return null;

  const translateStyle = (style) => {
    if (!style) return "";
    if (!isHi) return style;
    return STYLE_HI[String(style).trim().toLowerCase()] || style;
  };
  const form = Array.isArray(player.recentForm) && player.recentForm.length
    ? player.recentForm
    : [player.recentPointsAvg || 42, (player.recentPointsAvg || 42) - 8, (player.recentPointsAvg || 42) + 10];
  const maxForm = Math.max(10, ...form);

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white rounded-t-3xl sm:rounded-3xl max-w-md w-full shadow-2xl overflow-hidden animate-slideUp">
        {/* Top Navy Hero */}
        <div className="bg-gradient-to-br from-[#071321] to-[#0D2E4A] text-white p-5 relative">
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 p-1.5 rounded-xl bg-white/10 hover:bg-white/20"
            aria-label={tx("Close", "बंद करें")}
          >
            <X className="h-4 w-4" />
          </button>

          <div className="flex items-center gap-4">
            <PlayerAvatar
              name={player.name}
              avatarUrl={player.avatarUrl}
              teamShortName={player.teamShortName}
              size="lg"
              ringClass="border-[#00D97E]"
            />
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded bg-[#00B86B] px-1.5 py-0.5 text-[10px] font-black">
                  {player.teamShortName}
                </span>
                <span className="rounded bg-white/15 px-1.5 py-0.5 text-[10px] font-bold">
                  {translateRole(player.category)}
                </span>
                {player.inPlayingXI && (
                  <span className="text-[10px] font-bold text-[#00D97E]">
                    {tx("● Playing XI", "● प्लेइंग XI")}
                  </span>
                )}
              </div>
              <h3 className="text-lg font-black mt-1">{player.name}</h3>
              <p className="text-[11px] text-slate-300">
                {player.battingStyle
                  ? translateStyle(player.battingStyle)
                  : tx("Batter", "बल्लेबाज़")}{" "}
                {player.bowlingStyle ? `• ${translateStyle(player.bowlingStyle)}` : ""}
              </p>
            </div>
          </div>
        </div>

        {/* Metrics Grid */}
        <div className="p-5 space-y-4">
          <div className="grid grid-cols-4 gap-2 text-center">
            <div className="rounded-xl bg-slate-50 border border-slate-100 p-2.5">
              <p className="text-[10px] font-bold text-slate-400">{tx("CREDITS", "क्रेडिट्स")}</p>
              <p className="text-base font-black text-[#071B2D]">{Number(player.credits).toFixed(1)}</p>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-100 p-2.5">
              <p className="text-[10px] font-bold text-slate-400">{tx("SEL BY", "चयन %")}</p>
              <p className="text-base font-black text-[#071B2D]">{player.selectionPercent || 0}%</p>
            </div>
            <div className="rounded-xl bg-amber-50 border border-amber-100 p-2.5">
              <p className="text-[10px] font-bold text-amber-700">{tx("% C BY", "% कप्तान (C)")}</p>
              <p className="text-base font-black text-amber-800">{player.captainPercent || 0}%</p>
            </div>
            <div className="rounded-xl bg-emerald-50 border border-emerald-100 p-2.5">
              <p className="text-[10px] font-bold text-emerald-700">{tx("% VC BY", "% उप-कप्तान")}</p>
              <p className="text-base font-black text-emerald-800">{player.viceCaptainPercent || 0}%</p>
            </div>
          </div>

          {/* Recent 3-Match Fantasy Form Bars */}
          <div className="rounded-2xl border border-slate-200 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-black text-[#071B2D] flex items-center gap-1.5">
                <TrendingUp className="h-3.5 w-3.5 text-[#00B86B]" />{" "}
                {tx("Recent 3 Matches Fantasy Pts", "पिछले 3 मैचों के फ़ैंटेसी अंक")}
              </span>
              <span className="text-[11px] font-bold text-[#009656]">
                {tx("Avg:", "औसत:")} {player.recentPointsAvg || 0} {tx("pts", "अंक")}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-3 items-end h-20 pt-2">
              {form.slice(0, 3).map((pts, idx) => {
                const hPct = Math.max(18, Math.round((pts / maxForm) * 100));
                return (
                  <div key={idx} className="flex flex-col items-center justify-end h-full gap-1">
                    <span className="text-[10px] font-black text-[#071B2D]">{pts}</span>
                    <div
                      className="w-full max-w-[44px] rounded-t-lg bg-gradient-to-t from-[#071B2D] to-[#00B86B]"
                      style={{ height: `${hPct}%` }}
                    />
                    <span className="text-[9px] font-bold text-slate-400">
                      {tx(`Match ${idx + 1}`, `मैच ${idx + 1}`)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {onToggle && (
            <button
              type="button"
              disabled={!selected && Boolean(disabledReason)}
              onClick={() => {
                onToggle(player._id);
                onClose();
              }}
              className={`w-full py-3 rounded-xl text-xs font-black inline-flex items-center justify-center gap-1.5 transition ${
                selected
                  ? "bg-rose-50 text-rose-600 border border-rose-200 hover:bg-rose-100"
                  : "cm-btn-primary"
              }`}
            >
              {selected ? (
                <>
                  <Minus className="h-4 w-4" />{" "}
                  {tx("Remove from Fantasy XI", "फ़ैंटेसी XI से हटाएं")}
                </>
              ) : disabledReason ? (
                disabledReason
              ) : (
                <>
                  <Plus className="h-4 w-4" />{" "}
                  {tx(
                    `Add to Fantasy XI (${player.credits} Cr)`,
                    `फ़ैंटेसी XI में जोड़ें (${player.credits} क्रेडिट)`
                  )}
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
