"use server";

import { revalidatePath } from "next/cache";
import { getDb, toObjectId } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import { assertServerActionUser } from "@/lib/auth";
import { fantasyTeamSchema } from "@/lib/validations/schemas";
import { validateFantasyTeamComposition } from "@/models/index";
import { getAppSettings, isMatchDeadlinePassed } from "@/lib/utils/helpers";
import { joinContestAction } from "@/app/actions/contests";

export async function saveFantasyTeamAction(payload) {
  try {
    const user = await assertServerActionUser();
    const parsed = fantasyTeamSchema.safeParse(payload);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message || "Invalid fantasy team data." };
    }

    const db = await getDb();
    const uid = toObjectId(user._id);
    const mid = toObjectId(parsed.data.matchId);
    if (!mid) return { ok: false, error: "Invalid match ID." };

    const match = await db.collection(COLLECTIONS.MATCHES).findOne({ _id: mid });
    if (!match) return { ok: false, error: "Match not found." };

    const settings = await getAppSettings();
    const inningsMode = payload?.inningsMode === "SECOND_INNINGS" ? "SECOND_INNINGS" : "FULL_MATCH";
    const secondInningsAllowed =
      inningsMode === "SECOND_INNINGS" && match.status !== "COMPLETED" && !match.isFinalized;

    if (!secondInningsAllowed && isMatchDeadlinePassed(match, settings.deadlineMinutesBeforeStart)) {
      return {
        ok: false,
        error: "Team deadline has passed for this match. Teams can no longer be created or edited.",
      };
    }

    // Fetch authoritative player docs belonging ONLY to the two teams playing this match
    const playerObjectIds = parsed.data.playerIds.map(toObjectId).filter(Boolean);
    if (playerObjectIds.length !== 11) {
      return { ok: false, error: "Invalid player IDs provided." };
    }

    const players = await db
      .collection(COLLECTIONS.PLAYERS)
      .find({
        _id: { $in: playerObjectIds },
        realTeamId: { $in: [match.team1Id, match.team2Id] },
        isAvailable: { $ne: false },
      })
      .toArray();

    if (players.length !== 11) {
      return {
        ok: false,
        error: "All 11 players must be available members of the two competing match squads.",
      };
    }

    const validation = validateFantasyTeamComposition({
      selectedPlayers: players,
      captainId: parsed.data.captainId,
      viceCaptainId: parsed.data.viceCaptainId,
      teamRules: settings.teamRules,
      requireCaptains: true,
    });

    if (!validation.valid) {
      return { ok: false, error: validation.errors[0] || "Team violates fantasy composition rules." };
    }

    const now = new Date();
    const capId = toObjectId(parsed.data.captainId);
    const vcId = toObjectId(parsed.data.viceCaptainId);

    // Optional up to 4 ordered Backup Players (must belong to match squads and not overlap main 11)
    const mainIdSet = new Set(playerObjectIds.map((x) => x.toString()));
    const rawBackupIds = Array.isArray(payload.backupIds) ? payload.backupIds.slice(0, 4) : [];
    const backupObjectIds = [...new Set(rawBackupIds)]
      .filter((id) => !mainIdSet.has(String(id)))
      .map(toObjectId)
      .filter(Boolean);

    // Edit existing team OR create new team
    if (parsed.data.teamId) {
      const tid = toObjectId(parsed.data.teamId);
      if (!tid) return { ok: false, error: "Invalid teamId." };
      const existing = await db.collection(COLLECTIONS.FANTASY_TEAMS).findOne({
        _id: tid,
        userId: uid,
        matchId: mid,
      });
      if (!existing) {
        return { ok: false, error: "Fantasy team not found or not owned by you." };
      }

      await db.collection(COLLECTIONS.FANTASY_TEAMS).updateOne(
        { _id: tid },
        {
          $set: {
            teamName: parsed.data.teamName,
            inningsMode,
            playerIds: playerObjectIds,
            captainId: capId,
            viceCaptainId: vcId,
            backupIds: backupObjectIds,
            creditsUsed: validation.summary.creditsUsed,
            updatedAt: now,
          },
        }
      );

      revalidatePath(`/match/${mid.toString()}`);
      revalidatePath("/my-teams");
      revalidatePath(`/contests/${mid.toString()}`);
      return { ok: true, teamId: tid.toString(), message: "Fantasy team updated!" };
    }

    // Enforce max teams per user per match
    const maxTeams = Number(settings.teamRules?.maxTeamsPerUserPerMatch || 6);
    const currentCount = await db
      .collection(COLLECTIONS.FANTASY_TEAMS)
      .countDocuments({ userId: uid, matchId: mid });
    if (currentCount >= maxTeams) {
      return {
        ok: false,
        error: `You can create at most ${maxTeams} fantasy teams for this match.`,
      };
    }

    const ins = await db.collection(COLLECTIONS.FANTASY_TEAMS).insertOne({
      userId: uid,
      matchId: mid,
      teamName: parsed.data.teamName,
      inningsMode,
      playerIds: playerObjectIds,
      captainId: capId,
      viceCaptainId: vcId,
      backupIds: backupObjectIds,
      creditsUsed: validation.summary.creditsUsed,
      totalPoints: 0,
      playerScores: [],
      createdAt: now,
      updatedAt: now,
    });

    await db.collection(COLLECTIONS.USER_PROFILES).updateOne(
      { userId: uid },
      { $inc: { "stats.teamsCreated": 1 }, $set: { updatedAt: now } }
    );

    // Dream11 one-tap flow: save the XI then join the contest automatically.
    // If the join fails (full contest, low balance, deadline), the team is still
    // saved and the client falls back to the manual join dialog with the error.
    const autoJoinContestId = String(payload?.autoJoinContestId || "").trim();
    let autoJoin = null;
    if (autoJoinContestId) {
      const joinRes = await joinContestAction({
        contestId: autoJoinContestId,
        fantasyTeamId: ins.insertedId.toString(),
      });
      autoJoin = {
        ok: Boolean(joinRes?.ok),
        error: joinRes?.ok ? null : joinRes?.error || "Could not auto-join this contest.",
      };
    }

    revalidatePath(`/match/${mid.toString()}`);
    revalidatePath("/my-teams");
    revalidatePath(`/contests/${mid.toString()}`);
    return {
      ok: true,
      teamId: ins.insertedId.toString(),
      autoJoin,
      message: autoJoin?.ok
        ? "Fantasy team saved and contest joined!"
        : "Fantasy team saved! Now join a contest.",
    };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to save fantasy team." };
  }
}

