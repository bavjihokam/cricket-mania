import { getDb, toObjectId, serializeDoc } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import { escapeRegex } from "@/lib/utils/helpers";

/**
 * Hydrates a list of matches with realTeams, tournament, contest counts,
 * and Playing XI announcement status (for Dream11 "LINEUPS OUT" badges).
 */
export async function getHydratedMatches({
  status = null,
  tournamentId = null,
  search = "",
  featuredOnly = false,
  includeUnpublished = false,
  limit = 40,
} = {}) {
  const db = await getDb();
  const query = {};
  if (!includeUnpublished) query.isPublished = { $ne: false };
  if (status && status !== "ALL") query.status = status;
  if (tournamentId && tournamentId !== "ALL") {
    const tid = toObjectId(tournamentId);
    if (tid) query.tournamentId = tid;
  }
  if (featuredOnly) query.isFeatured = true;
  if (search && search.trim()) {
    const rx = new RegExp(escapeRegex(search.trim()), "i");
    query.$or = [
      { title: rx },
      { venue: rx },
      { team1Short: rx },
      { team2Short: rx },
      { format: rx },
    ];
  }

  const matches = await db
    .collection(COLLECTIONS.MATCHES)
    .find(query)
    .sort({ status: 1, startTime: 1 })
    .limit(limit)
    .toArray();

  if (matches.length === 0) return [];

  const teamIds = [
    ...new Set(
      matches.flatMap((m) => [m.team1Id?.toString(), m.team2Id?.toString()]).filter(Boolean)
    ),
  ].map(toObjectId);
  const tournamentIds = [
    ...new Set(matches.map((m) => m.tournamentId?.toString()).filter(Boolean)),
  ].map(toObjectId);
  const matchIds = matches.map((m) => m._id);

  const [teams, tournaments, contestAgg, playingXIs] = await Promise.all([
    db.collection(COLLECTIONS.REAL_TEAMS).find({ _id: { $in: teamIds } }).toArray(),
    db.collection(COLLECTIONS.TOURNAMENTS).find({ _id: { $in: tournamentIds } }).toArray(),
    db
      .collection(COLLECTIONS.CONTESTS)
      .aggregate([
        { $match: { matchId: { $in: matchIds }, status: { $ne: "CANCELLED" } } },
        {
          $group: {
            _id: "$matchId",
            contestCount: { $sum: 1 },
            maxPrizePool: { $max: "$prizePoolCoins" },
            totalJoined: { $sum: "$joinedCount" },
          },
        },
      ])
      .toArray(),
    db.collection(COLLECTIONS.PLAYING_XIS).find({ matchId: { $in: matchIds } }).toArray(),
  ]);

  const teamMap = new Map(teams.map((t) => [t._id.toString(), t]));
  const tourMap = new Map(tournaments.map((t) => [t._id.toString(), t]));
  const cMap = new Map(contestAgg.map((c) => [c._id.toString(), c]));
  const xiMap = new Map(playingXIs.map((x) => [x.matchId.toString(), Boolean(x.announced)]));

  const rankOrder = { LIVE: 0, UPCOMING: 1, COMPLETED: 2, CANCELLED: 3 };
  const hydrated = matches.map((m) => {
    const cStat = cMap.get(m._id.toString());
    return {
      ...m,
      team1: teamMap.get(m.team1Id?.toString()) || {
        name: m.team1Short || "Team 1",
        shortName: m.team1Short || "T1",
        logoUrl: "/images/teams/default.svg",
        primaryColor: "#071B2D",
      },
      team2: teamMap.get(m.team2Id?.toString()) || {
        name: m.team2Short || "Team 2",
        shortName: m.team2Short || "T2",
        logoUrl: "/images/teams/default.svg",
        primaryColor: "#00B86B",
      },
      tournament: tourMap.get(m.tournamentId?.toString()) || {
        name: "Cricket Mania Series",
        shortName: "CM Series",
      },
      contestCount: cStat?.contestCount || 0,
      maxPrizePool: cStat?.maxPrizePool || 0,
      totalJoined: cStat?.totalJoined || 0,
      lineupsAnnounced: xiMap.get(m._id.toString()) || false,
    };
  });

  hydrated.sort((a, b) => {
    const oa = rankOrder[a.status] ?? 9;
    const ob = rankOrder[b.status] ?? 9;
    if (oa !== ob) return oa - ob;
    if (a.status === "COMPLETED") {
      return new Date(b.startTime).getTime() - new Date(a.startTime).getTime();
    }
    return new Date(a.startTime).getTime() - new Date(b.startTime).getTime();
  });

  return serializeDoc(hydrated);
}

