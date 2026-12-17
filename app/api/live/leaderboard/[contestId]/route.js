import { NextResponse } from "next/server";
import { getDb, toObjectId, serializeDoc } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import { getCurrentUser } from "@/lib/auth";

export async function GET(request, { params }) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
    }
    const { contestId } = await params;
    const cid = toObjectId(contestId);
    if (!cid) {
      return NextResponse.json({ ok: false, error: "Invalid contestId" }, { status: 400 });
    }

    const { searchParams } = new URL(request.url);
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
    const limit = Math.min(50, Math.max(10, parseInt(searchParams.get("limit") || "20", 10)));
    const inspectTeamId = searchParams.get("teamId");
    const compareWithTeamId = searchParams.get("compareWithTeamId");

    const db = await getDb();
    const contest = await db.collection(COLLECTIONS.CONTESTS).findOne({ _id: cid });
    if (!contest) {
      return NextResponse.json({ ok: false, error: "Contest not found" }, { status: 404 });
    }

    // Inspect a specific fantasy team (for Pitch View, Points Breakdown & Side-by-Side Comparison)
    if (inspectTeamId) {
      const tid = toObjectId(inspectTeamId);
      const team = await db.collection(COLLECTIONS.FANTASY_TEAMS).findOne({ _id: tid });
      if (!team) {
        return NextResponse.json({ ok: false, error: "Team not found" }, { status: 404 });
      }

      const myCompareTeam = compareWithTeamId
        ? await db.collection(COLLECTIONS.FANTASY_TEAMS).findOne({
            _id: toObjectId(compareWithTeamId),
            userId: toObjectId(user._id),
          })
        : await db.collection(COLLECTIONS.FANTASY_TEAMS).findOne({
            matchId: contest.matchId,
            userId: toObjectId(user._id),
          });

      const allPidSet = new Set([
        ...(team.playerIds || []).map((id) => id.toString()),
        ...(myCompareTeam?.playerIds || []).map((id) => id.toString()),
      ]);
      const allPids = Array.from(allPidSet).map(toObjectId).filter(Boolean);

      const [players, playerPoints] = await Promise.all([
        db.collection(COLLECTIONS.PLAYERS).find({ _id: { $in: allPids } }).toArray(),
        db.collection(COLLECTIONS.PLAYER_POINTS).find({ matchId: contest.matchId }).toArray(),
      ]);
      const pMap = new Map(players.map((p) => [p._id.toString(), p]));
      const ppMap = new Map(playerPoints.map((pp) => [pp.playerId.toString(), pp]));

      const hydrateTeamPlayers = (tDoc) =>
        (tDoc?.playerIds || [])
          .map((id) => {
            const pid = id.toString();
            const p = pMap.get(pid);
            if (!p) return null;
            const pp = ppMap.get(pid);
            const isCap = pid === tDoc.captainId?.toString();
            const isVc = pid === tDoc.viceCaptainId?.toString();
            const mult = isCap ? 2 : isVc ? 1.5 : 1;
            const basePoints = Number(pp?.totalPoints || 0);
            return {
              _id: pid,
              playerId: pid,
              name: p.name,
              shortName: p.shortName,
              avatarUrl: p.avatarUrl || "",
              category: p.category,
              teamShortName: p.teamShortName,
              credits: p.credits,
              roleTag: isCap ? "C" : isVc ? "VC" : null,
              multiplier: mult,
              basePoints,
              effectivePoints: Math.round(basePoints * mult * 100) / 100,
              breakdown: pp?.breakdown || [],
              stats: pp?.stats || null,
            };
          })
          .filter(Boolean);

      const detailed = hydrateTeamPlayers(team);

      let comparison = null;
      if (myCompareTeam && myCompareTeam._id.toString() !== team._id.toString()) {
        const myDetailed = hydrateTeamPlayers(myCompareTeam);
        const oppIds = new Set(detailed.map((p) => p.playerId));
        const myIds = new Set(myDetailed.map((p) => p.playerId));
        comparison = {
          myTeamName: myCompareTeam.teamName,
          myTotalPoints: Number(myCompareTeam.totalPoints || 0),
          oppTotalPoints: Number(team.totalPoints || 0),
          pointsDiff: Math.round((Number(myCompareTeam.totalPoints || 0) - Number(team.totalPoints || 0)) * 10) / 10,
          commonPlayers: myDetailed.filter((p) => oppIds.has(p.playerId)),
          onlyMine: myDetailed.filter((p) => !oppIds.has(p.playerId)),
          onlyOpponent: detailed.filter((p) => !myIds.has(p.playerId)),
          myCaptain: myDetailed.find((p) => p.roleTag === "C") || null,
          myViceCaptain: myDetailed.find((p) => p.roleTag === "VC") || null,
          oppCaptain: detailed.find((p) => p.roleTag === "C") || null,
          oppViceCaptain: detailed.find((p) => p.roleTag === "VC") || null,
        };
      }

      return NextResponse.json({
        ok: true,
        team: serializeDoc(team),
        players: detailed,
        comparison,
      });
    }

    const [rows, total, myRows, match] = await Promise.all([
      db
        .collection(COLLECTIONS.LEADERBOARDS)
        .find({ contestId: cid })
        .sort({ rank: 1, updatedAt: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .toArray(),
      db.collection(COLLECTIONS.LEADERBOARDS).countDocuments({ contestId: cid }),
      db
        .collection(COLLECTIONS.LEADERBOARDS)
        .find({ contestId: cid, userId: toObjectId(user._id) })
        .sort({ rank: 1 })
        .toArray(),
      db.collection(COLLECTIONS.MATCHES).findOne({ _id: contest.matchId }),
    ]);

    return NextResponse.json({
      ok: true,
      contest: serializeDoc(contest),
      match: serializeDoc(match),
      rows: serializeDoc(rows),
      myRows: serializeDoc(myRows),
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    });
  } catch (err) {
    return NextResponse.json({ ok: false, error: err?.message || "Error" }, { status: 500 });
  }
}