export async function deleteFantasyTeamAction(teamId) {
  try {
    const user = await assertServerActionUser();
    const db = await getDb();
    const uid = toObjectId(user._id);
    const tid = toObjectId(teamId);
    if (!tid) return { ok: false, error: "Invalid team ID." };

    const team = await db
      .collection(COLLECTIONS.FANTASY_TEAMS)
      .findOne({ _id: tid, userId: uid });
    if (!team) return { ok: false, error: "Team not found." };

    const match = await db.collection(COLLECTIONS.MATCHES).findOne({ _id: team.matchId });
    const settings = await getAppSettings();
    if (isMatchDeadlinePassed(match, settings.deadlineMinutesBeforeStart)) {
      return { ok: false, error: "Cannot delete team after match deadline." };
    }

    const linkedEntry = await db.collection(COLLECTIONS.CONTEST_ENTRIES).findOne({
      fantasyTeamId: tid,
      status: { $ne: "CANCELLED" },
    });
    if (linkedEntry) {
      return {
        ok: false,
        error: "This team is already entered in a contest and cannot be deleted.",
      };
    }

    await db.collection(COLLECTIONS.FANTASY_TEAMS).deleteOne({ _id: tid });
    revalidatePath("/my-teams");
    revalidatePath(`/match/${team.matchId.toString()}`);
    return { ok: true, message: "Fantasy team deleted." };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to delete team." };
  }
}

