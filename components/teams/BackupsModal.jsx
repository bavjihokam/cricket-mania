"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import PlayerAvatar from "@/components/common/PlayerAvatar";
import { saveTeamBackupsAction } from "@/app/actions/teams";
import { useUIStore } from "@/stores/useUIStore";
import { useLang } from "@/components/common/LangProvider";
import { X, Loader2, ShieldPlus, Plus, Minus } from "lucide-react";

/**
 * Dream11-style 4 Priority Backup Players Selector (B1, B2, B3, B4).
 * Lets users designate up to 4 non-XI match players as ordered substitutes
 * in case an unannounced player misses the official Playing XI.
 */
export default function BackupsModal({ open, onClose, team, allMatchPlayers = [] }) {
  const router = useRouter();
  const addToast = useUIStore((s) => s.addToast);
  const { isHi, tx, translateRole } = useLang();
  const [selected, setSelected] = useState(team?.backupIds || []);
  const [saving, setSaving] = useState(false);

  if (!open || !team) return null;

  const mainSet = new Set((team.playerIds || []).map(String));
  const candidates = allMatchPlayers.filter((p) => !mainSet.has(String(p._id)));

  function toggleBackup(pid) {
    if (selected.includes(pid)) {
      setSelected(selected.filter((id) => id !== pid));
    } else if (selected.length < 4) {
      setSelected([...selected, pid]);
    } else {
      addToast(
        tx(
          "Maximum 4 priority backups (B1–B4) allowed.",
          "अधिकतम 4 प्राथमिकता वाले बैकअप (B1–B4) चुने जा सकते हैं।"
        ),
        "info"
      );
    }
  }

  async function handleSave() {
    setSaving(true);
    try {
      const res = await saveTeamBackupsAction({
        teamId: team._id,
        backupIds: selected,
      });
      addToast(
        res.ok
          ? isHi
            ? `${selected.length} प्राथमिकता वाले बैकअप खिलाड़ी सेव हो गए!`
            : res.message
          : res.error || tx("Failed to save backups.", "बैकअप सेव नहीं हो सके।"),
        res.ok ? "success" : "error"
      );
      if (res.ok) {
        onClose();
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  const playerMap = new Map(allMatchPlayers.map((p) => [String(p._id), p]));

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6">
      <div className="bg-white rounded-3xl max-w-lg w-full max-h-[88vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="bg-[#071B2D] text-white px-5 py-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-[#00D97E] flex items-center gap-1">
              <ShieldPlus className="h-3.5 w-3.5" />{" "}
              {tx("Priority Substitutes (Dream11 Backups)", "प्राथमिकता सब्स्टीट्यूट (Dream11 बैकअप)")}
            </p>
            <h3 className="text-base font-black">
              {team.teamName} — {tx("Backups", "बैकअप")} ({selected.length}/4)
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20"
            aria-label={tx("Close", "बंद करें")}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 4 Priority Slots B1–B4 */}
        <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 grid grid-cols-4 gap-2">
          {[0, 1, 2, 3].map((idx) => {
            const pid = selected[idx];
            const pl = pid ? playerMap.get(pid) : null;
            return (
              <div
                key={idx}
                onClick={() => pid && toggleBackup(pid)}
                className={`rounded-xl border p-2 text-center transition ${
                  pl
                    ? "bg-emerald-50 border-emerald-300 cursor-pointer"
                    : "bg-white border-dashed border-slate-300"
                }`}
              >
                <span className="text-[10px] font-black text-[#009656]">B{idx + 1}</span>
                {pl ? (
                  <div className="mt-1 flex flex-col items-center">
                    <PlayerAvatar name={pl.name} avatarUrl={pl.avatarUrl} teamShortName={pl.teamShortName} size="sm" />
                    <p className="text-[10px] font-bold text-[#071B2D] truncate w-full mt-1">
                      {pl.shortName}
                    </p>
                  </div>
                ) : (
                  <p className="text-[10px] text-slate-400 mt-3 mb-2">{tx("Empty", "खाली")}</p>
                )}
              </div>
            );
          })}
        </div>

        {/* Available Match Squad Players */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
          {candidates.map((p) => {
            const idx = selected.indexOf(p._id);
            const picked = idx !== -1;
            return (
              <div
                key={p._id}
                onClick={() => toggleBackup(p._id)}
                className={`px-4 py-2.5 flex items-center justify-between gap-3 cursor-pointer transition ${
                  picked ? "bg-emerald-50/70" : "hover:bg-slate-50"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <PlayerAvatar name={p.name} avatarUrl={p.avatarUrl} teamShortName={p.teamShortName} size="sm" />
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-[#071B2D] truncate">{p.name}</p>
                    <p className="text-[10px] text-slate-500">
                      {p.teamShortName} • {translateRole(p.category)} • {p.credits}{" "}
                      {tx("Cr", "क्रेडिट")} {p.inPlayingXI ? tx("• Playing XI", "• प्लेइंग XI") : ""}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {picked && (
                    <span className="rounded-full bg-[#071B2D] text-[#00D97E] px-2 py-0.5 text-[10px] font-black">
                      B{idx + 1}
                    </span>
                  )}
                  <span
                    className={`h-7 w-7 rounded-full flex items-center justify-center ${
                      picked ? "bg-rose-100 text-rose-600" : "bg-emerald-100 text-emerald-700"
                    }`}
                  >
                    {picked ? <Minus className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
          <p className="text-[11px] text-slate-500">
            {tx("Auto-subs in priority order B1 → B4", "प्राथमिकता क्रम B1 → B4 में ऑटो-स्वैप होगा")}
          </p>
          <button onClick={handleSave} disabled={saving} className="cm-btn-primary text-xs">
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {tx("Save Backups", "बैकअप सेव करें")}
          </button>
        </div>
      </div>
    </div>
  );
}