/**
 * Returns user's active (Live/Upcoming/Recent) matches for the Dream11 Home "My Matches" carousel.
 */
export async function getUserActiveMatchesStrip(userId) {
  const uid = toObjectId(userId);
  if (!uid) return [];
  const db = await getDb();

  const [teams, entries] = await Promise.all([
    db.collection(COLLECTIONS.FANTASY_TEAMS).find({ userId: uid }).toArray(),
    db
      .collection(COLLECTIONS.CONTEST_ENTRIES)
      .find({ userId: uid, status: { $ne: "CANCELLED" } })
      .toArray(),
  ]);

  const matchIds = [
    ...new Set([
      ...teams.map((t) => t.matchId.toString()),
      ...entries.map((e) => e.matchId.toString()),
    ]),
  ].map(toObjectId);

  if (matchIds.length === 0) return [];

  const matches = await db
    .collection(COLLECTIONS.MATCHES)
    .find({ _id: { $in: matchIds } })
    .toArray();

  const teamIds = [
    ...new Set(matches.flatMap((m) => [m.team1Id?.toString(), m.team2Id?.toString()]).filter(Boolean)),
  ].map(toObjectId);
  const realTeams = await db.collection(COLLECTIONS.REAL_TEAMS).find({ _id: { $in: teamIds } }).toArray();
  const rtMap = new Map(realTeams.map((t) => [t._id.toString(), t]));

  const order = { LIVE: 0, UPCOMING: 1, COMPLETED: 2 };
  const items = matches
    .map((m) => {
      const mid = m._id.toString();
      const mTeams = teams.filter((t) => t.matchId.toString() === mid);
      const mEntries = entries.filter((e) => e.matchId.toString() === mid);
      const bestPts = Math.max(0, ...mTeams.map((t) => Number(t.totalPoints || 0)));
      const ranks = mEntries.map((e) => Number(e.rank || 0)).filter((r) => r > 0);
      return {
        match: {
          ...m,
          team1: rtMap.get(m.team1Id?.toString()) || { shortName: m.team1Short, logoUrl: "/images/teams/default.svg" },
          team2: rtMap.get(m.team2Id?.toString()) || { shortName: m.team2Short, logoUrl: "/images/teams/default.svg" },
        },
        teamCount: mTeams.length,
        contestCount: mEntries.length,
        bestPoints: bestPts,
        bestRank: ranks.length ? Math.min(...ranks) : null,
        primaryContestId: mEntries[0]?.contestId?.toString() || null,
      };
    })
    .sort((a, b) => (order[a.match.status] ?? 9) - (order[b.match.status] ?? 9));

  return serializeDoc(items.slice(0, 6));
}

/**
 * Fetches complete match detail package: match, teams, tournament, squad players
 * (with real %C / %VC ownership stats), playingXI, contests, playerPoints,
 * full batting/bowling scorecard, Dream Team XI, and user's teams & entries.
 */
