import { DEFAULT_SCORING_CONFIGS } from "./default-rules.js";

/**
 * Converts cricket overs notation (e.g., 3.4 = 3 overs + 4 balls) to decimal overs (3.6667)
 * for accurate economy rate calculation.
 */
export function cricketOversToDecimal(oversVal) {
  const num = Number(oversVal || 0);
  if (num <= 0) return 0;
  const wholeOvers = Math.floor(num);
  const balls = Math.round((num - wholeOvers) * 10);
  const clampedBalls = Math.min(5, Math.max(0, balls));
  return wholeOvers + clampedBalls / 6;
}

/**
 * Pure server-side fantasy points engine.
 * Given a player's aggregated match performance and a versioned scoring rule object,
 * returns exact total points and a fully explainable line-by-line breakdown.
 */
export function calculatePlayerFantasyPoints(stats, scoringConfig, playerCategory = "BAT") {
  const cfg = scoringConfig?.rules || DEFAULT_SCORING_CONFIGS.T20.rules;
  const breakdown = [];
  let total = 0;

  const addLine = (category, label, value, pts) => {
    const rounded = Math.round(pts * 100) / 100;
    if (rounded === 0) return;
    breakdown.push({ category, label, value, points: rounded });
    total += rounded;
  };

  // 1. Participation
  if (stats.inPlayingXI) {
    addLine("PARTICIPATION", "Announced in Playing XI", "Yes", cfg.participation?.playingXI ?? 4);
  }
  if (stats.isImpactPlayer && !stats.inPlayingXI) {
    addLine("PARTICIPATION", "Impact Player", "Yes", cfg.participation?.impactPlayer ?? 4);
  }

  // 2. Batting
  const runs = Number(stats.runs || 0);
  const ballsFaced = Number(stats.ballsFaced || 0);
  const fours = Number(stats.fours || 0);
  const sixes = Number(stats.sixes || 0);
  const isOut = Boolean(stats.isOut);

  if (runs > 0) {
    addLine("BATTING", "Runs Scored", runs, runs * (cfg.batting?.perRun ?? 1));
  }
  if (fours > 0) {
    addLine("BATTING", "Boundary Bonus (4s)", fours, fours * (cfg.batting?.boundaryFour ?? 1));
  }
  if (sixes > 0) {
    addLine("BATTING", "Six Bonus (6s)", sixes, sixes * (cfg.batting?.boundarySix ?? 2));
  }

  // Only highest milestone applies (standard fantasy cricket scoring)
  if (runs >= 100 && (cfg.batting?.centuryBonus ?? 0) > 0) {
    addLine("BATTING", "Century Bonus (100+)", runs, cfg.batting.centuryBonus);
  } else if (runs >= 50 && (cfg.batting?.halfCenturyBonus ?? 0) > 0) {
    addLine("BATTING", "Half-Century Bonus (50+)", runs, cfg.batting.halfCenturyBonus);
  } else if (runs >= 30 && (cfg.batting?.thirtyBonus ?? 0) > 0) {
    addLine("BATTING", "30 Run Bonus", runs, cfg.batting.thirtyBonus);
  }

  // Duck penalty applies to batters, WK, and AR (bowlers exempt in standard rules)
  if (isOut && runs === 0 && playerCategory !== "BOWL") {
    addLine("BATTING", "Dismissal for a Duck", "0 (Out)", cfg.batting?.duckPenalty ?? -2);
  }

  // Strike rate bonus/penalty
  const minBallsSR = Number(cfg.batting?.minBallsForStrikeRate ?? 10);
  if (ballsFaced >= minBallsSR && playerCategory !== "BOWL" && Array.isArray(cfg.batting?.strikeRateBands)) {
    const sr = (runs / ballsFaced) * 100;
    const band = cfg.batting.strikeRateBands.find((b) => sr >= b.min && sr <= b.max);
    if (band) {
      addLine("BATTING", band.label || "Strike Rate", `${sr.toFixed(1)} SR`, band.points);
    }
  }

  // 3. Bowling
  const wickets = Number(stats.wickets || 0);
  const lbwBowled = Number(stats.lbwBowled || 0);
  const maidens = Number(stats.maidens || 0);
  const dotBalls = Number(stats.dotBalls || 0);
  const oversBowled = Number(stats.oversBowled || 0);
  const runsConceded = Number(stats.runsConceded || 0);

  if (wickets > 0) {
    addLine("BOWLING", "Wickets Taken", wickets, wickets * (cfg.bowling?.perWicket ?? 25));
  }
  if (lbwBowled > 0) {
    addLine(
      "BOWLING",
      "Bonus (LBW / Bowled)",
      lbwBowled,
      lbwBowled * (cfg.bowling?.lbwBowledBonus ?? 8)
    );
  }
  if (maidens > 0 && (cfg.bowling?.maidenOver ?? 0) !== 0) {
    addLine("BOWLING", "Maiden Overs", maidens, maidens * cfg.bowling.maidenOver);
  }
  if (dotBalls > 0 && (cfg.bowling?.perDotBall ?? 0) !== 0) {
    addLine("BOWLING", "Dot Balls", dotBalls, dotBalls * cfg.bowling.perDotBall);
  }

  // Highest wicket haul milestone applies
  if (wickets >= 5 && (cfg.bowling?.fiveWicketBonus ?? 0) > 0) {
    addLine("BOWLING", "5 Wicket Haul Bonus", wickets, cfg.bowling.fiveWicketBonus);
  } else if (wickets >= 4 && (cfg.bowling?.fourWicketBonus ?? 0) > 0) {
    addLine("BOWLING", "4 Wicket Haul Bonus", wickets, cfg.bowling.fourWicketBonus);
  } else if (wickets >= 3 && (cfg.bowling?.threeWicketBonus ?? 0) > 0) {
    addLine("BOWLING", "3 Wicket Haul Bonus", wickets, cfg.bowling.threeWicketBonus);
  }

  // Economy rate bonus/penalty
  const decimalOvers = cricketOversToDecimal(oversBowled);
  const minOversEcon = Number(cfg.bowling?.minOversForEconomy ?? 2);
  if (decimalOvers >= minOversEcon && Array.isArray(cfg.bowling?.economyBands)) {
    const econ = runsConceded / decimalOvers;
    const band = cfg.bowling.economyBands.find((b) => econ >= b.min && econ <= b.max);
    if (band) {
      addLine("BOWLING", band.label || "Economy Rate", `${econ.toFixed(2)} ER`, band.points);
    }
  }

  // 4. Fielding
  const catches = Number(stats.catches || 0);
  const stumpings = Number(stats.stumpings || 0);
  const runOutDirect = Number(stats.runOutDirect || 0);
  const runOutAssisted = Number(stats.runOutAssisted || 0);

  if (catches > 0) {
    addLine("FIELDING", "Catches", catches, catches * (cfg.fielding?.perCatch ?? 8));
    if (catches >= 3 && (cfg.fielding?.threeCatchBonus ?? 0) > 0) {
      addLine("FIELDING", "3+ Catch Bonus", catches, cfg.fielding.threeCatchBonus);
    }
  }
  if (stumpings > 0) {
    addLine("FIELDING", "Stumpings", stumpings, stumpings * (cfg.fielding?.stumping ?? 12));
  }
  if (runOutDirect > 0) {
    addLine(
      "FIELDING",
      "Run Out (Direct Hit)",
      runOutDirect,
      runOutDirect * (cfg.fielding?.runOutDirect ?? 12)
    );
  }
  if (runOutAssisted > 0) {
    addLine(
      "FIELDING",
      "Run Out (Thrower/Catcher)",
      runOutAssisted,
      runOutAssisted * (cfg.fielding?.runOutAssisted ?? 6)
    );
  }

  return {
    totalPoints: Math.round(total * 100) / 100,
    breakdown,
  };
}

/**
 * Calculates total team points using Captain (2x) and Vice-Captain (1.5x) multipliers.
 */
export function calculateFantasyTeamScore(fantasyTeam, playerPointsMap, multipliers = {}) {
  const capMult = Number(multipliers.captain ?? 2);
  const vcMult = Number(multipliers.viceCaptain ?? 1.5);
  let total = 0;
  const playerScores = [];

  for (const pid of fantasyTeam.playerIds || []) {
    const idStr = String(pid);
    const basePts = Number(playerPointsMap.get(idStr)?.totalPoints ?? 0);
    let multiplier = 1;
    let roleTag = null;
    if (idStr === String(fantasyTeam.captainId)) {
      multiplier = capMult;
      roleTag = "C";
    } else if (idStr === String(fantasyTeam.viceCaptainId)) {
      multiplier = vcMult;
      roleTag = "VC";
    }
    const effectivePoints = Math.round(basePts * multiplier * 100) / 100;
    total += effectivePoints;
    playerScores.push({
      playerId: idStr,
      basePoints: basePts,
      multiplier,
      roleTag,
      effectivePoints,
    });
  }

  return {
    totalPoints: Math.round(total * 100) / 100,
    playerScores,
  };
}