export async function cloneFantasyTeamAction(teamId) {
  try {
    const user = await assertServerActionUser();
    const db = await getDb();
    const uid = toObjectId(user._id);
    const tid = toObjectId(teamId);
    if (!tid) return { ok: false, error: "Invalid team ID." };

    const team = await db
      .collection(COLLECTIONS.FANTASY_TEAMS)
      .findOne({ _id: tid, userId: uid });
    if (!team) return { ok: false, error: "Team not found." };

    const match = await db.collection(COLLECTIONS.MATCHES).findOne({ _id: team.matchId });
    const settings = await getAppSettings();
    if (isMatchDeadlinePassed(match, settings.deadlineMinutesBeforeStart)) {
      return { ok: false, error: "Match deadline passed. Cannot clone team." };
    }

    const maxTeams = Number(settings.teamRules?.maxTeamsPerUserPerMatch || 6);
    const count = await db
      .collection(COLLECTIONS.FANTASY_TEAMS)
      .countDocuments({ userId: uid, matchId: team.matchId });
    if (count >= maxTeams) {
      return { ok: false, error: `Maximum ${maxTeams} teams reached for this match.` };
    }

    const now = new Date();
    const ins = await db.collection(COLLECTIONS.FANTASY_TEAMS).insertOne({
      userId: uid,
      matchId: team.matchId,
      teamName: `Team ${count + 1}`,
      playerIds: team.playerIds,
      captainId: team.captainId,
      viceCaptainId: team.viceCaptainId,
      creditsUsed: team.creditsUsed,
      totalPoints: 0,
      playerScores: [],
      createdAt: now,
      updatedAt: now,
    });

    revalidatePath("/my-teams");
    revalidatePath(`/match/${team.matchId.toString()}`);
    return { ok: true, teamId: ins.insertedId.toString(), message: `Cloned as Team ${count + 1}` };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to clone team." };
  }
}

/**
 * Saves up to 4 priority Backup Players (B1–B4) for an existing fantasy team before deadline.
 */
export async function saveTeamBackupsAction({ teamId, backupIds = [] }) {
  try {
    const user = await assertServerActionUser();
    const db = await getDb();
    const uid = toObjectId(user._id);
    const tid = toObjectId(teamId);
    if (!tid) return { ok: false, error: "Invalid team ID." };

    const team = await db.collection(COLLECTIONS.FANTASY_TEAMS).findOne({ _id: tid, userId: uid });
    if (!team) return { ok: false, error: "Fantasy team not found." };

    const match = await db.collection(COLLECTIONS.MATCHES).findOne({ _id: team.matchId });
    const settings = await getAppSettings();
    if (isMatchDeadlinePassed(match, settings.deadlineMinutesBeforeStart)) {
      return { ok: false, error: "Cannot edit backups after match deadline." };
    }

    const mainSet = new Set((team.playerIds || []).map((id) => id.toString()));
    const cleanIds = [...new Set((backupIds || []).map(String))]
      .filter((id) => !mainSet.has(id))
      .slice(0, 4)
      .map(toObjectId)
      .filter(Boolean);

    // Verify all backups belong to the match squads
    if (cleanIds.length > 0) {
      const validPlayers = await db.collection(COLLECTIONS.PLAYERS).countDocuments({
        _id: { $in: cleanIds },
        realTeamId: { $in: [match.team1Id, match.team2Id] },
      });
      if (validPlayers !== cleanIds.length) {
        return { ok: false, error: "All backup players must belong to this match's squads." };
      }
    }

    await db.collection(COLLECTIONS.FANTASY_TEAMS).updateOne(
      { _id: tid },
      { $set: { backupIds: cleanIds, updatedAt: new Date() } }
    );

    revalidatePath("/my-teams");
    revalidatePath(`/match/${team.matchId.toString()}`);
    return { ok: true, message: `Saved ${cleanIds.length} priority backup player(s)!` };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to save backups." };
  }
}