export async function getMatchDetailBundle(matchId, userId = null) {
  const mid = toObjectId(matchId);
  if (!mid) return null;

  const db = await getDb();
  const match = await db.collection(COLLECTIONS.MATCHES).findOne({ _id: mid });
  if (!match) return null;

  const [team1, team2, tournament, players, playingXI, contests, playerPoints, secondInningsPlayerPoints, allMatchTeams] =
    await Promise.all([
      db.collection(COLLECTIONS.REAL_TEAMS).findOne({ _id: match.team1Id }),
      db.collection(COLLECTIONS.REAL_TEAMS).findOne({ _id: match.team2Id }),
      db.collection(COLLECTIONS.TOURNAMENTS).findOne({ _id: match.tournamentId }),
      db
        .collection(COLLECTIONS.PLAYERS)
        .find({ realTeamId: { $in: [match.team1Id, match.team2Id] }, isAvailable: { $ne: false } })
        .sort({ credits: -1, selectionPercent: -1 })
        .toArray(),
      db.collection(COLLECTIONS.PLAYING_XIS).findOne({ matchId: mid }),
      db
        .collection(COLLECTIONS.CONTESTS)
        .find({ matchId: mid, status: { $ne: "CANCELLED" } })
        .sort({ prizePoolCoins: -1, entryCoins: 1 })
        .toArray(),
      db.collection(COLLECTIONS.PLAYER_POINTS).find({ matchId: mid }).toArray(),
      db.collection(COLLECTIONS.SECOND_INNINGS_PLAYER_POINTS).find({ matchId: mid }).toArray(),
      db
        .collection(COLLECTIONS.FANTASY_TEAMS)
        .find({ matchId: mid }, { projection: { captainId: 1, viceCaptainId: 1, playerIds: 1 } })
        .toArray(),
    ]);

  let userTeams = [];
  let userEntries = [];
  let userCoupons = [];
  let followingIds = [];
  if (userId) {
    const uid = toObjectId(userId);
    if (uid) {
      const [uTeams, uEntries, uCoupons, uFollows] = await Promise.all([
        db
          .collection(COLLECTIONS.FANTASY_TEAMS)
          .find({ matchId: mid, userId: uid })
          .sort({ createdAt: 1 })
          .toArray(),
        db
          .collection(COLLECTIONS.CONTEST_ENTRIES)
          .find({ matchId: mid, userId: uid, status: { $ne: "CANCELLED" } })
          .toArray(),
        db
          .collection(COLLECTIONS.USER_COUPONS)
          .find({ userId: uid, status: "ACTIVE", scope: { $in: ["CONTEST", "ALL"] } })
          .sort({ createdAt: -1 })
          .toArray(),
        db
          .collection(COLLECTIONS.USER_FOLLOWS)
          .find({ followerId: uid }, { projection: { followingId: 1 } })
          .toArray(),
      ]);
      userTeams = uTeams;
      userEntries = uEntries;
      userCoupons = uCoupons;
      followingIds = uFollows.map((f) => f.followingId.toString());
    }
  }

  // Hydrate Dream11 Guru / Expert Teams for this match
  const rawGuruTeams = await db
    .collection(COLLECTIONS.FANTASY_TEAMS)
    .find({ matchId: mid, isGuru: true })
    .sort({ guruPicksCount: -1, createdAt: -1 })
    .limit(12)
    .toArray();

  let guruTeams = [];
  if (rawGuruTeams.length > 0) {
    const gUserIds = [...new Set(rawGuruTeams.map((g) => g.userId?.toString()).filter(Boolean))].map(
      toObjectId
    );
    const [gUsers, gProfiles] = await Promise.all([
      db.collection(COLLECTIONS.USERS).find({ _id: { $in: gUserIds } }).toArray(),
      db.collection(COLLECTIONS.USER_PROFILES).find({ userId: { $in: gUserIds } }).toArray(),
    ]);
    const guMap = new Map(gUsers.map((u) => [u._id.toString(), u]));
    const gpMap = new Map(gProfiles.map((p) => [p.userId.toString(), p]));
    guruTeams = rawGuruTeams.map((g) => {
      const u = guMap.get(g.userId?.toString());
      const prof = gpMap.get(g.userId?.toString());
      return {
        ...g,
        guruAuthor: {
          userId: g.userId?.toString(),
          username: u?.username || "expert",
          displayName: u?.displayName || "Cricket Guru",
          avatarColor: prof?.avatarColor || "#00B86B",
          contestsWon: prof?.stats?.contestsWon || 0,
        },
      };
    });
  }

  // Compute real %C and %VC selection rates from match teams (blended smoothly when sample is small)
  const capCount = new Map();
  const vcCount = new Map();
  for (const ft of allMatchTeams) {
    if (ft.captainId) {
      const k = ft.captainId.toString();
      capCount.set(k, (capCount.get(k) || 0) + 1);
    }
    if (ft.viceCaptainId) {
      const k = ft.viceCaptainId.toString();
      vcCount.set(k, (vcCount.get(k) || 0) + 1);
    }
  }
  const totalTeams = allMatchTeams.length;

  const ppMap = new Map(playerPoints.map((pp) => [pp.playerId.toString(), pp]));
  const siPpMap = new Map(
    (secondInningsPlayerPoints || []).map((pp) => [pp.playerId.toString(), pp])
  );
  const xiSet = new Set((playingXI?.playerIds || []).map((id) => id.toString()));
  const impactSet = new Set((playingXI?.impactPlayerIds || []).map((id) => id.toString()));

  const enrichedPlayers = players.map((p) => {
    const pid = p._id.toString();
    const pp = ppMap.get(pid);
    const siPp = siPpMap.get(pid);
    // Calculate authentic %C and %VC (if enough teams exist use live %, otherwise estimate from selection/avgPts)
    const liveCapPct = totalTeams >= 5 ? ((capCount.get(pid) || 0) / totalTeams) * 100 : null;
    const liveVcPct = totalTeams >= 5 ? ((vcCount.get(pid) || 0) / totalTeams) * 100 : null;
    const estCap = Math.max(0.5, Math.min(34, ((p.selectionPercent || 20) * (p.recentPointsAvg || 40)) / 240));
    const estVc = Math.max(0.4, Math.min(24, estCap * 0.68));

    return {
      ...p,
      inPlayingXI: xiSet.has(pid),
      isImpactPlayer: impactSet.has(pid),
      matchPoints: pp?.totalPoints ?? 0,
      matchBreakdown: pp?.breakdown || [],
      matchStats: pp?.stats || null,
      secondInningsMatchPoints: siPp?.totalPoints ?? 0,
      secondInningsMatchBreakdown: siPp?.breakdown || [],
      secondInningsMatchStats: siPp?.stats || null,
      captainPercent: Math.round((liveCapPct ?? estCap) * 10) / 10,
      viceCaptainPercent: Math.round((liveVcPct ?? estVc) * 10) / 10,
    };
  });

  // Build structured Batting & Bowling Scorecard per team from playerPoints
  const buildTeamScorecard = (realTeam) => {
    const teamPlayers = enrichedPlayers.filter(
      (p) => realTeam && p.realTeamId?.toString() === realTeam._id?.toString()
    );
    const batting = teamPlayers
      .filter((p) => p.matchStats && (p.matchStats.ballsFaced > 0 || p.matchStats.runs > 0 || p.matchStats.isOut))
      .map((p) => {
        const s = p.matchStats;
        const sr = s.ballsFaced > 0 ? ((s.runs / s.ballsFaced) * 100).toFixed(1) : "0.0";
        return {
          playerId: p._id.toString(),
          name: p.name,
          avatarUrl: p.avatarUrl || "",
          teamShortName: p.teamShortName,
          runs: s.runs || 0,
          balls: s.ballsFaced || 0,
          fours: s.fours || 0,
          sixes: s.sixes || 0,
          sr,
          isOut: Boolean(s.isOut),
          points: p.matchPoints || 0,
        };
      })
      .sort((a, b) => b.runs - a.runs);

    const bowling = teamPlayers
      .filter((p) => p.matchStats && Number(p.matchStats.oversBowled || 0) > 0)
      .map((p) => {
        const s = p.matchStats;
        const ov = Number(s.oversBowled || 0);
        const whole = Math.floor(ov);
        const balls = Math.round((ov - whole) * 10);
        const decOv = whole + Math.min(5, Math.max(0, balls)) / 6;
        const econ = decOv > 0 ? (Number(s.runsConceded || 0) / decOv).toFixed(2) : "0.00";
        return {
          playerId: p._id.toString(),
          name: p.name,
          avatarUrl: p.avatarUrl || "",
          teamShortName: p.teamShortName,
          overs: ov,
          maidens: s.maidens || 0,
          runs: s.runsConceded || 0,
          wickets: s.wickets || 0,
          dots: s.dotBalls || 0,
          econ,
          points: p.matchPoints || 0,
        };
      })
      .sort((a, b) => b.wickets - a.wickets || Number(a.econ) - Number(b.econ));

    return {
      teamName: realTeam?.name || "Team",
      shortName: realTeam?.shortName || "TM",
      batting,
      bowling,
    };
  };

  // Compute Dream Team (highest-scoring valid 11-player XI with at least 1 per category)
  const dreamTeam = (() => {
    const scored = [...enrichedPlayers].sort((a, b) => (b.matchPoints || 0) - (a.matchPoints || 0));
    if (!scored.some((p) => (p.matchPoints || 0) > 0)) return null;

    const chosen = [];
    const used = new Set();
    for (const cat of ["WK", "BAT", "AR", "BOWL"]) {
      const topCat = scored.find((p) => p.category === cat && !used.has(p._id.toString()));
      if (topCat) {
        chosen.push(topCat);
        used.add(topCat._id.toString());
      }
    }
    for (const p of scored) {
      if (chosen.length >= 11) break;
      if (!used.has(p._id.toString())) {
        chosen.push(p);
        used.add(p._id.toString());
      }
    }
    chosen.sort((a, b) => (b.matchPoints || 0) - (a.matchPoints || 0));
    const cap = chosen[0];
    const vc = chosen[1];
    let totalPoints = 0;
    const playersWithEff = chosen.map((p) => {
      const mult = p._id === cap?._id ? 2 : p._id === vc?._id ? 1.5 : 1;
      const eff = Math.round((p.matchPoints || 0) * mult * 10) / 10;
      totalPoints += eff;
      return { ...p, effectivePoints: eff };
    });

    return {
      captainId: cap?._id?.toString() || null,
      viceCaptainId: vc?._id?.toString() || null,
      totalPoints: Math.round(totalPoints * 10) / 10,
      players: playersWithEff,
    };
  })();

  return serializeDoc({
    match: {
      ...match,
      team1: team1 || { name: match.team1Short, shortName: match.team1Short, logoUrl: "/images/teams/default.svg" },
      team2: team2 || { name: match.team2Short, shortName: match.team2Short, logoUrl: "/images/teams/default.svg" },
      tournament: tournament || { name: "Cricket Mania Series", shortName: "CM Series" },
      lineupsAnnounced: Boolean(playingXI?.announced),
    },
    players: enrichedPlayers,
    playingXI: playingXI || { announced: false, playerIds: [], impactPlayerIds: [] },
    contests,
    playerPoints,
    secondInningsPlayerPoints,
    userTeams,
    userEntries,
    userCoupons,
    followingIds,
    guruTeams,
    scorecard: {
      team1: buildTeamScorecard(team1),
      team2: buildTeamScorecard(team2),
    },
    dreamTeam,
  });
}

export async function getUserReminderMatchIds(userId) {
  const uid = toObjectId(userId);
  if (!uid) return [];
  const db = await getDb();
  const docs = await db
    .collection(COLLECTIONS.MATCH_REMINDERS)
    .find({ userId: uid }, { projection: { matchId: 1 } })
    .toArray();
  return docs.map((d) => d.matchId.toString());
}

export async function getAllTournaments() {
  const db = await getDb();
  const list = await db
    .collection(COLLECTIONS.TOURNAMENTS)
    .find({ isActive: { $ne: false } })
    .sort({ createdAt: -1 })
    .toArray();
  return serializeDoc(list);
}
