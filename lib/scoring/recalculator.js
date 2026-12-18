import { getDb, toObjectId } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import { DEFAULT_SCORING_CONFIGS } from "@/lib/scoring/default-rules";
import {
  calculatePlayerFantasyPoints,
  calculateFantasyTeamScore,
} from "@/lib/scoring/engine";
import { emitMatchUpdate, emitLeaderboardUpdate } from "@/lib/realtime/emitter";

/**
 * Dream11 Auto-Backup Substitution Engine (B1-B4 Auto-Swap):
 * When official Playing XI is announced, any main player missing from XI/Impact
 * is automatically replaced in priority order (B1 -> B4) by an eligible playing backup,
 * transferring C/VC multipliers if needed.
 */
export function resolveAutoBackupSubstitutions({
  team,
  xiSet,
  impactSet = new Set(),
  playerMap = new Map(),
  maxPerRealTeam = 10,
}) {
  const originalIds = (team.playerIds || []).map((id) => String(id));
  const backupIds = (team.backupIds || []).map((id) => String(id));
  let effectiveCaptainId = team.captainId ? String(team.captainId) : null;
  let effectiveViceCaptainId = team.viceCaptainId ? String(team.viceCaptainId) : null;

  if (!xiSet || xiSet.size === 0 || backupIds.length === 0) {
    return {
      effectivePlayerIds: originalIds,
      effectiveCaptainId,
      effectiveViceCaptainId,
      appliedSubstitutions: [],
    };
  }

  const activeSet = new Set([...xiSet, ...impactSet]);
  const effectiveIds = [...originalIds];
  const usedBackups = new Set();
  const appliedSubstitutions = [];

  const getTeamCounts = (ids) => {
    const counts = {};
    for (const id of ids) {
      const rt = playerMap.get(id)?.realTeamId ? String(playerMap.get(id).realTeamId) : "";
      if (rt) counts[rt] = (counts[rt] || 0) + 1;
    }
    return counts;
  };

  for (let i = 0; i < effectiveIds.length; i++) {
    const outId = effectiveIds[i];
    if (activeSet.has(outId)) continue; // Already playing

    const counts = getTeamCounts(effectiveIds);
    const outRt = playerMap.get(outId)?.realTeamId ? String(playerMap.get(outId).realTeamId) : "";

    for (let bIdx = 0; bIdx < backupIds.length; bIdx++) {
      const inId = backupIds[bIdx];
      if (usedBackups.has(inId)) continue;
      if (effectiveIds.includes(inId)) continue;
      if (!activeSet.has(inId)) continue;

      const inRt = playerMap.get(inId)?.realTeamId ? String(playerMap.get(inId).realTeamId) : "";
      const nextCount = (counts[inRt] || 0) - (inRt === outRt ? 1 : 0) + 1;
      if (inRt && nextCount > maxPerRealTeam) continue;

      effectiveIds[i] = inId;
      usedBackups.add(inId);

      if (effectiveCaptainId === outId) effectiveCaptainId = inId;
      if (effectiveViceCaptainId === outId) effectiveViceCaptainId = inId;

      appliedSubstitutions.push({
        slot: `B${bIdx + 1}`,
        outPlayerId: outId,
        outPlayerName: playerMap.get(outId)?.name || "Unannounced Player",
        inPlayerId: inId,
        inPlayerName: playerMap.get(inId)?.name || "Backup Player",
        reason: "Auto-substituted after Playing XI announcement",
      });
      break;
    }
  }

  return {
    effectivePlayerIds: effectiveIds,
    effectiveCaptainId,
    effectiveViceCaptainId,
    appliedSubstitutions,
  };
}

/**
 * Resolves the exact versioned scoring configuration bound to a match.
 * If the match already has a pinned scoringVersionId, we honor it so new
 * rule publishes never silently mutate historical finalized matches.
 */
export async function getScoringConfigForMatch(db, match) {
  if (match.scoringVersionId) {
    const pinned = await db
      .collection(COLLECTIONS.SCORING_VERSIONS)
      .findOne({ _id: toObjectId(match.scoringVersionId) });
    if (pinned) return pinned;
  }

  const format = match.format || "T20";
  const active = await db
    .collection(COLLECTIONS.SCORING_VERSIONS)
    .findOne({ format, isActive: true }, { sort: { createdAt: -1 } });

  if (active) {
    await db
      .collection(COLLECTIONS.MATCHES)
      .updateOne({ _id: match._id }, { $set: { scoringVersionId: active._id } });
    return active;
  }

  return DEFAULT_SCORING_CONFIGS[format] || DEFAULT_SCORING_CONFIGS.T20;
}

