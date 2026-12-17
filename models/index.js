import { DEFAULT_APP_SETTINGS } from "../lib/db/collections.js";

/**
 * Validates a fantasy cricket team against configurable rules (default: 11 players,
 * 100 max credits, max 7 per real team, WK 1-4, BAT 3-6, AR 1-4, BOWL 3-6, valid C & VC).
 * Used on both server (authoritative) and client (instant UX feedback).
 */
export function validateFantasyTeamComposition({
  selectedPlayers,
  captainId,
  viceCaptainId,
  teamRules = DEFAULT_APP_SETTINGS.teamRules,
  requireCaptains = true,
}) {
  const errors = [];
  const rules = teamRules || DEFAULT_APP_SETTINGS.teamRules;
  const totalRequired = Number(rules.totalPlayers || 11);
  const maxCredits = Number(rules.maxCredits || 100);
  const maxPerRealTeam = Number(rules.maxPerRealTeam || 7);
  const catRules = rules.categories || DEFAULT_APP_SETTINGS.teamRules.categories;

  if (!Array.isArray(selectedPlayers)) {
    return { valid: false, errors: ["Invalid player selection"], summary: null };
  }

  // Deduplicate check
  const idSet = new Set(selectedPlayers.map((p) => String(p._id || p.id)));
  if (idSet.size !== selectedPlayers.length) {
    errors.push("Duplicate players are not allowed in a fantasy team.");
  }

  let creditsUsed = 0;
  const categoryCounts = { WK: 0, BAT: 0, AR: 0, BOWL: 0 };
  const realTeamCounts = {};

  for (const player of selectedPlayers) {
    creditsUsed += Number(player.credits || 0);
    const cat = player.category;
    if (cat in categoryCounts) {
      categoryCounts[cat] += 1;
    }
    const rtId = String(player.realTeamId || player.teamShortName || "UNKNOWN");
    realTeamCounts[rtId] = (realTeamCounts[rtId] || 0) + 1;
  }

  creditsUsed = Math.round(creditsUsed * 10) / 10;
  const creditsRemaining = Math.round((maxCredits - creditsUsed) * 10) / 10;

  if (selectedPlayers.length !== totalRequired) {
    errors.push(`Select exactly ${totalRequired} players (currently ${selectedPlayers.length}).`);
  }

  if (creditsUsed > maxCredits + 0.001) {
    errors.push(`Total credits (${creditsUsed}) exceed maximum allowed (${maxCredits}).`);
  }

  for (const [teamId, count] of Object.entries(realTeamCounts)) {
    if (count > maxPerRealTeam) {
      errors.push(`Maximum ${maxPerRealTeam} players allowed from a single real-world team.`);
      break;
    }
  }

  for (const [cat, bounds] of Object.entries(catRules)) {
    const count = categoryCounts[cat] || 0;
    if (count < bounds.min) {
      errors.push(`Select at least ${bounds.min} ${bounds.label} (${cat}).`);
    }
    if (count > bounds.max) {
      errors.push(`Select at most ${bounds.max} ${bounds.label} (${cat}).`);
    }
  }

  if (requireCaptains) {
    if (!captainId || !idSet.has(String(captainId))) {
      errors.push("Select a Captain (2x) from your 11 chosen players.");
    }
    if (!viceCaptainId || !idSet.has(String(viceCaptainId))) {
      errors.push("Select a Vice-Captain (1.5x) from your 11 chosen players.");
    }
    if (captainId && viceCaptainId && String(captainId) === String(viceCaptainId)) {
      errors.push("Captain and Vice-Captain must be two different players.");
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    summary: {
      totalSelected: selectedPlayers.length,
      totalRequired,
      creditsUsed,
      creditsRemaining,
      categoryCounts,
      realTeamCounts,
    },
  };
}

/**
 * Generates transparent prize distribution tiers in virtual Mania Coins.
 */
export function buildPrizeDistribution(prizePoolCoins, winnerCount) {
  const pool = Math.max(0, Math.round(Number(prizePoolCoins || 0)));
  const winners = Math.max(1, Math.round(Number(winnerCount || 1)));
  if (pool === 0) {
    return [{ rankFrom: 1, rankTo: winners, prizeCoins: 0, label: "Bragging Rights & XP" }];
  }
  if (winners === 1) {
    return [{ rankFrom: 1, rankTo: 1, prizeCoins: pool, label: "Rank #1" }];
  }
  if (winners === 2) {
    const first = Math.round(pool * 0.65);
    const second = pool - first;
    return [
      { rankFrom: 1, rankTo: 1, prizeCoins: first, label: "Rank #1" },
      { rankFrom: 2, rankTo: 2, prizeCoins: second, label: "Rank #2" },
    ];
  }
  if (winners === 3) {
    const first = Math.round(pool * 0.5);
    const second = Math.round(pool * 0.3);
    const third = pool - first - second;
    return [
      { rankFrom: 1, rankTo: 1, prizeCoins: first, label: "Rank #1" },
      { rankFrom: 2, rankTo: 2, prizeCoins: second, label: "Rank #2" },
      { rankFrom: 3, rankTo: 3, prizeCoins: third, label: "Rank #3" },
    ];
  }

  const first = Math.round(pool * 0.35);
  const second = Math.round(pool * 0.2);
  const third = Math.round(pool * 0.12);
  const remainingPool = Math.max(0, pool - first - second - third);
  const restCount = winners - 3;
  const perRest = Math.max(1, Math.floor(remainingPool / restCount));

  return [
    { rankFrom: 1, rankTo: 1, prizeCoins: first, label: "Rank #1" },
    { rankFrom: 2, rankTo: 2, prizeCoins: second, label: "Rank #2" },
    { rankFrom: 3, rankTo: 3, prizeCoins: third, label: "Rank #3" },
    {
      rankFrom: 4,
      rankTo: winners,
      prizeCoins: perRest,
      label: `Rank #4 – #${winners}`,
    },
  ];
}

export function getPrizeForRank(prizeDistribution, rank) {
  if (!Array.isArray(prizeDistribution) || !rank) return 0;
  const tier = prizeDistribution.find((t) => rank >= t.rankFrom && rank <= t.rankTo);
  return tier ? Number(tier.prizeCoins || 0) : 0;
}

/**
 * Computes a Dream11-inspired Fantasy Skill Score (0–999), Career Tier, Win Rate %,
 * and unlockable achievement badges purely from real MongoDB user records.
 */
export function computeSkillScore({ teamsCount = 0, entriesCount = 0, winsCount = 0, totalPoints = 0, referralsCount = 0 }) {
  const winRate = entriesCount > 0 ? Math.round((winsCount / entriesCount) * 100) : 0;
  const avgPoints = teamsCount > 0 ? Math.round(totalPoints / teamsCount) : 0;

  // Skill score formula bounded to 300–999 once active (or 150 starter)
  const base = teamsCount === 0 && entriesCount === 0 ? 150 : 320;
  const score = Math.min(
    999,
    Math.round(
      base +
        Math.min(260, winRate * 2.6) +
        Math.min(220, avgPoints * 0.45) +
        Math.min(120, entriesCount * 12) +
        Math.min(79, teamsCount * 8)
    )
  );

  let tier = "Rookie Batter";
  if (score >= 820) tier = "Hall of Fame Legend";
  else if (score >= 700) tier = "Champions Captain";
  else if (score >= 560) tier = "Pro All-Rounder";
  else if (score >= 420) tier = "Club Tactician";

  const badges = [
    { key: "first_xi", label: "First XI", desc: "Created your first Fantasy XI", unlocked: teamsCount >= 1 },
    { key: "squad_builder", label: "Squad Tactician", desc: "Created 3+ Fantasy Teams", unlocked: teamsCount >= 3 },
    { key: "arena_debut", label: "Contest Debut", desc: "Joined your first Contest", unlocked: entriesCount >= 1 },
    { key: "podium_winner", label: "Champion", desc: "Won a Fantasy Contest", unlocked: winsCount >= 1 },
    { key: "points_500", label: "500+ Club", desc: "Accumulated 500+ Fantasy Points", unlocked: totalPoints >= 500 },
    { key: "captain_scout", label: "Team Recruiter", desc: "Invited 1+ friend via Referral", unlocked: referralsCount >= 1 },
  ];

  return { skillScore: score, tier, winRate, avgPoints, badges };
}

export const DAILY_QUESTS = [
  {
    key: "daily_checkin",
    title: "Daily Stadium Check-In",
    description: "Log in and check today's match schedule",
    rewardCoins: 50,
    requirementText: "Available once daily",
  },
  {
    key: "create_team",
    title: "Draft a Fantasy XI Today",
    description: "Create or update at least 1 Fantasy Team today",
    rewardCoins: 25,
    requirementText: "Create 1 team today",
  },
  {
    key: "join_contest",
    title: "Enter Any Contest",
    description: "Join at least 1 Practice or Cash contest today",
    rewardCoins: 30,
    requirementText: "Join 1 contest today",
  },
  {
    key: "multi_team",
    title: "Multi-Team Strategist",
    description: "Maintain at least 2 Fantasy Teams on your account",
    rewardCoins: 40,
    requirementText: "Own 2+ teams",
  },
];

export const CHAMPIONS_CLUB_TIERS = [
  {
    key: "BRONZE",
    name: "Bronze Club",
    minEntries: 0,
    dcBoostPct: 0,
    color: "#B45309",
    perks: ["Standard 10% DreamCoins on contest entries", "Daily Practice Bonus & Quests"],
  },
  {
    key: "SILVER",
    name: "Silver Club",
    minEntries: 5,
    dcBoostPct: 10,
    color: "#64748B",
    perks: ["+10% Extra DreamCoins on every contest", "Access to ₹25 OFF Silver Passes"],
  },
  {
    key: "GOLD",
    name: "Gold Club",
    minEntries: 15,
    dcBoostPct: 20,
    color: "#D97706",
    perks: ["+20% Extra DreamCoins on every contest", "Priority Withdrawal Queue Badge", "Exclusive 50% Mega Passes"],
  },
  {
    key: "PLATINUM",
    name: "Platinum Club",
    minEntries: 40,
    dcBoostPct: 35,
    color: "#0284C7",
    perks: ["+35% Extra DreamCoins on every contest", "Zero-Wait VIP Support Desk", "Monthly ₹100 Grand League Pass"],
  },
  {
    key: "LEGEND",
    name: "Legend Club",
    minEntries: 100,
    dcBoostPct: 50,
    color: "#00B86B",
    perks: ["+50% Extra DreamCoins on every contest", "VIP Hall of Fame Profile Crown", "Exclusive Legend Cashback Drops"],
  },
];

export function computeChampionsClubTier({ entriesCount = 0, lifetimeSpent = 0, dreamCoins = 0 }) {
  const effectiveScore = Math.max(Number(entriesCount || 0), Math.floor(Number(lifetimeSpent || 0) / 150));
  let currentIdx = 0;
  for (let i = 0; i < CHAMPIONS_CLUB_TIERS.length; i++) {
    if (effectiveScore >= CHAMPIONS_CLUB_TIERS[i].minEntries) currentIdx = i;
  }
  const current = CHAMPIONS_CLUB_TIERS[currentIdx];
  const next = CHAMPIONS_CLUB_TIERS[currentIdx + 1] || null;
  const progressPct = next
    ? Math.min(
        100,
        Math.round(
          ((effectiveScore - current.minEntries) / Math.max(1, next.minEntries - current.minEntries)) * 100
        )
      )
    : 100;

  return {
    ...current,
    entriesCount,
    dreamCoins,
    nextTier: next,
    remainingToNext: next ? Math.max(0, next.minEntries - effectiveScore) : 0,
    progressPct,
    allTiers: CHAMPIONS_CLUB_TIERS,
  };
}


