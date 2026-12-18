"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useTeamBuilderStore } from "@/stores/useTeamBuilderStore";
import { useUIStore } from "@/stores/useUIStore";
import { useLang } from "@/components/common/LangProvider";
import { validateFantasyTeamComposition } from "@/models/index";
import { saveFantasyTeamAction } from "@/app/actions/teams";
import PitchPreviewModal from "@/components/teams/PitchPreviewModal";
import PlayerDetailModal from "@/components/teams/PlayerDetailModal";
import CountdownBadge from "@/components/common/CountdownBadge";
import PlayerAvatar from "@/components/common/PlayerAvatar";
import {
  Search,
  Eye,
  ArrowLeft,
  ArrowRight,
  Plus,
  Minus,
  CheckCircle2,
  AlertCircle,
  Loader2,
  RotateCcw,
  Star,
  Wand2,
  Info,
} from "lucide-react";

const CATEGORY_ORDER = [
  { key: "WK", label: "WK", full: "Wicket Keepers" },
  { key: "BAT", label: "BAT", full: "Batters" },
  { key: "AR", label: "AR", full: "All-Rounders" },
  { key: "BOWL", label: "BOWL", full: "Bowlers" },
];

export default function TeamBuilderClient({
  match,
  players,
  teamRules,
  existingTeam = null,
  nextTeamNumber = 1,
  deadlinePassed = false,
  autoJoinContest = null,
  inningsMode = "FULL_MATCH",
  fixUnannounced = false,
}) {
  const router = useRouter();
  const addToast = useUIStore((s) => s.addToast);
  const { isHi, t, tx, translateRole } = useLang();
  const store = useTeamBuilderStore();

  const [saving, setSaving] = useState(false);
  const [fixBackupIds, setFixBackupIds] = useState(existingTeam?.backupIds || []);
  const [serverError, setServerError] = useState("");
  const [detailPlayer, setDetailPlayer] = useState(null);
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [capSort, setCapSort] = useState("c_desc"); // "c_desc" | "vc_desc" | "pts_desc"

  useEffect(() => {
    store.initBuilder({
      matchId: match._id,
      editingTeamId: existingTeam?._id || null,
      teamName: existingTeam?.teamName || tx(`Team ${nextTeamNumber}`, `टीम ${nextTeamNumber}`),
      selectedIds: existingTeam?.playerIds || [],
      captainId: existingTeam?.captainId || null,
      viceCaptainId: existingTeam?.viceCaptainId || null,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [match._id, existingTeam?._id]);

  const playerById = useMemo(
    () => new Map((players || []).map((p) => [p._id, p])),
    [players]
  );

  const selectedPlayers = useMemo(
    () => store.selectedIds.map((id) => playerById.get(id)).filter(Boolean),
    [store.selectedIds, playerById]
  );

  const compositionCheck = useMemo(
    () =>
      validateFantasyTeamComposition({
        selectedPlayers,
        captainId: store.captainId,
        viceCaptainId: store.viceCaptainId,
        teamRules,
        requireCaptains: false,
      }),
    [selectedPlayers, store.captainId, store.viceCaptainId, teamRules]
  );

  const fullValidation = useMemo(
    () =>
      validateFantasyTeamComposition({
        selectedPlayers,
        captainId: store.captainId,
        viceCaptainId: store.viceCaptainId,
        teamRules,
        requireCaptains: true,
      }),
    [selectedPlayers, store.captainId, store.viceCaptainId, teamRules]
  );

  const summary = compositionCheck.summary || {
    totalSelected: 0,
    totalRequired: teamRules.totalPlayers || 11,
    creditsUsed: 0,
    creditsRemaining: teamRules.maxCredits || 100,
    categoryCounts: { WK: 0, BAT: 0, AR: 0, BOWL: 0 },
    realTeamCounts: {},
  };

  const t1Count = summary.realTeamCounts[match.team1Id] || 0;
  const t2Count = summary.realTeamCounts[match.team2Id] || 0;
  const maxPerTeam = teamRules.maxPerRealTeam || 10;
  const maxPlayers = teamRules.totalPlayers || 11;

  function getAddDisabledReason(player) {
    if (deadlinePassed) return tx("Deadline passed", "डेडलाइन समाप्त");
    if (store.selectedIds.includes(player._id)) return null;
    if (selectedPlayers.length >= maxPlayers)
      return tx(`${maxPlayers} players selected`, `${maxPlayers} खिलाड़ी चुने जा चुके हैं`);
    if (player.credits > summary.creditsRemaining + 0.001)
      return tx("Insufficient credits", "क्रेडिट्स कम हैं");
    const rtCount = summary.realTeamCounts[player.realTeamId] || 0;
    if (rtCount >= maxPerTeam)
      return tx(
        `Max ${maxPerTeam} from ${player.teamShortName}`,
        `${player.teamShortName} से अधिकतम ${maxPerTeam}`
      );

    const catRule = teamRules.categories[player.category];
    const currentCatCount = summary.categoryCounts[player.category] || 0;
    if (catRule && currentCatCount >= catRule.max) {
      return tx(
        `Max ${catRule.max} ${player.category} reached`,
        `अधिकतम ${catRule.max} ${translateRole(player.category)} पूरे हो गए`
      );
    }

    const slotsLeftAfterAdd = maxPlayers - (selectedPlayers.length + 1);
    let minNeededForOthers = 0;
    for (const [cat, rule] of Object.entries(teamRules.categories)) {
      const nextCount = (summary.categoryCounts[cat] || 0) + (cat === player.category ? 1 : 0);
      if (nextCount < rule.min) {
        minNeededForOthers += rule.min - nextCount;
      }
    }
    if (minNeededForOthers > slotsLeftAfterAdd) {
      return tx("Leave slot for required role", "ज़रूरी भूमिका के लिए जगह छोड़ें");
    }
    return null;
  }

  const filteredPlayers = useMemo(() => {
    const q = store.searchQuery.trim().toLowerCase();
    const list = (players || []).filter((p) => {
      if (p.category !== store.activeCategory) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.teamShortName || "").toLowerCase().includes(q)
      );
    });

    const sorted = [...list];
    if (store.sortBy === "credits_desc") sorted.sort((a, b) => b.credits - a.credits);
    else if (store.sortBy === "credits_asc") sorted.sort((a, b) => a.credits - b.credits);
    else if (store.sortBy === "selection_desc")
      sorted.sort((a, b) => (b.selectionPercent || 0) - (a.selectionPercent || 0));
    else if (store.sortBy === "points_desc")
      sorted.sort((a, b) => (b.recentPointsAvg || 0) - (a.recentPointsAvg || 0));
    return sorted;
  }, [players, store.activeCategory, store.searchQuery, store.sortBy]);

  // Group into Announced XI vs Unannounced if lineups are announced
  const announcedPlayers = match.lineupsAnnounced
    ? filteredPlayers.filter((p) => p.inPlayingXI)
    : filteredPlayers;
  const unannouncedPlayers = match.lineupsAnnounced
    ? filteredPlayers.filter((p) => !p.inPlayingXI)
    : [];

  const sortedForCaptains = useMemo(() => {
    const list = [...selectedPlayers];
    if (capSort === "c_desc") list.sort((a, b) => (b.captainPercent || 0) - (a.captainPercent || 0));
    else if (capSort === "vc_desc")
      list.sort((a, b) => (b.viceCaptainPercent || 0) - (a.viceCaptainPercent || 0));
    else list.sort((a, b) => (b.recentPointsAvg || 0) - (a.recentPointsAvg || 0));
    return list;
  }, [selectedPlayers, capSort]);

  function handleAutoPickBalanced(strategy = "BALANCED") {
    if (deadlinePassed || !players?.length) return;
    const maxCr = Number(teamRules.maxCredits || 100);
    const maxRt = Number(teamRules.maxPerRealTeam || 10);
    const totalNeed = Number(teamRules.totalPlayers || 11);
    const cats = teamRules.categories || {};
    const pacePct = Number(match.venueStats?.paceWicketsPct ?? 55);

    const scorePlayer = (p) => {
      const sel = Number(p.selectionPercent || 40);
      const pts = Number(p.recentPointsAvg || 42);
      const xiBoost = p.inPlayingXI ? 1000 : p.isImpactPlayer ? 400 : 0;

      if (strategy === "SAFE") {
        return xiBoost + sel * 2.2 + pts * 0.8;
      }
      if (strategy === "GL_RISK") {
        const diffBoost = sel < 45 ? (55 - sel) * 2.4 : 0;
        return xiBoost + diffBoost + pts * 1.4 + Math.random() * 22;
      }
      const isBowlStylePace =
        String(p.bowlingStyle || "").toLowerCase().includes("fast") ||
        String(p.bowlingStyle || "").toLowerCase().includes("medium");
      const pitchBonus =
        pacePct >= 55 && p.category === "BOWL" && isBowlStylePace
          ? 28
          : pacePct < 55 && (p.category === "AR" || !isBowlStylePace)
          ? 25
          : 12;
      return xiBoost + sel * 1.1 + pts * 1.3 + pitchBonus;
    };

    const pool = [...players].sort((a, b) => scorePlayer(b) - scorePlayer(a));

    const picked = [];
    const pickedIds = new Set();
    const rtCounts = {};
    const catCounts = { WK: 0, BAT: 0, AR: 0, BOWL: 0 };
    let usedCr = 0;

    const canPick = (p, remainingAfter) => {
      if (pickedIds.has(p._id)) return false;
      if ((rtCounts[p.realTeamId] || 0) >= maxRt) return false;
      const catMax = cats[p.category]?.max ?? 8;
      if ((catCounts[p.category] || 0) >= catMax) return false;
      const minReserve = remainingAfter * 6.5;
      if (usedCr + Number(p.credits) + minReserve > maxCr + 0.001) return false;
      return true;
    };

    const addPlayer = (p) => {
      picked.push(p);
      pickedIds.add(p._id);
      rtCounts[p.realTeamId] = (rtCounts[p.realTeamId] || 0) + 1;
      catCounts[p.category] = (catCounts[p.category] || 0) + 1;
      usedCr = Math.round((usedCr + Number(p.credits)) * 10) / 10;
    };

    for (const catKey of ["WK", "AR", "BAT", "BOWL"]) {
      const minReq = cats[catKey]?.min ?? 1;
      const catPool = pool.filter((p) => p.category === catKey);
      for (const p of catPool) {
        if (catCounts[catKey] >= minReq) break;
        const rem = totalNeed - (picked.length + 1);
        if (canPick(p, rem)) addPlayer(p);
      }
    }

    for (const p of pool) {
      if (picked.length >= totalNeed) break;
      const rem = totalNeed - (picked.length + 1);
      if (canPick(p, rem)) addPlayer(p);
    }

    if (picked.length === totalNeed) {
      const capOrder =
        strategy === "GL_RISK"
          ? [...picked].sort((a, b) => (b.recentPointsAvg || 0) - (a.recentPointsAvg || 0))
          : [...picked].sort((a, b) => (b.captainPercent || 0) - (a.captainPercent || 0));
      const cIdx = strategy === "GL_RISK" ? Math.min(2, capOrder.length - 1) : 0;
      const vcIdx = cIdx === 0 ? 1 : 0;

      store.initBuilder({
        matchId: match._id,
        editingTeamId: store.editingTeamId,
        teamName: store.teamName || tx(`Team ${nextTeamNumber}`, `टीम ${nextTeamNumber}`),
        selectedIds: picked.map((p) => p._id),
        captainId: capOrder[cIdx]?._id || picked[0]._id,
        viceCaptainId: capOrder[vcIdx]?._id || picked[1]._id,
      });
      setAiModalOpen(false);
      const labels = {
        SAFE: tx(
          "Safe H2H XI generated (Top-owned stars + Safe C/VC)!",
          "सेफ़ H2H XI तैयार है (टॉप स्टार खिलाड़ी + सुरक्षित C/VC)!"
        ),
        BALANCED: tx(
          "Pitch-Smart Balanced XI generated using venue Pace/Spin stats!",
          "पिच और पेस/स्पिन आँकड़ों के आधार पर बैलेंस्ड XI तैयार है!"
        ),
        GL_RISK: tx(
          "Grand League Differential XI generated with bold punt C/VC!",
          "ग्रैंड लीग डिफरेंशियल XI और बोल्ड C/VC तैयार है!"
        ),
      };
      addToast(
        labels[strategy] || tx("Smart 11-player XI generated!", "स्मार्ट 11 खिलाड़ियों की XI तैयार है!"),
        "success"
      );
    } else {
      addToast(
        tx(
          "Could not auto-fill a complete XI — pick players manually.",
          "पूरी XI ऑटो-फ़िल नहीं हो सकी — कृपया खिलाड़ी खुद चुनें।"
        ),
        "error"
      );
    }
  }

  const liveRequirementHint = useMemo(() => {
    if (deadlinePassed) {
      return tx(
        "Match deadline has passed — teams are locked.",
        "मैच की डेडलाइन समाप्त हो गई है — टीमें लॉक हैं।"
      );
    }
    if (compositionCheck.valid) {
      return tx(
        "✓ 11/11 Valid XI Ready! Tap Next to pick Captain & Vice-Captain.",
        "✓ 11/11 XI तैयार है! कप्तान और उप-कप्तान चुनने के लिए 'आगे' टैप करें।"
      );
    }
    const hints = [];
    const needTotal = maxPlayers - summary.totalSelected;
    if (needTotal > 0) {
      hints.push(
        tx(
          `Pick ${needTotal} more ${needTotal === 1 ? "player" : "players"}`,
          `${needTotal} और खिलाड़ी चुनें`
        )
      );
    }
    for (const cat of CATEGORY_ORDER) {
      const min = teamRules.categories[cat.key]?.min ?? 0;
      const have = summary.categoryCounts[cat.key] || 0;
      if (have < min) hints.push(`+${min - have} ${translateRole(cat.key)}`);
    }
    return hints.join(" • ");
  }, [deadlinePassed, compositionCheck.valid, maxPlayers, summary, teamRules, isHi, tx, translateRole]);

  const unannouncedSelected = useMemo(() => {
    if (!match.lineupsAnnounced) return [];
    return selectedPlayers.filter((p) => !p.inPlayingXI && !p.isImpactPlayer);
  }, [match.lineupsAnnounced, selectedPlayers]);

  function handleRemoveUnannounced() {
    if (unannouncedSelected.length === 0) return;
    for (const p of unannouncedSelected) {
      store.togglePlayer(p._id);
    }
    addToast(
      tx(
        `Removed ${unannouncedSelected.length} non-playing player(s). Pick replacements!`,
        `${unannouncedSelected.length} न खेलने वाले खिलाड़ी हटाए गए। उनकी जगह नए खिलाड़ी चुनें!`
      ),
      "info"
    );
  }

  // Dream11 "1-Tap Fix": replace every non-playing player with an available
  // Playing XI player (priority backups first), keeping category/credit rules.
  function handleFixUnannounced() {
    if (unannouncedSelected.length === 0) return;
    const playing = (players || []).filter((p) => p.inPlayingXI || p.isImpactPlayer);
    const nextSelected = [...store.selectedIds];
    const nextBackups = [...fixBackupIds];
    const changes = [];
    let nextCaptain = store.captainId;
    let nextVC = store.viceCaptainId;
    let credits = nextSelected.reduce((sum, id) => sum + Number(playerById.get(id)?.credits || 0), 0);

    for (const out of unannouncedSelected) {
      const outId = String(out._id);
      const idx = nextSelected.findIndex((id) => String(id) === outId);
      if (idx < 0) continue;

      const catMax = teamRules?.categories?.[out.category]?.max ?? 11;
      const catCount = nextSelected.filter((id) => String(id) !== outId && playerById.get(id)?.category === out.category).length;

      const pool = [
        ...nextBackups.map((id) => playerById.get(id)).filter(Boolean),
        ...playing.filter((p) => p.category === out.category),
        ...playing,
      ];
      const candidate = pool.find((p) => {
        const pid = String(p._id);
        if (nextSelected.some((id) => String(id) === pid)) return false;
        if (!(p.inPlayingXI || p.isImpactPlayer)) return false;
        if (catCount >= catMax && p.category === out.category) return false;
        return credits - Number(out.credits || 0) + Number(p.credits || 0) <= Number(teamRules?.totalCredits || 100);
      });
      if (!candidate) continue;

      const inId = String(candidate._id);
      nextSelected[idx] = candidate._id;
      credits = credits - Number(out.credits || 0) + Number(candidate.credits || 0);
      if (String(nextCaptain) === outId) nextCaptain = candidate._id;
      if (String(nextVC) === outId) nextVC = candidate._id;
      const bIdx = nextBackups.findIndex((id) => String(id) === inId);
      if (bIdx >= 0) nextBackups.splice(bIdx, 1);
      changes.push(`${out.shortName || out.name} → ${candidate.shortName || candidate.name}`);
    }

    if (changes.length === 0) {
      addToast(
        tx("No eligible Playing XI replacement available.", "प्लेइंग XI में कोई उपयुक्त विकल्प नहीं मिला।"),
        "error"
      );
      return;
    }

    store.initBuilder({
      matchId: match._id,
      editingTeamId: existingTeam?._id || null,
      teamName: store.teamName,
      selectedIds: nextSelected,
      captainId: nextCaptain,
      viceCaptainId: nextVC,
    });
    setFixBackupIds(nextBackups.filter((id) => !nextSelected.some((s) => String(s) === String(id))));
    addToast(
      tx(
        `Fixed ${changes.length} player(s): ${changes.join(", ")}. Review and save your XI.`,
        `${changes.length} खिलाड़ी बदल दिए गए: ${changes.join(", ")}। XI देख कर सेव करें।`
      ),
      "success"
    );
  }

  async function handleSaveTeam() {
    setServerError("");
    if (!fullValidation.valid) {
      if (!store.captainId) {
        setServerError(
          tx(
            "Select a Captain (2x) from your 11 chosen players.",
            "अपने 11 चुने हुए खिलाड़ियों में से एक कप्तान (2x) चुनें।"
          )
        );
      } else if (!store.viceCaptainId) {
        setServerError(
          tx(
            "Select a Vice-Captain (1.5x) from your 11 chosen players.",
            "अपने 11 चुने हुए खिलाड़ियों में से एक उप-कप्तान (1.5x) चुनें।"
          )
        );
      } else if (store.captainId === store.viceCaptainId) {
        setServerError(
          tx(
            "Captain and Vice-Captain must be two different players.",
            "कप्तान और उप-कप्तान दो अलग-अलग खिलाड़ी होने चाहिए।"
          )
        );
      } else {
        setServerError(fullValidation.errors[0]);
      }
      return;
    }
    setSaving(true);
    try {
      const res = await saveFantasyTeamAction({
        matchId: match._id,
        teamId: store.editingTeamId || "",
        teamName: store.teamName.trim() || tx(`Team ${nextTeamNumber}`, `टीम ${nextTeamNumber}`),
        inningsMode,
        playerIds: store.selectedIds,
        captainId: store.captainId,
        viceCaptainId: store.viceCaptainId,
        backupIds: fixBackupIds,
        autoJoinContestId: autoJoinContest?._id || "",
      });
      if (!res.ok) {
        setServerError(res.error || tx("Unable to save team.", "टीम सेव नहीं हो सकी।"));
        addToast(res.error || tx("Team save failed", "टीम सेव करने में त्रुटि"), "error");
        return;
      }
      if (res.autoJoin?.ok) {
        addToast(
          isHi
            ? `टीम सेव हो गई और “${autoJoinContest?.name || "कॉन्टेस्ट"}” में जॉइन भी हो गया!`
            : `Team saved and joined “${autoJoinContest?.name || "contest"}”!`,
          "success"
        );
        router.push(`/match/${match._id}?tab=contests`);
      } else {
        if (res.autoJoin?.error) addToast(res.autoJoin.error, "error");
        else
          addToast(
            isHi
              ? store.editingTeamId
                ? "फ़ैंटेसी टीम अपडेट हो गई!"
                : "फ़ैंटेसी टीम सेव हो गई! अब कॉन्टेस्ट जॉइन करें।"
              : res.message || "Fantasy team saved!",
            "success"
          );
        if (autoJoinContest?._id) {
          router.push(`/match/${match._id}?autoJoinContestId=${autoJoinContest._id}`);
        } else {
          router.push(`/match/${match._id}?tab=contests`);
        }
      }
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  const renderPlayerRow = (player) => {
    const selected = store.selectedIds.includes(player._id);
    const disabledReason = selected ? null : getAddDisabledReason(player);

    return (
      <div
        key={player._id}
        onClick={() => {
          if (selected || !disabledReason) store.togglePlayer(player._id);
        }}
        className={`px-3 sm:px-4 py-3 grid grid-cols-12 items-center gap-2 transition cursor-pointer ${
          selected
            ? "bg-emerald-50/75"
            : disabledReason
            ? "opacity-55 cursor-not-allowed bg-slate-50/40"
            : "hover:bg-slate-50"
        }`}
      >
        <div className="col-span-6 flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setDetailPlayer(player);
            }}
            className="relative shrink-0 group"
            title={tx("Tap to inspect player stats", "खिलाड़ी के आँकड़े देखने के लिए टैप करें")}
          >
            <PlayerAvatar
              name={player.name}
              avatarUrl={player.avatarUrl}
              teamShortName={player.teamShortName}
              size="md"
              ringClass={player.realTeamId === match.team1Id ? "border-[#00B86B]" : "border-slate-300"}
            />
            <span className="absolute -bottom-0.5 -right-0.5 h-4 w-4 rounded-full bg-white border border-slate-300 text-slate-600 flex items-center justify-center shadow-sm">
              <Info className="h-2.5 w-2.5" />
            </span>
          </button>

          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-extrabold text-[#071B2D] truncate">
              {player.name}
            </p>
            <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[10px]">
              <span className="font-bold px-1.5 rounded bg-slate-100 text-slate-700">
                {player.teamShortName}
              </span>
              <span className="text-slate-500">
                {tx("Sel", "चयन")} {player.selectionPercent || 0}%
              </span>
              {player.inPlayingXI ? (
                <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  {tx("Announced", "घोषित")}
                </span>
              ) : player.isImpactPlayer ? (
                <span className="inline-flex items-center gap-1 font-bold text-sky-600">
                  <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
                  {tx("Impact Sub", "इम्पैक्ट सब")}
                </span>
              ) : (
                match.lineupsAnnounced && (
                  <span className="inline-flex items-center gap-1 text-rose-600 font-bold">
                    <span className="h-1.5 w-1.5 rounded-full bg-rose-500" /> {tx("Not Playing", "नहीं खेल रहे")}
                  </span>
                )
              )}
            </div>
            {disabledReason && (
              <p className="text-[10px] text-rose-500 font-semibold mt-0.5">{disabledReason}</p>
            )}
          </div>
        </div>

        <div className="col-span-2 text-center">
          <p className="text-xs font-extrabold text-slate-700 tabular-nums">
            {player.recentPointsAvg || 0}
          </p>
        </div>

        <div className="col-span-2 text-center">
          <p className="text-xs sm:text-sm font-black text-[#071B2D] tabular-nums">
            {Number(player.credits).toFixed(1)}
          </p>
        </div>

        <div className="col-span-2 flex justify-end">
          <button
            type="button"
            disabled={!selected && Boolean(disabledReason)}
            onClick={(e) => {
              e.stopPropagation();
              store.togglePlayer(player._id);
            }}
            className={`h-8 w-8 rounded-full flex items-center justify-center transition ${
              selected
                ? "bg-rose-100 text-rose-600 hover:bg-rose-200"
                : "bg-emerald-100 text-emerald-700 hover:bg-[#00B86B] hover:text-white disabled:opacity-40"
            }`}
            aria-label={
              selected
                ? tx(`Remove ${player.name}`, `${player.name} को हटाएं`)
                : tx(`Add ${player.name}`, `${player.name} को जोड़ें`)
            }
          >
            {selected ? <Minus className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          </button>
        </div>
      </div>
    );
  };

  const activeCatBounds = teamRules.categories[store.activeCategory];

  return (
    <div className="space-y-4 pb-44">
      {/* Top Dream11 Dark Scoreboard Header */}
      <div className="rounded-3xl bg-[#071B2D] text-white p-4 sm:p-5 shadow-lg space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <Link
              href={`/match/${match._id}`}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 transition shrink-0"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <p className="text-sm font-black truncate">
                  {store.step === "SELECT"
                    ? existingTeam
                      ? tx("Edit Fantasy XI", "फ़ैंटेसी XI एडिट करें")
                      : tx("Create Fantasy XI", "फ़ैंटेसी XI बनाएं")
                    : tx("Choose Captain & Vice-Captain", "कप्तान और उप-कप्तान चुनें")}
                </p>
                {inningsMode === "SECOND_INNINGS" && (
                  <span className="rounded bg-[#FFB020] text-[#071B2D] px-1.5 py-0.5 text-[9px] font-black">
                    {tx("2ND INNINGS", "दूसरी पारी")}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-300 truncate">
                {tx(
                  `Max ${maxPerTeam} from 1 team • Min 1 per role • Tap photo for stats`,
                  `1 टीम से अधिकतम ${maxPerTeam} • हर भूमिका से कम से कम 1 • आँकड़ों के लिए फ़ोटो टैप करें`
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <CountdownBadge targetDate={match.startTime} compact />
            {!deadlinePassed && store.step === "SELECT" && (
              <button
                type="button"
                onClick={() => setAiModalOpen(true)}
                className="inline-flex items-center gap-1 rounded-xl bg-[#00B86B]/20 border border-[#00B86B]/50 hover:bg-[#00B86B]/30 px-2.5 py-1.5 text-[11px] font-bold text-[#00D97E] transition"
                title={tx(
                  "Smart AI Team Generator (Safe / Balanced / Grand League)",
                  "स्मार्ट AI टीम जेनरेटर (सेफ़ / बैलेंस्ड / ग्रैंड लीग)"
                )}
              >
                <Wand2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t("smartAiXi")}</span>
                <span className="sm:hidden">AI XI</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => store.clearSelection()}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white transition"
              title={tx("Reset", "रीसेट करें")}
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Team Counts + Credits Remaining */}
        <div className="grid grid-cols-3 gap-2 items-center bg-[#071321] rounded-2xl p-3 border border-slate-800">
          <div>
            <p className="text-[10px] uppercase tracking-wider text-slate-400">{t("players")}</p>
            <p className="text-lg font-black tabular-nums">
              <span className="text-[#00D97E]">{summary.totalSelected}</span>
              <span className="text-slate-400 text-xs">/{maxPlayers}</span>
            </p>
          </div>

          <div className="flex items-center justify-center gap-3">
            <div className="flex items-center gap-1.5">
              <img
                src={match.team1?.logoUrl || "/images/teams/default.svg"}
                alt={match.team1?.shortName}
                className="h-7 w-7 rounded-full"
              />
              <div>
                <p className="text-[10px] font-bold text-slate-400">{match.team1?.shortName}</p>
                <p className="text-sm font-black tabular-nums">{t1Count}</p>
              </div>
            </div>
            <span className="text-slate-600 font-bold">:</span>
            <div className="flex items-center gap-1.5">
              <div className="text-right">
                <p className="text-[10px] font-bold text-slate-400">{match.team2?.shortName}</p>
                <p className="text-sm font-black tabular-nums">{t2Count}</p>
              </div>
              <img
                src={match.team2?.logoUrl || "/images/teams/default.svg"}
                alt={match.team2?.shortName}
                className="h-7 w-7 rounded-full"
              />
            </div>
          </div>

          <div className="text-right">
            <p className="text-[10px] uppercase tracking-wider text-slate-400">{t("creditsLeft")}</p>
            <p
              className={`text-lg font-black tabular-nums ${
                summary.creditsRemaining < 8 ? "text-amber-400" : "text-white"
              }`}
            >
              {summary.creditsRemaining.toFixed(1)}
            </p>
          </div>
        </div>

        {/* Dream11 Iconic 11 Slanted Progress Segments */}
        <div className="space-y-1.5">
          <div className="grid grid-cols-11 gap-1 px-0.5">
            {Array.from({ length: maxPlayers }).map((_, idx) => {
              const filled = idx < summary.totalSelected;
              return (
                <div
                  key={idx}
                  className={`h-2.5 -skew-x-12 rounded-[2px] transition-all duration-200 ${
                    filled
                      ? "bg-gradient-to-r from-[#00B86B] to-[#00E58B] shadow-[0_0_8px_rgba(0,217,126,0.45)]"
                      : "bg-white/15"
                  }`}
                />
              );
            })}
          </div>
          {autoJoinContest && (
            <div className="rounded-xl bg-emerald-500/20 border border-emerald-400/40 px-3 py-1.5 text-[11px] font-bold text-[#00D97E] flex items-center justify-between gap-2">
              <span className="truncate">
                {tx(
                  `⚡ Auto-Join Active: Saving XI will join “${autoJoinContest.name}” (₹${autoJoinContest.entryCoins}) automatically`,
                  `⚡ ऑटो-जॉइन चालू: XI सेव करते ही “${autoJoinContest.name}” (₹${autoJoinContest.entryCoins}) में अपने आप जुड़ जाएगी`
                )}
              </span>
            </div>
          )}
          {unannouncedSelected.length > 0 && (
            <div className="rounded-xl bg-rose-500/20 border border-rose-400/50 px-3 py-2 text-[11px] font-bold text-rose-100 flex flex-wrap items-center justify-between gap-2">
              <span>
                {tx(
                  `⚠ ${unannouncedSelected.length} selected player(s) NOT in Playing XI${fixUnannounced ? " (Fix Mode)" : ""}`,
                  `⚠ चुने गए ${unannouncedSelected.length} खिलाड़ी प्लेइंग XI में नहीं हैं${fixUnannounced ? " (फ़िक्स मोड)" : ""}`
                )}
              </span>
              <button
                type="button"
                onClick={handleFixUnannounced}
                className="rounded-lg bg-rose-500 hover:bg-rose-600 text-white px-2.5 py-1 text-[10px] font-black"
              >
                {tx("1-Tap Fix (Replace)", "1-टैप में बदलें")}
              </button>
            </div>
          )}
        </div>

        {/* 11-Slot Progress Bar */}
        <div className="grid grid-cols-11 gap-1">
          {Array.from({ length: maxPlayers }).map((_, idx) => (
            <div
              key={idx}
              className={`h-2 rounded-full transition-all ${
                idx < summary.totalSelected ? "bg-[#00D97E]" : "bg-white/15"
              }`}
            />
          ))}
        </div>
      </div>

      {deadlinePassed && (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 text-xs text-rose-700 font-semibold flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {tx(
            "The team creation deadline has passed for this match. Teams are locked.",
            "इस मैच के लिए टीम बनाने की डेडलाइन समाप्त हो गई है। टीमें लॉक हैं।"
          )}
        </div>
      )}

      {serverError && (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 p-3.5 text-xs text-rose-700 font-semibold flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {serverError}
        </div>
      )}

      {/* STEP 1: PLAYER SELECTION */}
      {store.step === "SELECT" && (
        <>
          <div className="grid grid-cols-4 gap-2">
            {CATEGORY_ORDER.map((cat) => {
              const count = summary.categoryCounts[cat.key] || 0;
              const bounds = teamRules.categories[cat.key];
              const satisfied = count >= bounds.min && count <= bounds.max;
              const active = store.activeCategory === cat.key;
              return (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => store.setActiveCategory(cat.key)}
                  className={`rounded-2xl p-2.5 text-center border transition ${
                    active
                      ? "bg-[#071B2D] text-white border-[#071B2D] shadow-md"
                      : "bg-white text-[#071B2D] border-slate-200 hover:border-emerald-300"
                  }`}
                >
                  <p className="text-[11px] sm:text-xs font-black leading-tight">
                    {translateRole(cat.key)} ({count})
                  </p>
                  <p
                    className={`text-[10px] font-semibold mt-0.5 ${
                      active
                        ? satisfied
                          ? "text-[#00D97E]"
                          : "text-amber-300"
                        : satisfied
                        ? "text-emerald-600"
                        : "text-slate-400"
                    }`}
                  >
                    {bounds.min}–{bounds.max}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="cm-card p-3 flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center justify-between">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={store.searchQuery}
                onChange={(e) => store.setSearchQuery(e.target.value)}
                placeholder={tx(
                  `Search ${activeCatBounds?.label || "players"}...`,
                  `${translateRole(store.activeCategory)} खोजें...`
                )}
                className="cm-input pl-9 py-2 text-xs"
              />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold text-slate-500 shrink-0">
                {tx("Sort:", "क्रम:")}
              </span>
              <select
                value={store.sortBy}
                onChange={(e) => store.setSortBy(e.target.value)}
                className="cm-input py-2 text-xs font-semibold w-auto"
              >
                <option value="selection_desc">{tx("Selected By %", "चयन प्रतिशत (%)")}</option>
                <option value="credits_desc">{tx("Credits (High → Low)", "क्रेडिट्स (ज़्यादा → कम)")}</option>
                <option value="credits_asc">{tx("Credits (Low → High)", "क्रेडिट्स (कम → ज़्यादा)")}</option>
                <option value="points_desc">{tx("Recent Form Avg", "हालिया औसत अंक")}</option>
              </select>
            </div>
          </div>

          <div className="cm-card overflow-hidden divide-y divide-slate-100">
            <div className="px-4 py-2 bg-slate-50 grid grid-cols-12 text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
              <span className="col-span-6">
                {tx("Player (Tap photo for stats)", "खिलाड़ी (आँकड़ों के लिए फ़ोटो टैप करें)")}
              </span>
              <span className="col-span-2 text-center">{tx("Avg Pts", "औसत अंक")}</span>
              <span className="col-span-2 text-center">{tx("Credits", "क्रेडिट्स")}</span>
              <span className="col-span-2 text-right">{tx("Pick", "चुनें")}</span>
            </div>

            {match.lineupsAnnounced && (
              <div className="px-4 py-1.5 bg-emerald-50 text-[10px] font-black uppercase tracking-wider text-emerald-800">
                {tx(
                  `● Announced in Playing XI (${announcedPlayers.length})`,
                  `● प्लेइंग XI में घोषित (${announcedPlayers.length})`
                )}
              </div>
            )}
            {announcedPlayers.map(renderPlayerRow)}

            {unannouncedPlayers.length > 0 && (
              <>
                <div className="px-4 py-1.5 bg-slate-100 text-[10px] font-black uppercase tracking-wider text-slate-600">
                  {tx(
                    `○ Unannounced / Bench (${unannouncedPlayers.length})`,
                    `○ अघोषित / बेंच (${unannouncedPlayers.length})`
                  )}
                </div>
                {unannouncedPlayers.map(renderPlayerRow)}
              </>
            )}
          </div>
        </>
      )}

      {/* STEP 2: DREAM11 CAPTAIN & VICE-CAPTAIN WITH %C BY / %VC BY */}
      {store.step === "CAPTAIN" && (
        <div className="space-y-4">
          <div className="cm-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex-1">
              <label className="cm-label">{tx("Team Name", "टीम का नाम")}</label>
              <input
                type="text"
                maxLength={40}
                value={store.teamName}
                onChange={(e) => store.setTeamName(e.target.value)}
                placeholder={tx("My Winning XI", "मेरी विनिंग XI")}
                className="cm-input"
              />
            </div>
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-900">
              <p className="font-extrabold flex items-center gap-1">
                <Star className="h-3.5 w-3.5 text-amber-500" /> {tx("Captaincy Multipliers", "कप्तानी मल्टीप्लायर")}
              </p>
              <p className="mt-0.5">
                <strong>C</strong> = <strong>{teamRules.captainMultiplier || 2}x</strong> {tx("pts", "अंक")} •{" "}
                <strong>VC</strong> = <strong>{teamRules.viceCaptainMultiplier || 1.5}x</strong> {tx("pts", "अंक")}
              </p>
            </div>
          </div>

          <div className="cm-card overflow-hidden divide-y divide-slate-100">
            <div className="px-4 py-2.5 bg-slate-50 grid grid-cols-12 items-center text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
              <button
                type="button"
                onClick={() => setCapSort("pts_desc")}
                className={`col-span-6 text-left ${capSort === "pts_desc" ? "text-[#009656]" : ""}`}
              >
                {tx("Player", "खिलाड़ी")} {capSort === "pts_desc" ? "↓" : ""}
              </button>
              <button
                type="button"
                onClick={() => setCapSort("c_desc")}
                className={`col-span-3 text-center ${capSort === "c_desc" ? "text-[#009656]" : ""}`}
              >
                {tx("% C By", "% कप्तान (C)")} {capSort === "c_desc" ? "↓" : ""}
              </button>
              <button
                type="button"
                onClick={() => setCapSort("vc_desc")}
                className={`col-span-3 text-center ${capSort === "vc_desc" ? "text-[#009656]" : ""}`}
              >
                {tx("% VC By", "% उप-कप्तान (VC)")} {capSort === "vc_desc" ? "↓" : ""}
              </button>
            </div>

            {sortedForCaptains.map((p) => {
              const isC = store.captainId === p._id;
              const isVC = store.viceCaptainId === p._id;
              return (
                <div
                  key={p._id}
                  className="px-4 py-3 grid grid-cols-12 items-center gap-2 hover:bg-slate-50"
                >
                  <div className="col-span-6 min-w-0 flex items-center gap-2.5">
                    <PlayerAvatar
                      name={p.name}
                      avatarUrl={p.avatarUrl}
                      teamShortName={p.teamShortName}
                      size="md"
                    />
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-extrabold text-[#071B2D] truncate">
                        {p.name}
                      </p>
                      <p className="text-[10px] text-slate-500">
                        {p.teamShortName} • {translateRole(p.category)} • {tx("Avg", "औसत")} {p.recentPointsAvg} {tx("pts", "अंक")}
                      </p>
                    </div>
                  </div>

                  <div className="col-span-3 flex flex-col items-center gap-1">
                    <button
                      type="button"
                      onClick={() => store.setCaptain(p._id)}
                      className={`h-9 w-9 rounded-full font-black text-xs border-2 transition ${
                        isC
                          ? "bg-[#FFB020] text-[#071B2D] border-[#FFB020] shadow-md scale-105"
                          : "bg-white text-slate-600 border-slate-300 hover:border-[#071B2D]"
                      }`}
                    >
                      {isC ? "2x" : "C"}
                    </button>
                    <span className="text-[10px] font-bold text-slate-500 tabular-nums">
                      {p.captainPercent || 0}%
                    </span>
                  </div>

                  <div className="col-span-3 flex flex-col items-center gap-1">
                    <button
                      type="button"
                      onClick={() => store.setViceCaptain(p._id)}
                      className={`h-9 w-9 rounded-full font-black text-xs border-2 transition ${
                        isVC
                          ? "bg-[#071B2D] text-white border-[#071B2D] shadow-md scale-105"
                          : "bg-white text-slate-600 border-slate-300 hover:border-[#071B2D]"
                      }`}
                    >
                      {isVC ? "1.5x" : "VC"}
                    </button>
                    <span className="text-[10px] font-bold text-slate-500 tabular-nums">
                      {p.viceCaptainPercent || 0}%
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Sticky Bottom Action Bar with Live Requirement Hint */}
      <div className="fixed bottom-16 md:bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur border-t border-slate-200 shadow-lg">
        {store.step === "SELECT" && (
          <div
            className={`px-4 py-1.5 text-center text-[11px] font-bold border-b ${
              compositionCheck.valid
                ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                : "bg-amber-50 text-amber-900 border-amber-200"
            }`}
          >
            {liveRequirementHint}
          </div>
        )}
        <div className="max-w-4xl mx-auto px-4 py-2.5 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => store.setPreviewOpen(true)}
            className="cm-btn-outline text-xs sm:text-sm"
          >
            <Eye className="h-4 w-4" />
            {t("preview")} ({summary.totalSelected})
          </button>

          {store.step === "SELECT" ? (
            <button
              type="button"
              disabled={!compositionCheck.valid || deadlinePassed}
              onClick={() => store.setStep("CAPTAIN")}
              className="cm-btn-primary text-xs sm:text-sm px-5"
            >
              {tx("Next: Captain & VC", "आगे: कप्तान और VC")}
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => store.setStep("SELECT")}
                className="cm-btn-outline text-xs sm:text-sm"
              >
                <ArrowLeft className="h-4 w-4" /> {tx("Back", "पीछे")}
              </button>
              <button
                type="button"
                disabled={!fullValidation.valid || saving || deadlinePassed}
                onClick={handleSaveTeam}
                className="cm-btn-primary text-xs sm:text-sm px-5"
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" />
                )}
                {tx("Save Fantasy Team", "फ़ैंटेसी टीम सेव करें")}
              </button>
            </div>
          )}
        </div>
      </div>

      <PitchPreviewModal
        open={store.previewOpen}
        onClose={() => store.setPreviewOpen(false)}
        players={selectedPlayers}
        captainId={store.captainId}
        viceCaptainId={store.viceCaptainId}
        teamName={store.teamName}
        team1Short={match.team1?.shortName}
        team2Short={match.team2?.shortName}
        creditsUsed={summary.creditsUsed}
      />

      <PlayerDetailModal
        player={detailPlayer}
        onClose={() => setDetailPlayer(null)}
        selected={detailPlayer ? store.selectedIds.includes(detailPlayer._id) : false}
        disabledReason={
          detailPlayer && !store.selectedIds.includes(detailPlayer._id)
            ? getAddDisabledReason(detailPlayer)
            : null
        }
        onToggle={(id) => store.togglePlayer(id)}
      />

      {/* Smart Multi-Mode AI Team Generator Modal */}
      {aiModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full overflow-hidden shadow-2xl">
            <div className="bg-[#071B2D] text-white px-5 py-4 flex items-center justify-between">
              <div>
                <p className="text-[10px] font-black text-[#00D97E] uppercase">
                  {tx("Dream11 Smart Builder", "Dream11 स्मार्ट बिल्डर")}
                </p>
                <h3 className="text-base font-black">{tx("Choose Strategy Mode", "रणनीति मोड चुनें")}</h3>
              </div>
              <button
                type="button"
                onClick={() => setAiModalOpen(false)}
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold"
                aria-label={t("close")}
              >
                ✕
              </button>
            </div>
            <div className="p-4 space-y-2.5">
              {[
                {
                  key: "SAFE",
                  emoji: "🛡️",
                  title: tx("Safe (Head-to-Head / Small League)", "सेफ़ (हेड-टू-हेड / स्मॉल लीग)"),
                  desc: tx(
                    "Picks highest-selected Playing XI stars & safest consensus Captain/VC.",
                    "सबसे ज़्यादा चुने गए प्लेइंग XI स्टार खिलाड़ी और सुरक्षित कप्तान/उप-कप्तान चुनता है।"
                  ),
                  cls: "border-emerald-200 bg-emerald-50/50 hover:border-emerald-400",
                },
                {
                  key: "BALANCED",
                  emoji: "⚖️",
                  title: tx("Pitch-Smart Balanced XI", "पिच-स्मार्ट बैलेंस्ड XI"),
                  desc: tx(
                    `Optimizes Pace (${match.venueStats?.paceWicketsPct ?? 55}%) vs Spin (${match.venueStats?.spinWicketsPct ?? 45}%) & recent form.`,
                    `स्टेडियम के पेस (${match.venueStats?.paceWicketsPct ?? 55}%) बनाम स्पिन (${match.venueStats?.spinWicketsPct ?? 45}%) आँकड़ों और हालिया फ़ॉर्म के अनुसार संतुलित टीम।`
                  ),
                  cls: "border-sky-200 bg-sky-50/50 hover:border-sky-400",
                },
                {
                  key: "GL_RISK",
                  emoji: "🚀",
                  title: tx("Grand League Differential (High Risk)", "ग्रैंड लीग डिफरेंशियल (हाई रिस्क)"),
                  desc: tx(
                    "Mixes 3–4 low-ownership differential punts & bold C/VC to beat Mega crowds!",
                    "मेगा कॉन्टेस्ट में भीड़ से अलग रैंक लाने के लिए 3–4 कम चयन वाले ट्रंप खिलाड़ी और बोल्ड C/VC चुनता है!"
                  ),
                  cls: "border-amber-200 bg-amber-50/50 hover:border-amber-400",
                },
              ].map((m) => (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => handleAutoPickBalanced(m.key)}
                  className={`w-full text-left rounded-2xl border p-4 transition space-y-1 ${m.cls}`}
                >
                  <p className="text-xs sm:text-sm font-black text-[#071B2D]">
                    {m.emoji} {m.title}
                  </p>
                  <p className="text-[11px] text-slate-600">{m.desc}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