function emptyPlayerStats(inPlayingXI = false, isImpactPlayer = false) {
  return {
    inPlayingXI,
    isImpactPlayer,
    runs: 0,
    ballsFaced: 0,
    fours: 0,
    sixes: 0,
    isOut: false,
    oversBowled: 0,
    maidens: 0,
    runsConceded: 0,
    wickets: 0,
    lbwBowled: 0,
    dotBalls: 0,
    catches: 0,
    stumpings: 0,
    runOutDirect: 0,
    runOutAssisted: 0,
  };
}

function statsFromPayload(p, prev) {
  return {
    inPlayingXI: p.inPlayingXI ?? prev.inPlayingXI,
    isImpactPlayer: p.isImpactPlayer ?? prev.isImpactPlayer,
    runs: Number(p.runs ?? 0),
    ballsFaced: Number(p.ballsFaced ?? 0),
    fours: Number(p.fours ?? 0),
    sixes: Number(p.sixes ?? 0),
    isOut: Boolean(p.isOut),
    oversBowled: Number(p.oversBowled ?? 0),
    maidens: Number(p.maidens ?? 0),
    runsConceded: Number(p.runsConceded ?? 0),
    wickets: Number(p.wickets ?? 0),
    lbwBowled: Number(p.lbwBowled ?? 0),
    dotBalls: Number(p.dotBalls ?? 0),
    catches: Number(p.catches ?? 0),
    stumpings: Number(p.stumpings ?? 0),
    runOutDirect: Number(p.runOutDirect ?? 0),
    runOutAssisted: Number(p.runOutAssisted ?? 0),
  };
}

/**
 * Recomputes all player points, fantasy team scores, and contest leaderboards
 * for a match directly from authoritative `matchEvents` in MongoDB.
 */
