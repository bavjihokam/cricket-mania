import { getDb, toObjectId } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import { recalculateMatchScores } from "@/lib/scoring/recalculator";

const STAT_FIELDS = [
  "runs",
  "ballsFaced",
  "fours",
  "sixes",
  "isOut",
  "oversBowled",
  "maidens",
  "runsConceded",
  "wickets",
  "lbwBowled",
  "dotBalls",
  "catches",
  "stumpings",
  "runOutDirect",
  "runOutAssisted",
  "inPlayingXI",
  "isImpactPlayer",
];

function cleanName(value) {
  return String(value || "").trim();
}

function normalizeStats(event = {}) {
  const out = {};
  for (const field of STAT_FIELDS) {
    if (event[field] === undefined || event[field] === null) continue;
    out[field] =
      typeof event[field] === "boolean"
        ? Boolean(event[field])
        : Number(event[field]) || 0;
  }
  return out;
}

/**
 * Imports a fully custom match (teams, squads, Playing XI and scorecard events)
 * from plain JSON. Re-importing the same customKey replaces only the events
 * created by this importer — the match itself is updated in place.
 */
export async function importCustomMatch(payload = {}, { dryRun = false } = {}) {
  const tournamentInput = payload.tournament || {};
  const teamsInput = Array.isArray(payload.teams) ? payload.teams : [];
  const matchInput = payload.match || {};
  const playersInput = payload.players || {};
  const xiInput = payload.playingXI || {};
  const eventsInput = Array.isArray(payload.events) ? payload.events : [];

  const errors = [];
  if (teamsInput.length !== 2) errors.push("Provide exactly 2 teams.");
  if (!cleanName(matchInput.startTime)) errors.push("match.startTime is required (ISO date).");
  if (eventsInput.length === 0) errors.push("Provide at least one entry in events[].");
  if (errors.length > 0) return { ok: false, error: errors.join(" ") };

  const db = await getDb();
  const now = new Date();
  const counts = { tournaments: 0, teams: 0, players: 0, events: 0 };

  // 1. Tournament (optional — created only when a name is supplied)
  let tournamentId = toObjectId(matchInput.tournamentId);
  if (!tournamentId && cleanName(tournamentInput.name)) {
    const tName = cleanName(tournamentInput.name);
    const existing = await db
      .collection(COLLECTIONS.TOURNAMENTS)
      .findOne({ name: tName });
    if (existing) {
      tournamentId = existing._id;
    } else if (dryRun) {
      tournamentId = "dry-tournament";
      counts.tournaments++;
    } else {
      const ins = await db.collection(COLLECTIONS.TOURNAMENTS).insertOne({
        name: tName,
        shortName: cleanName(tournamentInput.shortName) || tName.slice(0, 6).toUpperCase(),
        format: cleanName(tournamentInput.format || matchInput.format || "T20").toUpperCase(),
        season: cleanName(tournamentInput.season) || String(now.getUTCFullYear()),
        createdAt: now,
        updatedAt: now,
      });
      tournamentId = ins.insertedId;
      counts.tournaments++;
    }
  }
  if (!tournamentId) errors.push("tournament.name or match.tournamentId is required.");
  if (errors.length > 0) return { ok: false, error: errors.join(" ") };

  // 2. Real teams (upsert by shortName)
  const teamDocs = [];
  for (const t of teamsInput) {
    const shortName = cleanName(t.shortName).toUpperCase();
    const name = cleanName(t.name);
    if (!name || !shortName) {
      errors.push("Every team needs a name and shortName.");
      continue;
    }
    const existing = await db.collection(COLLECTIONS.REAL_TEAMS).findOne({ shortName });
    if (existing) {
      teamDocs.push(existing);
      continue;
    }
    if (dryRun) {
      teamDocs.push({ _id: toObjectId() || "dry-team", shortName, name });
      counts.teams++;
      continue;
    }
    const ins = await db.collection(COLLECTIONS.REAL_TEAMS).insertOne({
      name,
      shortName,
      primaryColor: cleanName(t.primaryColor) || "#071B2D",
      secondaryColor: cleanName(t.secondaryColor) || "#00D97E",
      logoUrl: cleanName(t.logoUrl) || "",
      createdAt: now,
      updatedAt: now,
    });
    teamDocs.push({ _id: ins.insertedId, shortName, name });
    counts.teams++;
  }
  if (errors.length > 0) return { ok: false, error: errors.join(" ") };

  // 3. Match (upsert by customKey so re-imports stay idempotent)
  const customKey = cleanName(matchInput.customKey) || `${teamDocs[0].shortName}-vs-${teamDocs[1].shortName}-${matchInput.startTime}`;
  const startTime = new Date(matchInput.startTime);
  if (Number.isNaN(startTime.getTime())) return { ok: false, error: "Invalid match.startTime." };

  const matchFields = {
    title: cleanName(matchInput.title) || `${teamDocs[0].name} vs ${teamDocs[1].name}`,
    tournamentId,
    team1Id: teamDocs[0]._id,
    team2Id: teamDocs[1]._id,
    team1Short: teamDocs[0].shortName,
    team2Short: teamDocs[1].shortName,
    format: cleanName(matchInput.format || "T20").toUpperCase(),
    status: cleanName(matchInput.status || "UPCOMING").toUpperCase(),
    startTime,
    deadlineAt: matchInput.deadlineAt ? new Date(matchInput.deadlineAt) : new Date(startTime.getTime() - 5 * 60 * 1000),
    venue: cleanName(matchInput.venue) || "Custom Ground",
    pitchReport: cleanName(matchInput.pitchReport) || "Custom pitch conditions.",
    isFeatured: Boolean(matchInput.isFeatured),
    isPublished: matchInput.isPublished !== false,
    isDemoData: matchInput.isDemoData !== false,
    dataSource: "ADMIN_CUSTOM",
    customKey,
    // Keep custom scorecard data safe from the official API cron.
    manualSyncLocked: matchInput.manualSyncLocked !== false,
    updatedAt: now,
  };

  let matchId = toObjectId(matchInput.matchId);
  if (!matchId) {
    const existing = await db
      .collection(COLLECTIONS.MATCHES)
      .findOne({ dataSource: "ADMIN_CUSTOM", customKey });
    matchId = existing?._id || null;
  }

  if (dryRun) {
    matchId = matchId || "dry-match";
  } else if (matchId) {
    await db.collection(COLLECTIONS.MATCHES).updateOne({ _id: matchId }, { $set: matchFields });
  } else {
    const ins = await db.collection(COLLECTIONS.MATCHES).insertOne({
      ...matchFields,
      createdAt: now,
    });
    matchId = ins.insertedId;
  }

  // 4. Players + Playing XI
  const playerByKey = new Map();
  for (let ti = 0; ti < teamDocs.length; ti++) {
    const team = teamDocs[ti];
    const key = team.shortName;
    const list = Array.isArray(playersInput[key]) ? playersInput[key] : [];
    for (const p of list) {
      const name = cleanName(p.name);
      if (!name) continue;
      const pkey = `${key}:${name.toLowerCase()}`;
      let player = playerByKey.get(pkey);
      if (!player) {
        player = await db.collection(COLLECTIONS.PLAYERS).findOne({
          realTeamId: team._id,
          name: { $regex: `^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" },
        });
      }
      if (!player && dryRun) {
        counts.players++;
      } else if (!player) {
        const ins = await db.collection(COLLECTIONS.PLAYERS).insertOne({
          name,
          shortName: cleanName(p.shortName) || name.split(/\s+/).slice(-1)[0],
          realTeamId: team._id,
          teamShortName: team.shortName,
          category: ["WK", "BAT", "AR", "BOWL"].includes(String(p.category || "").toUpperCase())
            ? String(p.category).toUpperCase()
            : "BAT",
          credits: Math.max(6.5, Math.min(11, Number(p.credits) || 8)),
          isAvailable: true,
          createdAt: now,
          updatedAt: now,
        });
        player = { _id: ins.insertedId, name };
        counts.players++;
      }
      if (!player) player = { _id: "dry-player", name };
      playerByKey.set(pkey, player);
    }
  }

  const xiNames = [
    ...(Array.isArray(xiInput[teamDocs[0].shortName]) ? xiInput[teamDocs[0].shortName] : []),
    ...(Array.isArray(xiInput[teamDocs[1].shortName]) ? xiInput[teamDocs[1].shortName] : []),
  ];
  const xiIds = [];
  for (const name of xiNames) {
    const found = [...playerByKey.values()].find((p) => p.name.toLowerCase() === cleanName(name).toLowerCase());
    if (found && String(found._id) !== "dry-player") xiIds.push(found._id);
  }
  if (!dryRun && xiIds.length > 0) {
    await db.collection(COLLECTIONS.PLAYING_XIS).updateOne(
      { matchId },
      {
        $set: {
          matchId,
          playerIds: xiIds,
          impactPlayerIds: [],
          announced: true,
          updatedAt: now,
        },
        $setOnInsert: { createdAt: now },
      },
      { upsert: true }
    );
  }

  // 5. Scorecard events — replace only custom-import events on re-import
  const eventDocs = eventsInput.map((ev, idx) => {
    const name = cleanName(ev.playerName || ev.name);
    const player = [...playerByKey.values()].find(
      (p) => p.name.toLowerCase() === name.toLowerCase()
    );
    const stats = normalizeStats(ev);
    return {
      matchId,
      playerId: player?._id || null,
      playerName: name,
      eventKey: `custom_import:${String(matchId)}:${idx}:${name.toLowerCase()}`,
      eventType: cleanName(ev.eventType || "FULL_PERFORMANCE").toUpperCase(),
      payload: {
        inPlayingXI: true,
        ...stats,
      },
      source: "ADMIN_CUSTOM",
      recordedBy: "import-custom-match",
      reason: cleanName(ev.reason || "Custom match data import") || "Custom match data import",
      status: "VERIFIED",
      createdAt: now,
    };
  });

  const unresolved = eventDocs.filter((e) => !e.playerId).map((e) => e.playerName);
  if (unresolved.length > 0) {
    return {
      ok: false,
      error: `Players in events[] not found in players{}: ${[...new Set(unresolved)].join(", ")}`,
    };
  }

  if (!dryRun) {
    await db.collection(COLLECTIONS.MATCH_EVENTS).deleteMany({
      matchId,
      source: "ADMIN_CUSTOM",
    });
    await db.collection(COLLECTIONS.MATCH_EVENTS).insertMany(eventDocs);
    counts.events = eventDocs.length;
  } else {
    counts.events = eventDocs.length;
  }

  let recalc = null;
  if (!dryRun) {
    recalc = await recalculateMatchScores(matchId.toString());
  }

  return {
    ok: true,
    dryRun: Boolean(dryRun),
    matchId: matchId.toString(),
    counts,
    recalc,
    message: dryRun
      ? "Dry run OK — no data was written."
      : `Custom match imported: ${counts.players} player(s), ${counts.events} event(s). Scores recalculated.`,
  };
}
