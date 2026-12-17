"use client";

import Link from "next/link";
import PlayerAvatar from "@/components/common/PlayerAvatar";
import { useLang } from "@/components/common/LangProvider";
import { Eye, Edit3, Copy, Trash2, ShieldPlus, Sparkles, Share2, ArrowLeftRight, AlertTriangle } from "lucide-react";

/**
 * Dream11-inspired Green Cricket Ground Fantasy Team Card.
 * Displays real face portraits for Captain (2x) and Vice-Captain (1.5x),
 * team split counts, role counts (WK/BAT/AR/BOWL), Backups count, Auto-Swaps,
 * Guru Team publish toggle, and Share button.
 */
export default function GreenPitchTeamCard({
  team,
  players = [],
  team1Short = "T1",
  team2Short = "T2",
  matchLabel = "",
  editable = false,
  lineupsAnnounced = false,
  onPreview,
  onClone,
  onDelete,
  onEditBackups,
  onToggleGuru,
  onShare,
}) {
  const { tx, translateRole } = useLang();
  const cap = players.find((p) => String(p._id) === String(team.effectiveCaptainId || team.captainId));
  const vc = players.find((p) => String(p._id) === String(team.effectiveViceCaptainId || team.viceCaptainId));
  const autoSubs = team.appliedSubstitutions || [];
  const notPlayingCount =
    lineupsAnnounced && autoSubs.length === 0
      ? players.filter((p) => !p.inPlayingXI && !p.isImpactPlayer).length
      : 0;

  const counts = { WK: 0, BAT: 0, AR: 0, BOWL: 0 };
  let t1Count = 0;
  let t2Count = 0;
  for (const p of players) {
    if (p.category in counts) counts[p.category]++;
    if (p.teamShortName === team1Short) t1Count++;
    else t2Count++;
  }

  const backupsCount = (team.backupIds || []).length;

  return (
    <div
      className="rounded-3xl overflow-hidden shadow-cardHover border border-emerald-700/40 text-white"
      style={{
        backgroundImage:
          "repeating-linear-gradient(90deg, #136B36 0px, #136B36 28px, #177B3F 28px, #177B3F 56px)",
      }}
    >
      {/* Top Translucent Navy Header */}
      <div className="px-4 py-2.5 bg-[#071B2D]/85 backdrop-blur-sm flex items-center justify-between gap-2 border-b border-white/10">
        <div className="min-w-0">
          {matchLabel && (
            <p className="text-[10px] font-bold text-[#00D97E] uppercase truncate">{matchLabel}</p>
          )}
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-black truncate">{team.teamName}</h3>
            {team.inningsMode === "SECOND_INNINGS" && (
              <span className="rounded bg-[#FFB020] text-[#071B2D] px-1.5 py-0.5 text-[9px] font-black shrink-0">
                {tx("2ND INN", "दूसरी पारी")}
              </span>
            )}
            {Number(team.totalPoints || 0) > 0 && (
              <span className="rounded-full bg-[#00B86B] px-2 py-0.5 text-[10px] font-black">
                {team.totalPoints} {tx("pts", "अंक")}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {onPreview && (
            <button
              type="button"
              onClick={onPreview}
              className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 transition"
              title={tx("Full Pitch Preview", "पूरा पिच प्रीव्यू")}
            >
              <Eye className="h-3.5 w-3.5" />
            </button>
          )}
          {onShare && (
            <button
              type="button"
              onClick={onShare}
              className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 transition"
              title={tx("Share Team", "टीम शेयर करें")}
            >
              <Share2 className="h-3.5 w-3.5" />
            </button>
          )}
          {onToggleGuru && (
            <button
              type="button"
              onClick={onToggleGuru}
              className={`p-1.5 rounded-lg transition ${
                team.isGuru
                  ? "bg-amber-400 text-[#071B2D]"
                  : "bg-white/15 hover:bg-white/25 text-white"
              }`}
              title={
                team.isGuru
                  ? tx(
                      "Published as Guru Team (Click to unpublish)",
                      "गुरु टीम के रूप में प्रकाशित (हटाने के लिए क्लिक करें)"
                    )
                  : tx("Publish as Guru Team", "गुरु टीम के रूप में प्रकाशित करें")
              }
            >
              <Sparkles className="h-3.5 w-3.5" />
            </button>
          )}
          {editable && (
            <>
              <Link
                href={`/create-team/${team.matchId}?teamId=${team._id}`}
                className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 transition"
                title={tx("Edit XI", "XI एडिट करें")}
              >
                <Edit3 className="h-3.5 w-3.5" />
              </Link>
              {onClone && (
                <button
                  type="button"
                  onClick={onClone}
                  className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 transition"
                  title={tx("Clone Team", "टीम क्लोन करें")}
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
              )}
              {onDelete && (
                <button
                  type="button"
                  onClick={onDelete}
                  className="p-1.5 rounded-lg bg-rose-500/30 hover:bg-rose-500/50 text-rose-100 transition"
                  title={tx("Delete Team", "टीम हटाएं")}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Center Pitch Showcase: Team Split + Captain & Vice-Captain Portraits */}
      <div
        onClick={onPreview}
        className="px-4 py-4 grid grid-cols-12 items-center gap-2 cursor-pointer relative"
      >
        {/* Team Split Box */}
        <div className="col-span-4 flex items-center justify-center gap-3 bg-black/20 rounded-2xl py-2.5 px-2 border border-white/10">
          <div className="text-center">
            <p className="text-[10px] font-bold text-emerald-100">{team1Short}</p>
            <p className="text-xl font-black tabular-nums leading-tight">{t1Count}</p>
          </div>
          <span className="text-white/40 font-black">:</span>
          <div className="text-center">
            <p className="text-[10px] font-bold text-emerald-100">{team2Short}</p>
            <p className="text-xl font-black tabular-nums leading-tight">{t2Count}</p>
          </div>
        </div>

        {/* Captain Portrait */}
        <div className="col-span-4 flex flex-col items-center relative">
          <span className="absolute -top-1 right-2 z-10 h-5 w-5 rounded-full bg-[#FFB020] text-[#071B2D] font-black text-[10px] flex items-center justify-center shadow ring-2 ring-white">
            C
          </span>
          <PlayerAvatar
            name={cap?.name || "C"}
            avatarUrl={cap?.avatarUrl}
            teamShortName={cap?.teamShortName}
            size="lg"
            ringClass="border-[#FFB020]"
          />
          <span className="mt-1.5 px-2 py-0.5 rounded bg-[#071B2D] text-[10px] font-extrabold max-w-full truncate shadow">
            {cap?.shortName || cap?.name || tx("Captain", "कप्तान")}
          </span>
        </div>

        {/* Vice-Captain Portrait */}
        <div className="col-span-4 flex flex-col items-center relative">
          <span className="absolute -top-1 right-2 z-10 h-5 w-5 rounded-full bg-white text-[#071B2D] font-black text-[9px] flex items-center justify-center shadow ring-2 ring-[#071B2D]">
            VC
          </span>
          <PlayerAvatar
            name={vc?.name || "VC"}
            avatarUrl={vc?.avatarUrl}
            teamShortName={vc?.teamShortName}
            size="lg"
            ringClass="border-white"
          />
          <span className="mt-1.5 px-2 py-0.5 rounded bg-white text-[#071B2D] text-[10px] font-extrabold max-w-full truncate shadow">
            {vc?.shortName || vc?.name || tx("Vice-Cap", "उप-कप्तान")}
          </span>
        </div>
      </div>

      {/* Dream11 "Players Not Playing — 1-Tap Fix" Red Alert */}
      {notPlayingCount > 0 && editable && (
        <Link
          href={`/create-team/${team.matchId}?teamId=${team._id}&fixUnannounced=1`}
          className="px-4 py-2 bg-rose-600/95 hover:bg-rose-700 border-t border-rose-400/40 text-[11px] font-black text-white flex items-center justify-between gap-2 transition"
        >
          <span className="inline-flex items-center gap-1.5">
            <AlertTriangle className="h-3.5 w-3.5 text-amber-300 shrink-0" />
            {tx(
              `${notPlayingCount} player${notPlayingCount > 1 ? "s" : ""} NOT in Playing XI!`,
              `${notPlayingCount} खिलाड़ी प्लेइंग XI में नहीं हैं!`
            )}
          </span>
          <span className="underline">{tx("1-Tap Fix →", "1-टैप में सुधारें →")}</span>
        </Link>
      )}

      {/* Auto-Substituted Backup Banner (if B1-B4 auto-swap fired!) */}
      {autoSubs.length > 0 && (
        <div className="px-4 py-2 bg-amber-400/20 border-t border-amber-300/30 text-[10px] font-bold text-amber-100 flex flex-wrap items-center gap-1.5">
          <ArrowLeftRight className="h-3 w-3 text-[#FFB020] shrink-0" />
          <span>{tx("Auto-Subbed:", "ऑटो-स्वैप:")}</span>
          {autoSubs.map((s, i) => (
            <span key={i} className="rounded bg-[#071B2D]/70 px-1.5 py-0.5 text-white">
              {s.slot} {s.inPlayerName} ↔ {s.outPlayerName}
            </span>
          ))}
        </div>
      )}

      {/* Bottom Role Breakdown + Backups Strip */}
      <div className="px-4 py-2.5 bg-[#071B2D]/90 flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold border-t border-white/10">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-slate-200">
          <span>
            {translateRole("WK")} <strong className="text-white">{counts.WK}</strong>
          </span>
          <span>
            {translateRole("BAT")} <strong className="text-white">{counts.BAT}</strong>
          </span>
          <span>
            {translateRole("AR")} <strong className="text-white">{counts.AR}</strong>
          </span>
          <span>
            {translateRole("BOWL")} <strong className="text-white">{counts.BOWL}</strong>
          </span>
        </div>

        {editable && onEditBackups ? (
          <button
            type="button"
            onClick={onEditBackups}
            className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-400/50 hover:bg-emerald-500/30 px-2.5 py-0.5 text-[10px] font-black text-[#00D97E] transition"
          >
            <ShieldPlus className="h-3 w-3" />
            {backupsCount > 0
              ? tx(`Backups (${backupsCount}/4)`, `बैकअप (${backupsCount}/4)`)
              : tx("+ Add Backups", "+ बैकअप जोड़ें")}
          </button>
        ) : (
          <span className="text-[10px] text-slate-400">
            {backupsCount > 0
              ? tx(`${backupsCount} Backups`, `${backupsCount} बैकअप`)
              : `${team.creditsUsed} ${tx("Cr", "क्रेडिट")}`}
          </span>
        )}
      </div>
    </div>
  );
}
