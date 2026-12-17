"use client";

import { useState } from "react";
import Link from "next/link";
import { MapPin, Trophy, Sparkles, ArrowRight, CheckCircle2, Bell, BellRing } from "lucide-react";
import CountdownBadge from "@/components/common/CountdownBadge";
import { toggleMatchReminderAction } from "@/app/actions/dream11";
import { useUIStore } from "@/stores/useUIStore";
import { useLang } from "@/components/common/LangProvider";

export default function MatchCard({ match, publicPreview = false, initialReminded = false }) {
  const addToast = useUIStore((s) => s.addToast);
  const { isHi, t, tx, translateStatus } = useLang();
  const [reminded, setReminded] = useState(Boolean(initialReminded));
  const [toggling, setToggling] = useState(false);

  async function handleReminderClick(e) {
    e.preventDefault();
    e.stopPropagation();
    if (publicPreview || toggling) return;
    setToggling(true);
    try {
      const res = await toggleMatchReminderAction({ matchId: match._id });
      if (res.ok) {
        setReminded(res.reminded);
        addToast(
          isHi
            ? res.reminded
              ? "लाइनअप घोषित होने का रिमाइंडर सेट हो गया!"
              : "मैच रिमाइंडर हटा दिया गया।"
            : res.message,
          "success"
        );
      } else {
        addToast(res.error || tx("Could not set reminder", "रिमाइंडर सेट नहीं हो सका"), "error");
      }
    } finally {
      setToggling(false);
    }
  }
  const status = match.status || "UPCOMING";
  const isLive = status === "LIVE";
  const isCompleted = status === "COMPLETED";
  const isUpcoming = status === "UPCOMING";
  const deadlineLocked =
    isUpcoming && match.deadlineAt && new Date(match.deadlineAt).getTime() <= Date.now();

  const targetHref = publicPreview ? "/register" : `/match/${match._id}`;
  const contestsHref = publicPreview ? "/register" : `/contests/${match._id}`;

  const t1Color = match.team1?.primaryColor || "#071B2D";
  const t2Color = match.team2?.primaryColor || "#00B86B";

  const locale = isHi ? "hi-IN" : "en-IN";
  const startDateObj = match.startTime ? new Date(match.startTime) : null;
  const startDateText = startDateObj
    ? startDateObj.toLocaleDateString(locale, { day: "2-digit", month: "short" })
    : tx("Schedule TBD", "समय जल्द घोषित");
  const startTimeText = startDateObj
    ? startDateObj.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit", hour12: true })
    : tx("Schedule TBD", "समय जल्द घोषित");

  return (
    <div className="cm-card-hover overflow-hidden flex flex-col relative">
      {/* Top Dream11-style Series + Lineups Out Bar */}
      <div className="px-3.5 py-2 bg-slate-50/95 border-b border-slate-100 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-[11px] font-extrabold text-slate-700 truncate">
            {match.tournament?.name || tx("Cricket Mania Series", "क्रिकेट मेनिया सीरीज़")}
          </span>
          <span className="shrink-0 rounded bg-[#071B2D] px-1.5 py-0.5 text-[9px] font-black text-white">
            {match.format || "T20"}
          </span>
          {match.isDemoData && <span className="cm-badge-demo shrink-0">{tx("Sample", "सैंपल")}</span>}
        </div>

        <div className="shrink-0 flex items-center gap-1.5">
          {!publicPreview && isUpcoming && !deadlineLocked && (
            <button
              type="button"
              onClick={handleReminderClick}
              disabled={toggling}
              title={
                reminded
                  ? tx("Reminder active for Lineups Out", "लाइनअप घोषित होने का रिमाइंडर सक्रिय है")
                  : tx("Set Lineups Out reminder", "लाइनअप घोषित होने का रिमाइंडर सेट करें")
              }
              className={`p-1 rounded-lg border transition ${
                reminded
                  ? "bg-amber-50 border-amber-300 text-amber-600"
                  : "bg-white border-slate-200 text-slate-400 hover:text-[#071B2D]"
              }`}
            >
              {reminded ? <BellRing className="h-3.5 w-3.5" /> : <Bell className="h-3.5 w-3.5" />}
            </button>
          )}
          {match.lineupsAnnounced && !isCompleted && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-400/50 px-2 py-0.5 text-[10px] font-black text-emerald-700">
              <CheckCircle2 className="h-3 w-3 text-[#00B86B]" />
              {tx("LINEUPS OUT", "लाइनअप घोषित")}
            </span>
          )}
          {isLive && (
            <span className="cm-badge-live">
              <span className="h-2 w-2 rounded-full bg-rose-500 animate-pulseDot" />
              {t("live")}
            </span>
          )}
          {isCompleted && <span className="cm-badge-completed">{t("completed")}</span>}
        </div>
      </div>

      {/* Main Matchup Body with Dream11 Side Team Accent Ribbons */}
      <Link href={targetHref} className="relative px-4 py-4 flex-1 block group overflow-hidden">
        {/* Colored Side Accent Ribbons */}
        <span
          className="absolute left-0 top-4 bottom-4 w-1 rounded-r-full opacity-85"
          style={{ backgroundColor: t1Color }}
        />
        <span
          className="absolute right-0 top-4 bottom-4 w-1 rounded-l-full opacity-85"
          style={{ backgroundColor: t2Color }}
        />

        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2.5">
          {/* Team 1 */}
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={match.team1?.logoUrl || "/images/teams/default.svg"}
              alt={match.team1?.name || tx("Team 1", "टीम 1")}
              className="h-11 w-11 rounded-full shrink-0 shadow-sm ring-2 ring-slate-100"
            />
            <div className="min-w-0">
              <p className="text-sm font-black text-[#071B2D] group-hover:text-[#00B86B] transition">
                {match.team1?.shortName || match.team1Short}
              </p>
              <p className="text-[11px] text-slate-500 truncate">{match.team1?.name}</p>
              {(isLive || isCompleted) && match.liveScore?.team1Score && (
                <p className="text-xs font-black text-[#071B2D] mt-0.5 tabular-nums">
                  {match.liveScore.team1Score}{" "}
                  <span className="text-[10px] font-medium text-slate-500">
                    ({match.liveScore.team1Overs})
                  </span>
                </p>
              )}
            </div>
          </div>

          {/* Center Countdown / VS */}
          <div className="flex flex-col items-center px-1 text-center">
            {isUpcoming ? (
              deadlineLocked ? (
                <span className="cm-badge-completed text-[10px]">{translateStatus("LOCKED")}</span>
              ) : (
                <>
                  <CountdownBadge targetDate={match.startTime} compact />
                  <span className="text-[10px] text-slate-400 font-semibold mt-0.5">
                    {startTimeText}
                  </span>
                </>
              )
            ) : (
              <span className="text-[11px] font-black uppercase tracking-widest text-slate-400">
                VS
              </span>
            )}
            {match.isFeatured && !isCompleted && (
              <span className="mt-1 inline-flex items-center gap-0.5 text-[9px] font-black text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded-full">
                <Sparkles className="h-2.5 w-2.5" /> {tx("HOT", "हॉट")}
              </span>
            )}
          </div>

          {/* Team 2 */}
          <div className="flex items-center justify-end gap-2.5 min-w-0 text-right">
            <div className="min-w-0">
              <p className="text-sm font-black text-[#071B2D] group-hover:text-[#00B86B] transition">
                {match.team2?.shortName || match.team2Short}
              </p>
              <p className="text-[11px] text-slate-500 truncate">{match.team2?.name}</p>
              {(isLive || isCompleted) && match.liveScore?.team2Score && (
                <p className="text-xs font-black text-[#071B2D] mt-0.5 tabular-nums">
                  {match.liveScore.team2Score}{" "}
                  <span className="text-[10px] font-medium text-slate-500">
                    ({match.liveScore.team2Overs})
                  </span>
                </p>
              )}
            </div>
            <img
              src={match.team2?.logoUrl || "/images/teams/default.svg"}
              alt={match.team2?.name || tx("Team 2", "टीम 2")}
              className="h-11 w-11 rounded-full shrink-0 shadow-sm ring-2 ring-slate-100"
            />
          </div>
        </div>

        {/* Venue & Live Summary */}
        <div className="mt-3 pt-2 border-t border-dashed border-slate-200 flex items-center justify-between gap-2 text-[11px] text-slate-500">
          <span className="inline-flex items-center gap-1 truncate max-w-[70%]">
            <MapPin className="h-3 w-3 text-slate-400 shrink-0" />
            <span className="truncate">{match.venue || tx("International Venue", "अंतर्राष्ट्रीय स्टेडियम")}</span>
          </span>
          <span className="font-semibold text-slate-600 shrink-0">{startDateText}</span>
        </div>

        {(isLive || isCompleted) && match.liveScore?.summary && (
          <p className="mt-2 text-xs font-bold text-[#009656] bg-emerald-50/90 border border-emerald-200/60 rounded-lg px-2.5 py-1.5 truncate">
            {match.liveScore.summary}
          </p>
        )}
      </Link>

      {/* Bottom Dream11 MEGA Prize Strip */}
      <div className="px-3.5 py-2.5 bg-gradient-to-r from-amber-50/80 via-slate-50 to-slate-50 border-t border-slate-100 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs min-w-0">
          <span className="inline-flex items-center gap-1 rounded-md bg-amber-100/90 border border-amber-300/70 px-2 py-0.5 text-[10px] font-black text-amber-900 shrink-0">
            <Trophy className="h-3 w-3 text-amber-600" />
            {match.maxPrizePool > 0
              ? `${tx("MEGA", "मेगा")} ₹${Number(match.maxPrizePool).toLocaleString("en-IN")}`
              : tx("FREE PRACTICE", "फ़्री प्रैक्टिस")}
          </span>
          <span className="text-[11px] font-semibold text-slate-500 truncate">
            {match.contestCount || 0} {t("contests")}
          </span>
        </div>

        <Link
          href={contestsHref}
          className="inline-flex items-center gap-1 rounded-lg bg-[#00B86B] px-3 py-1.5 text-xs font-extrabold text-white hover:bg-[#009656] transition shrink-0"
        >
          {isLive ? tx("Live Center", "लाइव सेंटर") : isCompleted ? t("scorecard") : t("join")}
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
}
