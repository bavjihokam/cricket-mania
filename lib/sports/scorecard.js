import { sportsApiRequest, resolveSportsProviderConfig } from "@/lib/sports/provider";
import { normalizeExternalScorecard, normalizeExternalScorecardByInnings } from "@/lib/sports/normalizer";
import { getDb } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import { recalculateMatchScores } from "@/lib/scoring/recalculator";

/**
 * Fetches verified official match scorecard from the configured Sports Data API.
 */
export async function fetchMatchScorecardFromSportsApi(externalMatchId) {
  if (!externalMatchId) {
    return { ok: false, unconfigured: false, stats: [], error: "No external match ID" };
  }

  const res = await sportsApiRequest("match_scorecard", { id: externalMatchId });
  if (!res.ok) {
    return { ok: false, unconfigured: res.unconfigured, stats: [], error: res.error };
  }

  const stats = normalizeExternalScorecard(res.data);
  const inningsStats = normalizeExternalScorecardByInnings(res.data);
  return { ok: true, unconfigured: false, stats, inningsStats, raw: res.data };
}

/**
 * Synchronizes live scorecards for all active SPORTS_API matches in MongoDB,
 * writes verified FULL_PERFORMANCE snapshots into matchEvents, and triggers
 * live fantasy points & Socket.IO leaderboard recalculation.
 */
export async function syncLiveScorecardsFromSportsApi() {
  const status = await resolveSportsProviderConfig();
  if (!status.configured) {
    return { ok: false, unconfigured: true, updatedMatches: 0, message: "Sports API not configured." };
  }

  const db = await getDb();
  const liveMatches = await db
    .collection(COLLECTIONS.MATCHES)
    .find({
      dataSource: "SPORTS_API",
      status: "LIVE",
      isFinalized: { $ne: true },
      manualSyncLocked: { $ne: true },
      externalId: { $type: "string" },
    })
    .limit(6)
    .toArray();

  let updatedMatches = 0;
  for (const m of liveMatches) {
    const sc = await fetchMatchScorecardFromSportsApi(m.externalId);
    if (!sc.ok || !Array.isArray(sc.stats) || sc.stats.length === 0) continue;

    const squad = await db
      .collection(COLLECTIONS.PLAYERS)
      .find({ realTeamId: { $in: [m.team1Id, m.team2Id] } })
      .toArray();

    const byName = new Map(squad.map((p) => [p.name.toLowerCase(), p]));
    const now = new Date();
    const ts = Math.floor(Date.now() / 10000);
    let inserted = 0;

    for (const st of sc.stats) {
      const key = String(st.playerName || "").toLowerCase();
      let player = byName.get(key);
      if (!player) {
        player = squad.find((p) => p.name.toLowerCase().includes(key) || key.includes(p.shortName.toLowerCase()));
      }
      if (!player) continue;

      try {
        await db.collection(COLLECTIONS.MATCH_EVENTS).insertOne({
          matchId: m._id,
          playerId: player._id,
          eventKey: `api_sc:${m._id.toString()}:${player._id.toString()}:${ts}`,
          eventType: "FULL_PERFORMANCE",
          payload: st,
          source: "SPORTS_API",
          recordedBy: "auto-sync",
          reason: "Verified official API scorecard sync",
          status: "VERIFIED",
          createdAt: now,
        });
        inserted++;
      } catch (e) {
        if (e?.code !== 11000) throw e;
      }
    }

    // Per-innings snapshots power SECOND_INNINGS fantasy contests. Legacy
    // FULL_MATCH teams keep using the aggregated FULL_PERFORMANCE events above.
    for (const inning of sc.inningsStats || []) {
      const inn = Number(inning.innings || 0);
      if (!inn) continue;
      for (const st of inning.stats || []) {
        const key = String(st.playerName || "").toLowerCase();
        let player = byName.get(key);
        if (!player) {
          player = squad.find((p) => p.name.toLowerCase().includes(key) || key.includes(p.shortName.toLowerCase()));
        }
        if (!player) continue;

        try {
          await db.collection(COLLECTIONS.MATCH_EVENTS).insertOne({
            matchId: m._id,
            playerId: player._id,
            eventKey: `api_sc_i${inn}:${m._id.toString()}:${player._id.toString()}:${ts}`,
            eventType: "INNINGS_PERFORMANCE",
            innings: inn,
            payload: { ...st, innings: inn },
            source: "SPORTS_API",
            recordedBy: "auto-sync",
            reason: `Verified official API scorecard — innings ${inn}`,
            status: "VERIFIED",
            createdAt: now,
          });
          inserted++;
        } catch (e) {
          if (e?.code !== 11000) throw e;
        }
      }
    }

    if (inserted > 0) {
      await recalculateMatchScores(m._id.toString());
      updatedMatches++;
    }
  }

  return {
    ok: true,
    unconfigured: false,
    updatedMatches,
    message: `Synced live scorecards for ${updatedMatches} official API match(es).`,
  };
}
