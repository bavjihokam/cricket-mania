import { sportsApiRequest, resolveSportsProviderConfig } from "@/lib/sports/provider";
import {
  normalizeExternalMatch,
  normalizeExternalPlayer,
  isConfirmedTwoTeamMatch,
} from "@/lib/sports/normalizer";
import { getDb } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import { buildPrizeDistribution } from "@/models/index";

function slugifySeries(name) {
  return String(name || "official-cricket")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "official-cricket";
}

/**
 * Fetches live, upcoming, and recent completed cricket matches from CricketData.org (CricAPI v1),
 * syncs real tournaments, team crests, starter contests, and official squads (where `hasSquad: true`)
 * into MongoDB without ever fabricating live scores or fake players.
 * Quota-conscious: uses only 2 API hits (`currentMatches` + `matches`) + up to 2 squad hits when available.
 */
export async function syncMatchesFromSportsApi() {
  const status = await resolveSportsProviderConfig();
  if (!status.configured) {
    return {
      ok: false,
      unconfigured: true,
      syncedCount: 0,
      message:
        "No Sports API configured. Add a free CricketData.org (CricAPI) key in Admin Settings or .env.local to sync real live matches.",
    };
  }

  const [currRes, upcomingRes] = await Promise.all([
    sportsApiRequest("currentMatches", { offset: 0 }),
    sportsApiRequest("matches", { offset: 0 }),
  ]);

  if (!currRes.ok && !upcomingRes.ok) {
    return {
      ok: false,
      unconfigured: currRes.unconfigured && upcomingRes.unconfigured,
      syncedCount: 0,
      message: currRes.error || upcomingRes.error || "Unable to fetch matches from CricketData.org.",
    };
  }

  const quotaInfo = upcomingRes.info || currRes.info || null;

  // Deduplicate by match ID; prefer currentMatches (which includes live scores)
  const rawById = new Map();
  for (const r of Array.isArray(upcomingRes.data) ? upcomingRes.data : []) {
    if (r?.id && isConfirmedTwoTeamMatch(r)) rawById.set(String(r.id), r);
  }
  for (const r of Array.isArray(currRes.data) ? currRes.data : []) {
    if (r?.id && isConfirmedTwoTeamMatch(r)) rawById.set(String(r.id), r);
  }

  // Prioritize LIVE first, then UPCOMING, then recent COMPLETED (cap at 18 synced matches)
  const prioritized = [...rawById.values()]
    .map((r) => ({ raw: r, norm: normalizeExternalMatch(r) }))
    .sort((a, b) => {
      const ord = { LIVE: 0, UPCOMING: 1, COMPLETED: 2 };
      const oa = ord[a.norm.status] ?? 9;
      const ob = ord[b.norm.status] ?? 9;
      if (oa !== ob) return oa - ob;
      return a.norm.startTime.getTime() - b.norm.startTime.getTime();
    })
    .slice(0, 18);

  const db = await getDb();
  const now = new Date();
  let syncedCount = 0;
  let squadsSynced = 0;
  let skippedLockedCount = 0;

  const upsertTournament = async (seriesName) => {
    const slug = slugifySeries(seriesName);
    const existing = await db.collection(COLLECTIONS.TOURNAMENTS).findOne({ slug });
    if (existing) return existing;
    const ins = await db.collection(COLLECTIONS.TOURNAMENTS).insertOne({
      name: seriesName,
      shortName: seriesName.split(",")[0].slice(0, 26),
      slug,
      season: String(new Date().getFullYear()),
      isActive: true,
      createdAt: now,
    });
    return { _id: ins.insertedId, name: seriesName, slug };
  };

  const upsertTeam = async (t) => {
    const existing = await db
      .collection(COLLECTIONS.REAL_TEAMS)
      .findOne({ shortName: t.shortName });
    if (existing) {
      if (t.logoUrl && (!existing.logoUrl || existing.logoUrl.includes("default.svg"))) {
        await db
          .collection(COLLECTIONS.REAL_TEAMS)
          .updateOne({ _id: existing._id }, { $set: { logoUrl: t.logoUrl, updatedAt: now } });
        return { ...existing, logoUrl: t.logoUrl };
      }
      return existing;
    }
    const ins = await db.collection(COLLECTIONS.REAL_TEAMS).insertOne({
      name: t.name,
      shortName: t.shortName,
      logoUrl: t.logoUrl || "/images/teams/default.svg",
      primaryColor: "#071B2D",
      secondaryColor: "#00B86B",
      createdAt: now,
    });
    return { _id: ins.insertedId, ...t };
  };

  for (const { norm } of prioritized) {
    if (!norm.externalId) continue;

    // Respect per-match Admin Sync Lock: never overwrite liveScore, status, deadline, or venue
    const existingLocked = await db
      .collection(COLLECTIONS.MATCHES)
      .findOne({ externalId: norm.externalId, manualSyncLocked: true }, { projection: { _id: 1 } });
    if (existingLocked) {
      skippedLockedCount++;
      continue;
    }

    const tournament = await upsertTournament(norm.seriesName);
    const t1 = await upsertTeam(norm.team1);
    const t2 = await upsertTeam(norm.team2);

    const upRes = await db.collection(COLLECTIONS.MATCHES).findOneAndUpdate(
      { externalId: norm.externalId },
      {
        $set: {
          title: norm.title,
          tournamentId: tournament._id,
          team1Id: t1._id,
          team2Id: t2._id,
          team1Short: t1.shortName,
          team2Short: t2.shortName,
          format: norm.format,
          status: norm.status,
          venue: norm.venue,
          startTime: norm.startTime,
          deadlineAt: new Date(norm.startTime.getTime() - 5 * 60 * 1000),
          liveScore: norm.liveScore,
          hasSquad: norm.hasSquad,
          isDemoData: false,
          dataSource: "SPORTS_API",
          isPublished: true,
          lastSyncedAt: now,
          updatedAt: now,
        },
        $setOnInsert: {
          pitchReport: `Official ${norm.format} fixture at ${norm.venue}. Pitch report updates at toss.`,
          tossInfo: norm.status === "UPCOMING" ? "Toss 30 mins before match start" : norm.statusText,
          isFeatured: norm.status !== "COMPLETED",
          isFinalized: false,
          createdAt: now,
        },
      },
      { upsert: true, returnDocument: "after" }
    );

    const matchDoc = upRes;
    syncedCount++;

    // Ensure starter Dream11 contests exist on LIVE/UPCOMING official matches
    if (matchDoc && norm.status !== "COMPLETED") {
      const existingContests = await db
        .collection(COLLECTIONS.CONTESTS)
        .countDocuments({ matchId: matchDoc._id });
      if (existingContests === 0) {
        await db.collection(COLLECTIONS.CONTESTS).insertMany([
          {
            matchId: matchDoc._id,
            name: "Grand Mega Contest",
            description: "Official match Mega Contest — Win big from the INR prize pool!",
            category: "MEGA",
            inningsMode: "FULL_MATCH",
            entryCoins: 49,
            prizePoolCoins: 50000,
            maxParticipants: 1500,
            winnerCount: 750,
            maxEntriesPerUser: 11,
            guaranteed: true,
            isFlexible: true,
            autoClone: true,
            prizeDistribution: buildPrizeDistribution(50000, 750),
            joinedCount: 0,
            status: "OPEN",
            isPrivate: false,
            createdAt: now,
            updatedAt: now,
          },
          {
            matchId: matchDoc._id,
            name: "Head-to-Head Battle",
            description: "1v1 winner-takes-all showdown!",
            category: "HEAD_TO_HEAD",
            inningsMode: "FULL_MATCH",
            entryCoins: 50,
            prizePoolCoins: 90,
            maxParticipants: 2,
            winnerCount: 1,
            maxEntriesPerUser: 1,
            guaranteed: false,
            isFlexible: false,
            autoClone: true,
            prizeDistribution: buildPrizeDistribution(90, 1),
            joinedCount: 0,
            status: "OPEN",
            isPrivate: false,
            createdAt: now,
            updatedAt: now,
          },
          {
            matchId: matchDoc._id,
            name: "Free Practice Arena",
            description: "Zero-entry practice contest to sharpen your fantasy strategy.",
            category: "PRACTICE",
            inningsMode: "FULL_MATCH",
            entryCoins: 0,
            prizePoolCoins: 0,
            maxParticipants: 500,
            winnerCount: 100,
            maxEntriesPerUser: 6,
            guaranteed: true,
            isFlexible: true,
            autoClone: true,
            prizeDistribution: [],
            joinedCount: 0,
            status: "OPEN",
            isPrivate: false,
            createdAt: now,
            updatedAt: now,
          },
          {
            matchId: matchDoc._id,
            name: "2nd Innings Mega Sprint",
            description: "Dream11 2nd Innings Contest — build a fresh chase XI!",
            category: "MEGA",
            inningsMode: "SECOND_INNINGS",
            entryCoins: 39,
            prizePoolCoins: 25000,
            maxParticipants: 1000,
            winnerCount: 500,
            maxEntriesPerUser: 6,
            guaranteed: true,
            isFlexible: true,
            autoClone: true,
            prizeDistribution: buildPrizeDistribution(25000, 500),
            joinedCount: 0,
            status: "OPEN",
            isPrivate: false,
            createdAt: now,
            updatedAt: now,
          },
        ]);
      }

      // Sync official squad if CricketData provides it (max 2 squad API hits per sync to protect free quota)
      if (norm.hasSquad && squadsSynced < 2) {
        const existingPlayers = await db
          .collection(COLLECTIONS.PLAYERS)
          .countDocuments({ realTeamId: { $in: [t1._id, t2._id] } });
        if (existingPlayers < 14) {
          const sqRes = await sportsApiRequest("match_squad", { id: norm.externalId });
          if (sqRes.ok && Array.isArray(sqRes.data)) {
            squadsSynced++;
            for (const sqTeam of sqRes.data) {
              const targetTeam =
                String(sqTeam.shortname || "").toUpperCase() === t1.shortName ||
                String(sqTeam.teamName || "").toLowerCase() === t1.name.toLowerCase()
                  ? t1
                  : t2;
              for (const rawPl of sqTeam.players || []) {
                const pl = normalizeExternalPlayer(rawPl);
                if (!pl.name) continue;
                await db.collection(COLLECTIONS.PLAYERS).updateOne(
                  { name: pl.name, realTeamId: targetTeam._id },
                  {
                    $setOnInsert: {
                      externalId: pl.externalId,
                      name: pl.name,
                      shortName: pl.shortName,
                      realTeamId: targetTeam._id,
                      teamShortName: targetTeam.shortName,
                      category: pl.category,
                      credits: pl.credits,
                      battingStyle: pl.battingStyle,
                      bowlingStyle: pl.bowlingStyle,
                      avatarUrl: rawPl.playerImg || "",
                      selectionPercent: 45,
                      recentPointsAvg: 40,
                      isAvailable: true,
                      createdAt: now,
                    },
                    $set: { updatedAt: now },
                  },
                  { upsert: true }
                );
              }
            }
          }
        }
      }
    }
  }

  return {
    ok: true,
    unconfigured: false,
    syncedCount,
    squadsSynced,
    skippedLockedCount,
    quotaInfo,
    message: `Synced ${syncedCount} official CricketData.org matches${
      skippedLockedCount > 0 ? ` (${skippedLockedCount} sync-locked match skipped)` : ""
    }${quotaInfo ? ` (${quotaInfo.hitsToday}/${quotaInfo.hitsLimit} daily API hits used)` : ""}!`,
  };
}