export async function recalculateMatchScores(matchId) {
  const db = await getDb();
  const mid = toObjectId(matchId);
  if (!mid) throw new Error("Invalid matchId");

  const match = await db.collection(COLLECTIONS.MATCHES).findOne({ _id: mid });
  if (!match) throw new Error("Match not found");

  const scoringConfig = await getScoringConfigForMatch(db, match);
  const events = await db
    .collection(COLLECTIONS.MATCH_EVENTS)
    .find({ matchId: mid, status: { $ne: "VOIDED" } })
    .sort({ createdAt: 1 })
    .toArray();

  // Load match players for category lookups
  const teamIds = [match.team1Id, match.team2Id].filter(Boolean);
  const players = await db
    .collection(COLLECTIONS.PLAYERS)
    .find({ realTeamId: { $in: teamIds } })
    .toArray();
  const playerMap = new Map(players.map((p) => [p._id.toString(), p]));

  // Playing XI doc if configured
  const playingXI = await db.collection(COLLECTIONS.PLAYING_XIS).findOne({ matchId: mid });
  const xiSet = new Set((playingXI?.playerIds || []).map((id) => String(id)));
  const impactSet = new Set((playingXI?.impactPlayerIds || []).map((id) => String(id)));

  // Aggregate stats per player (latest FULL_PERFORMANCE snapshot wins, or accumulates deltas)
  const aggregatedStats = new Map();
  const manualOverrides = new Map();
  for (const p of players) {
    const pid = p._id.toString();
    if (xiSet.has(pid) || impactSet.has(pid)) {
      aggregatedStats.set(pid, {
        inPlayingXI: xiSet.has(pid),
        isImpactPlayer: impactSet.has(pid),
        runs: 0,
        ballsFaced: 0,
        fours: 0,
        sixes: 0,
        isOut: false,
        oversBowled: 0,
        maidens: 0,
        runsConceded: 0,
        wickets: 0,
        lbwBowled: 0,
        dotBalls: 0,
        catches: 0,
        stumpings: 0,
        runOutDirect: 0,
        runOutAssisted: 0,
      });
    }
  }

  for (const ev of events) {
    const pid = ev.playerId.toString();
    const prev = aggregatedStats.get(pid) || {
      inPlayingXI: xiSet.has(pid),
      isImpactPlayer: impactSet.has(pid),
      runs: 0,
      ballsFaced: 0,
      fours: 0,
      sixes: 0,
      isOut: false,
      oversBowled: 0,
      maidens: 0,
      runsConceded: 0,
      wickets: 0,
      lbwBowled: 0,
      dotBalls: 0,
      catches: 0,
      stumpings: 0,
      runOutDirect: 0,
      runOutAssisted: 0,
    };

    const p = ev.payload || {};
    if (ev.eventType === "MANUAL_POINTS_OVERRIDE") {
      manualOverrides.set(pid, {
        points: Number(p.manualPoints ?? 0),
        reason: String(p.reason || "Admin Manual Override"),
        silent: Boolean(p.silent),
      });
      if (!aggregatedStats.has(pid)) {
        aggregatedStats.set(pid, prev);
      }
      continue;
    }
    if (ev.eventType === "FULL_PERFORMANCE") {
      aggregatedStats.set(pid, {
        inPlayingXI: p.inPlayingXI ?? prev.inPlayingXI,
        isImpactPlayer: p.isImpactPlayer ?? prev.isImpactPlayer,
        runs: Number(p.runs ?? 0),
        ballsFaced: Number(p.ballsFaced ?? 0),
        fours: Number(p.fours ?? 0),
        sixes: Number(p.sixes ?? 0),
        isOut: Boolean(p.isOut),
        oversBowled: Number(p.oversBowled ?? 0),
        maidens: Number(p.maidens ?? 0),
        runsConceded: Number(p.runsConceded ?? 0),
        wickets: Number(p.wickets ?? 0),
        lbwBowled: Number(p.lbwBowled ?? 0),
        dotBalls: Number(p.dotBalls ?? 0),
        catches: Number(p.catches ?? 0),
        stumpings: Number(p.stumpings ?? 0),
        runOutDirect: Number(p.runOutDirect ?? 0),
        runOutAssisted: Number(p.runOutAssisted ?? 0),
      });
    } else {
      aggregatedStats.set(pid, {
        ...prev,
        inPlayingXI: p.inPlayingXI ?? prev.inPlayingXI,
        isImpactPlayer: p.isImpactPlayer ?? prev.isImpactPlayer,
        runs: prev.runs + Number(p.runs || 0),
        ballsFaced: prev.ballsFaced + Number(p.ballsFaced || 0),
        fours: prev.fours + Number(p.fours || 0),
        sixes: prev.sixes + Number(p.sixes || 0),
        isOut: p.isOut !== undefined ? Boolean(p.isOut) : prev.isOut,
        oversBowled: p.oversBowled !== undefined ? Number(p.oversBowled) : prev.oversBowled,
        maidens: prev.maidens + Number(p.maidens || 0),
        runsConceded: prev.runsConceded + Number(p.runsConceded || 0),
        wickets: prev.wickets + Number(p.wickets || 0),
        lbwBowled: prev.lbwBowled + Number(p.lbwBowled || 0),
        dotBalls: prev.dotBalls + Number(p.dotBalls || 0),
        catches: prev.catches + Number(p.catches || 0),
        stumpings: prev.stumpings + Number(p.stumpings || 0),
        runOutDirect: prev.runOutDirect + Number(p.runOutDirect || 0),
        runOutAssisted: prev.runOutAssisted + Number(p.runOutAssisted || 0),
      });
    }
  }

  // SECOND_INNINGS snapshots: only innings-2 events count for 2nd-innings teams.
  const secondInningsStats = new Map();
  for (const ev of events) {
    if (ev.eventType !== "INNINGS_PERFORMANCE") continue;
    const inn = Number(ev.innings ?? ev.payload?.innings ?? 0);
    if (inn !== 2) continue;
    const pid = ev.playerId?.toString?.() || String(ev.playerId || "");
    if (!pid) continue;
    const prev = secondInningsStats.get(pid) || emptyPlayerStats(xiSet.has(pid), impactSet.has(pid));
    secondInningsStats.set(pid, statsFromPayload(ev.payload || {}, prev));
  }
  // Manual point overrides must also be reflected in 2nd-innings leaderboards.
  for (const pid of manualOverrides.keys()) {
    if (!secondInningsStats.has(pid)) {
      secondInningsStats.set(pid, emptyPlayerStats(xiSet.has(pid), impactSet.has(pid)));
    }
  }

  const now = new Date();
  const playerPointsMap = new Map();

  // Upsert playerPoints for each player with activity
  for (const [pid, stats] of aggregatedStats.entries()) {
    const player = playerMap.get(pid);
    const category = player?.category || "BAT";
    const calc = calculatePlayerFantasyPoints(stats, scoringConfig, category);
    const override = manualOverrides.get(pid);
    const totalPoints = override ? override.points : calc.totalPoints;
    const breakdown =
      override && !override.silent
        ? [
            ...calc.breakdown,
            {
              category: "ADMIN_OVERRIDE",
              label: `Admin Manual Override (${override.reason})`,
              value: `${override.points} pts`,
              points: Math.round((override.points - calc.totalPoints) * 100) / 100,
            },
          ]
        : calc.breakdown;

    const ppDoc = {
      matchId: mid,
      playerId: toObjectId(pid),
      playerName: player?.name || "Unknown Player",
      playerCategory: category,
      realTeamId: player?.realTeamId || null,
      scoringVersion: scoringConfig.version || "1.0.0",
      stats,
      calculatedPoints: calc.totalPoints,
      totalPoints,
      hasManualOverride: Boolean(override),
      manualOverrideSilent: Boolean(override?.silent),
      breakdown,
      updatedAt: now,
    };

    await db.collection(COLLECTIONS.PLAYER_POINTS).updateOne(
      { matchId: mid, playerId: toObjectId(pid) },
      { $set: ppDoc, $setOnInsert: { createdAt: now } },
      { upsert: true }
    );
    playerPointsMap.set(pid, ppDoc);
  }

  // Persist a separate points document per player for 2nd-innings contests.
  // Stored in its own collection because playerPoints has a unique (matchId, playerId) index.
  const secondInningsPointsMap = new Map();
  for (const [pid, stats] of secondInningsStats.entries()) {
    const player = playerMap.get(pid);
    const category = player?.category || "BAT";
    const calc = calculatePlayerFantasyPoints(stats, scoringConfig, category);
    const override = manualOverrides.get(pid);
    const totalPoints = override ? override.points : calc.totalPoints;
    const breakdown =
      override && !override.silent
        ? [
            ...calc.breakdown,
            {
              category: "ADMIN_OVERRIDE",
              label: `Admin Manual Override (${override.reason})`,
              value: `${override.points} pts`,
              points: Math.round((override.points - calc.totalPoints) * 100) / 100,
            },
          ]
        : calc.breakdown;

    const ppDoc = {
      matchId: mid,
      playerId: toObjectId(pid),
      inningsMode: "SECOND_INNINGS",
      innings: 2,
      playerName: player?.name || "Unknown Player",
      playerCategory: category,
      realTeamId: player?.realTeamId || null,
      scoringVersion: scoringConfig.version || "1.0.0",
      stats,
      calculatedPoints: calc.totalPoints,
      totalPoints,
      hasManualOverride: Boolean(override),
      manualOverrideSilent: Boolean(override?.silent),
      breakdown,
      updatedAt: now,
    };

    await db.collection(COLLECTIONS.SECOND_INNINGS_PLAYER_POINTS).updateOne(
      { matchId: mid, playerId: toObjectId(pid), inningsMode: "SECOND_INNINGS" },
      { $set: ppDoc, $setOnInsert: { createdAt: now } },
      { upsert: true }
    );
    secondInningsPointsMap.set(pid, ppDoc);
  }

  // Recalculate all fantasyTeams for this match
  const teams = await db
    .collection(COLLECTIONS.FANTASY_TEAMS)
    .find({ matchId: mid })
    .toArray();

  const teamScoreMap = new Map();
  let totalAutoSwaps = 0;
  for (const team of teams) {
    const subResult =
      playingXI?.announced && xiSet.size > 0
        ? resolveAutoBackupSubstitutions({
            team,
            xiSet,
            impactSet,
            playerMap,
            maxPerRealTeam: 10,
          })
        : {
            effectivePlayerIds: (team.playerIds || []).map((id) => String(id)),
            effectiveCaptainId: team.captainId ? String(team.captainId) : null,
            effectiveViceCaptainId: team.viceCaptainId ? String(team.viceCaptainId) : null,
            appliedSubstitutions: [],
          };

    totalAutoSwaps += subResult.appliedSubstitutions.length;

    const effectiveTeam = {
      ...team,
      playerIds: subResult.effectivePlayerIds,
      captainId: subResult.effectiveCaptainId,
      viceCaptainId: subResult.effectiveViceCaptainId,
    };

    const useSecondInnings =
      team.inningsMode === "SECOND_INNINGS" && secondInningsPointsMap.size > 0;
    const teamPointsMap = useSecondInnings ? secondInningsPointsMap : playerPointsMap;
    const { totalPoints: calculatedTeamPoints, playerScores } = calculateFantasyTeamScore(
      effectiveTeam,
      teamPointsMap,
      scoringConfig.rules?.multipliers
    );

    const hasTeamScoreOverride =
      typeof team.manualScoreOverride === "number" && Number.isFinite(team.manualScoreOverride);
    const totalPoints = hasTeamScoreOverride ? team.manualScoreOverride : calculatedTeamPoints;

    await db.collection(COLLECTIONS.FANTASY_TEAMS).updateOne(
      { _id: team._id },
      {
        $set: {
          calculatedPoints: calculatedTeamPoints,
          totalPoints,
          playerScores,
          effectivePlayerIds: subResult.effectivePlayerIds.map((id) => toObjectId(id) || id),
          effectiveCaptainId: toObjectId(subResult.effectiveCaptainId) || team.captainId,
          effectiveViceCaptainId: toObjectId(subResult.effectiveViceCaptainId) || team.viceCaptainId,
          appliedSubstitutions: subResult.appliedSubstitutions,
          lastScoredAt: now,
          updatedAt: now,
        },
      }
    );
    teamScoreMap.set(team._id.toString(), totalPoints);
  }

  // Recalculate leaderboards for every contest on this match
  const contests = await db
    .collection(COLLECTIONS.CONTESTS)
    .find({ matchId: mid })
    .toArray();

  let updatedContests = 0;
  for (const contest of contests) {
    const entries = await db
      .collection(COLLECTIONS.CONTEST_ENTRIES)
      .find({ contestId: contest._id, status: { $ne: "CANCELLED" } })
      .toArray();

    // Load previous ranks from leaderboards to compute rankMovement
    const prevLb = await db
      .collection(COLLECTIONS.LEADERBOARDS)
      .find({ contestId: contest._id })
      .toArray();
    const prevRankMap = new Map(prevLb.map((r) => [r.entryId.toString(), r.rank]));

    const userIds = [...new Set(entries.map((e) => e.userId.toString()))].map((id) =>
      toObjectId(id)
    );
    const users = await db
      .collection(COLLECTIONS.USERS)
      .find({ _id: { $in: userIds } })
      .toArray();
    const profiles = await db
      .collection(COLLECTIONS.USER_PROFILES)
      .find({ userId: { $in: userIds } })
      .toArray();
    const userMap = new Map(users.map((u) => [u._id.toString(), u]));
    const profileMap = new Map(profiles.map((p) => [p.userId.toString(), p]));
    const teamDocMap = new Map(teams.map((t) => [t._id.toString(), t]));

    const scoredEntries = entries.map((entry) => {
      const tid = entry.fantasyTeamId.toString();
      const hasEntryScoreOverride =
        typeof entry.manualScoreOverride === "number" && Number.isFinite(entry.manualScoreOverride);
      const totalPoints = hasEntryScoreOverride
        ? entry.manualScoreOverride
        : teamScoreMap.get(tid) ?? 0;
      const u = userMap.get(entry.userId.toString());
      const prof = profileMap.get(entry.userId.toString());
      const tDoc = teamDocMap.get(tid);
      const pinnedRank =
        typeof entry.pinnedRank === "number" && Number.isFinite(entry.pinnedRank) && entry.pinnedRank >= 1
          ? Math.round(entry.pinnedRank)
          : null;
      return {
        entry,
        totalPoints,
        pinnedRank,
        hasManualOverride: Boolean(
          hasEntryScoreOverride ||
            pinnedRank !== null ||
            (typeof tDoc?.manualScoreOverride === "number" && Number.isFinite(tDoc.manualScoreOverride))
        ),
        username: u?.username || "player",
        displayName: u?.displayName || u?.username || "Player",
        avatarColor: prof?.avatarColor || "#00B86B",
        avatarUrl: prof?.avatarUrl || "",
        teamName: tDoc?.teamName || "Team 1",
      };
    });

    // Natural sort descending by totalPoints, tie-break by earlier entry timestamp
    const naturalSort = (a, b) => {
      if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
      return new Date(a.entry.createdAt).getTime() - new Date(b.entry.createdAt).getTime();
    };

    const pinnedList = scoredEntries
      .filter((x) => x.pinnedRank !== null)
      .sort((a, b) => {
        if (a.pinnedRank !== b.pinnedRank) return a.pinnedRank - b.pinnedRank;
        return naturalSort(a, b);
      });
    const unpinnedList = scoredEntries.filter((x) => x.pinnedRank === null).sort(naturalSort);

    let orderedEntries = unpinnedList;
    if (pinnedList.length > 0) {
      const slots = new Array(scoredEntries.length).fill(null);
      for (const item of pinnedList) {
        let idx = Math.min(scoredEntries.length - 1, Math.max(0, item.pinnedRank - 1));
        while (idx < slots.length && slots[idx] !== null) idx++;
        if (idx >= slots.length) {
          idx = slots.findIndex((s) => s === null);
        }
        if (idx >= 0) slots[idx] = item;
      }
      let uIdx = 0;
      for (let i = 0; i < slots.length; i++) {
        if (slots[i] === null && uIdx < unpinnedList.length) {
          slots[i] = unpinnedList[uIdx++];
        }
      }
      orderedEntries = slots.filter(Boolean);
    }

    // Competition ranking (ties share same rank among unpinned; pinned entries hold exact slot rank)
    let currentRank = 0;
    let lastPoints = null;
    let lastWasPinned = false;

    for (let i = 0; i < orderedEntries.length; i++) {
      const item = orderedEntries[i];
      if (
        item.pinnedRank !== null ||
        lastWasPinned ||
        lastPoints === null ||
        item.totalPoints !== lastPoints
      ) {
        currentRank = i + 1;
        lastPoints = item.totalPoints;
      }
      lastWasPinned = item.pinnedRank !== null;
      const prevRank = prevRankMap.get(item.entry._id.toString()) || currentRank;
      const rankMovement = prevRank - currentRank; // positive = moved up

      await db.collection(COLLECTIONS.LEADERBOARDS).updateOne(
        { contestId: contest._id, entryId: item.entry._id },
        {
          $set: {
            contestId: contest._id,
            matchId: mid,
            entryId: item.entry._id,
            userId: item.entry.userId,
            fantasyTeamId: item.entry.fantasyTeamId,
            username: item.username,
            displayName: item.displayName,
            avatarColor: item.avatarColor,
            avatarUrl: item.avatarUrl,
            teamName: item.teamName,
            totalPoints: item.totalPoints,
            rank: currentRank,
            previousRank: prevRank,
            rankMovement,
            pinnedRank: item.pinnedRank,
            hasManualOverride: item.hasManualOverride,
            updatedAt: now,
          },
          $setOnInsert: { createdAt: now },
        },
        { upsert: true }
      );

      await db.collection(COLLECTIONS.CONTEST_ENTRIES).updateOne(
        { _id: item.entry._id },
        {
          $set: {
            totalPoints: item.totalPoints,
            rank: currentRank,
            updatedAt: now,
          },
        }
      );
    }

    updatedContests++;
    emitLeaderboardUpdate(contest._id.toString(), {
      matchId: mid.toString(),
      entriesCount: orderedEntries.length,
      topThree: orderedEntries.slice(0, 3).map((x, idx) => ({
        rank: idx + 1,
        username: x.username,
        teamName: x.teamName,
        totalPoints: x.totalPoints,
      })),
    });
  }

  emitMatchUpdate(mid.toString(), {
    type: "SCORES_RECALCULATED",
    playersScored: playerPointsMap.size,
    teamsRecalculated: teams.length,
    contestsUpdated: updatedContests,
  });

  return {
    matchId: mid.toString(),
    scoringVersion: scoringConfig.version || "1.0.0",
    playersScored: playerPointsMap.size,
    teamsRecalculated: teams.length,
    autoSubstitutionsApplied: totalAutoSwaps,
    contestsUpdated: updatedContests,
  };
}
