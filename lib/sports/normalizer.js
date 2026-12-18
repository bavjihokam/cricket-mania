/**
 * Normalizes external cricket API payloads (CricAPI / CricketData / generic REST)
 * into Cricket Mania's canonical MongoDB models.
 */
export function normalizeMatchFormat(rawFormat) {
  const f = String(rawFormat || "").toUpperCase();
  if (f.includes("TEST")) return "TEST";
  if (f.includes("ODI") || f.includes("ONE DAY")) return "ODI";
  return "T20";
}

export function normalizeMatchStatus(raw) {
  if (raw?.matchEnded) return "COMPLETED";
  if (raw?.matchStarted) return "LIVE";
  const s = String(raw?.status || "").toUpperCase();
  if (
    s.includes("LIVE") ||
    s.includes("IN PROGRESS") ||
    s.includes("OPTED") ||
    s.includes("OPT TO") ||
    s.includes("NEED ") ||
    s.includes("TRAIL BY") ||
    s.includes("LEAD BY") ||
    s.includes("INNINGS BREAK") ||
    s.includes("STUMPS")
  ) {
    return "LIVE";
  }
  if (s.includes("WON") || s.includes("COMPLETED") || s.includes("TIED") || s.includes("NO RESULT") || s.includes("ABANDONED")) {
    return "COMPLETED";
  }
  return "UPCOMING";
}

export function isConfirmedTwoTeamMatch(raw) {
  const teams = Array.isArray(raw?.teams) ? raw.teams : [];
  const teamInfo = Array.isArray(raw?.teamInfo) ? raw.teamInfo : [];
  const names = teamInfo.length >= 2 ? teamInfo.map((t) => t?.name || "") : teams;
  if (names.length < 2) return false;
  return names.slice(0, 2).every((n) => {
    const clean = String(n || "").trim().toLowerCase();
    return clean && clean !== "tbc" && clean !== "tbd" && !clean.includes("winner of");
  });
}

function parseGmtDate(rawGmt) {
  if (!rawGmt) return new Date(Date.now() + 3600_000);
  const s = String(rawGmt).trim();
  const iso = /[zZ]|[+-]\d{2}:?\d{2}$/.test(s) ? s : `${s}Z`;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? new Date(Date.now() + 3600_000) : d;
}

function extractSeriesName(matchTitle) {
  const parts = String(matchTitle || "")
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length >= 3) {
    return parts.slice(2).join(", ");
  }
  return "Official Cricket Series";
}

export function normalizeExternalMatch(raw) {
  const teams = Array.isArray(raw?.teams) ? raw.teams : [];
  const teamInfo = Array.isArray(raw?.teamInfo) ? raw.teamInfo : [];
  const scores = Array.isArray(raw?.score) ? raw.score : [];

  const t1Name = teamInfo[0]?.name || teams[0] || "Team A";
  const t2Name = teamInfo[1]?.name || teams[1] || "Team B";
  const t1Short = (
    teamInfo[0]?.shortname ||
    t1Name
      .split(/\s+/)
      .map((w) => w[0])
      .join("")
      .slice(0, 4)
  ).toUpperCase();
  const t2Short = (
    teamInfo[1]?.shortname ||
    t2Name
      .split(/\s+/)
      .map((w) => w[0])
      .join("")
      .slice(0, 4)
  ).toUpperCase();

  const startTime = parseGmtDate(raw?.dateTimeGMT);
  const seriesName = extractSeriesName(raw?.name);

  return {
    externalId: String(raw?.id || raw?.match_id || ""),
    title: raw?.name || `${t1Name} vs ${t2Name}`,
    seriesName,
    format: normalizeMatchFormat(raw?.matchType),
    status: normalizeMatchStatus(raw),
    statusText: raw?.status || "",
    venue: raw?.venue || "International Cricket Stadium",
    startTime,
    hasSquad: Boolean(raw?.hasSquad),
    fantasyEnabled: Boolean(raw?.fantasyEnabled),
    team1: { name: t1Name, shortName: t1Short, logoUrl: teamInfo[0]?.img || "" },
    team2: { name: t2Name, shortName: t2Short, logoUrl: teamInfo[1]?.img || "" },
    liveScore: {
      team1Score: scores[0] ? `${scores[0].r}/${scores[0].w}` : "",
      team1Overs: scores[0] ? `${scores[0].o} ov` : "",
      team2Score: scores[1] ? `${scores[1].r}/${scores[1].w}` : "",
      team2Overs: scores[1] ? `${scores[1].o} ov` : "",
      summary: raw?.status || "",
    },
    isDemoData: false,
    dataSource: "SPORTS_API",
  };
}

export function normalizeExternalPlayer(raw) {
  const role = String(raw?.role || "").toUpperCase();
  let category = "BAT";
  if (role.includes("WK") || role.includes("WICKET")) category = "WK";
  else if (role.includes("ALL")) category = "AR";
  else if (role.includes("BOWL")) category = "BOWL";

  return {
    externalId: String(raw?.id || ""),
    name: raw?.name || "Unnamed Player",
    shortName: raw?.name ? raw.name.split(" ").slice(-1)[0] : "Player",
    category,
    battingStyle: raw?.battingStyle || "Right-hand bat",
    bowlingStyle: raw?.bowlingStyle || "",
    credits: 8.5,
  };
}

function buildNormalizedInningsStats(inningsList) {
  const playerStats = new Map();

  const ensure = (name) => {
    const key = String(name || "").trim();
    if (!key) return null;
    if (!playerStats.has(key)) {
      playerStats.set(key, {
        playerName: key,
        inPlayingXI: true,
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
    return playerStats.get(key);
  };

  for (const inn of inningsList) {
    for (const bat of inn?.batting || []) {
      const p = ensure(bat?.batsman?.name || bat?.batsmanName);
      if (!p) continue;
      p.runs += Number(bat.r || 0);
      p.ballsFaced += Number(bat.b || 0);
      p.fours += Number(bat["4s"] || 0);
      p.sixes += Number(bat["6s"] || 0);
      const dismissal = String(bat["dismissal-text"] || "").toLowerCase();
      if (dismissal && !dismissal.includes("not out")) p.isOut = true;
    }
    for (const bowl of inn?.bowling || []) {
      const p = ensure(bowl?.bowler?.name || bowl?.bowlerName);
      if (!p) continue;
      p.oversBowled = Number(bowl.o || p.oversBowled);
      p.maidens += Number(bowl.m || 0);
      p.runsConceded += Number(bowl.r || 0);
      p.wickets += Number(bowl.w || 0);
    }
    for (const fld of inn?.catching || []) {
      const p = ensure(fld?.catcher?.name || fld?.catcherName);
      if (!p) continue;
      p.catches += Number(fld.catch || 0);
      p.stumpings += Number(fld.stumped || 0);
      p.runOutAssisted += Number(fld.runout || 0);
    }
  }

  return Array.from(playerStats.values());
}

/** Full-match aggregate (legacy behaviour) — used by FULL_MATCH fantasy teams. */
export function normalizeExternalScorecard(raw) {
  const innings = Array.isArray(raw?.scorecard) ? raw.scorecard : [];
  return buildNormalizedInningsStats(innings);
}

/**
 * Per-innings snapshots — used by SECOND_INNINGS fantasy teams so their points
 * come only from the 2nd innings instead of the whole match.
 */
export function normalizeExternalScorecardByInnings(raw) {
  const innings = Array.isArray(raw?.scorecard) ? raw.scorecard : [];
  return innings.map((inn, idx) => ({
    innings: idx + 1,
    stats: buildNormalizedInningsStats([inn]),
  }));
}
