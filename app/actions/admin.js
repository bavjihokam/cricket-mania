"use server";

import { revalidatePath } from "next/cache";
import { getDb, toObjectId } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import { assertServerActionAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/permissions";
import {
  adminContestSchema,
  adminMatchSchema,
  adminPlayerSchema,
  adminWalletAdjustmentSchema,
  matchEventSchema,
} from "@/lib/validations/schemas";
import { buildPrizeDistribution, getPrizeForRank } from "@/models/index";
import { creditVirtualCoins, debitVirtualCoins } from "@/lib/wallet/ledger";
import { recalculateMatchScores } from "@/lib/scoring/recalculator";
import { syncMatchesFromSportsApi } from "@/lib/sports/matches";
import { fetchMatchSquadFromSportsApi } from "@/lib/sports/players";
import { runAutoLifecycleTasks } from "@/lib/scoring/auto-settle";
import { logAuditEvent } from "@/lib/utils/audit";
import { emitMatchUpdate, emitUserNotification } from "@/lib/realtime/emitter";

export async function adminUpdateUserStatusAction({ userId, status, reason }) {
  try {
    const admin = await assertServerActionAdmin(PERMISSIONS.USERS_MANAGE);
    if (!["ACTIVE", "SUSPENDED", "BANNED"].includes(status)) {
      return { ok: false, error: "Invalid account status." };
    }
    if (!reason || String(reason).trim().length < 4) {
      return { ok: false, error: "Provide an audit reason (min 4 characters)." };
    }

    const db = await getDb();
    const uid = toObjectId(userId);
    if (!uid) return { ok: false, error: "Invalid user ID." };
    if (uid.toString() === admin._id) {
      return { ok: false, error: "You cannot suspend your own administrator account." };
    }

    const target = await db.collection(COLLECTIONS.USERS).findOne({ _id: uid });
    if (!target) return { ok: false, error: "User not found." };
    if (target.role === "SUPER_ADMIN" && admin.role !== "SUPER_ADMIN") {
      return { ok: false, error: "Only SUPER_ADMIN can modify another SUPER_ADMIN." };
    }

    const updateOp = {
      $set: { status, updatedAt: new Date() },
      ...(status !== "ACTIVE" ? { $inc: { sessionVersion: 1 } } : {}),
    };
    await db.collection(COLLECTIONS.USERS).updateOne({ _id: uid }, updateOp);

    await logAuditEvent({
      actorId: admin._id,
      actorUsername: admin.username,
      actorRole: admin.role,
      action: `USER_STATUS_${status}`,
      entityType: "user",
      entityId: uid.toString(),
      reason,
      before: { status: target.status },
      after: { status },
    });

    revalidatePath("/admin/users");
    return { ok: true, message: `User @${target.username} status updated to ${status}.` };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to update user status." };
  }
}

export async function adminAssignUserRoleAction({ userId, role, reason }) {
  try {
    const admin = await assertServerActionAdmin(PERMISSIONS.ROLES_MANAGE);
    const validRoles = ["USER", "SUPPORT", "MATCH_MANAGER", "CONTEST_MANAGER", "ADMIN", "SUPER_ADMIN"];
    if (!validRoles.includes(role)) return { ok: false, error: "Invalid role." };
    if (!reason || String(reason).trim().length < 4) {
      return { ok: false, error: "Audit reason is required." };
    }

    const db = await getDb();
    const uid = toObjectId(userId);
    if (!uid) return { ok: false, error: "Invalid user ID." };
    const target = await db.collection(COLLECTIONS.USERS).findOne({ _id: uid });
    if (!target) return { ok: false, error: "User not found." };

    const now = new Date();
    await db.collection(COLLECTIONS.USERS).updateOne(
      { _id: uid },
      { $set: { role, updatedAt: now } }
    );

    if (role === "USER") {
      await db.collection(COLLECTIONS.ADMIN_USERS).deleteOne({ userId: uid });
    } else {
      await db.collection(COLLECTIONS.ADMIN_USERS).updateOne(
        { userId: uid },
        { $set: { userId: uid, username: target.username, role, assignedBy: admin._id, assignedAt: now } },
        { upsert: true }
      );
    }

    await logAuditEvent({
      actorId: admin._id,
      actorUsername: admin.username,
      actorRole: admin.role,
      action: "USER_ROLE_CHANGED",
      entityType: "user",
      entityId: uid.toString(),
      reason,
      before: { role: target.role },
      after: { role },
    });

    revalidatePath("/admin/roles");
    revalidatePath("/admin/users");
    return { ok: true, message: `Updated @${target.username} role to ${role}.` };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to update role." };
  }
}

export async function adminCreateTournamentAction({ name, shortName, format, season }) {
  try {
    const admin = await assertServerActionAdmin(PERMISSIONS.MATCHES_MANAGE);
    const cleanName = String(name || "").trim();
    if (cleanName.length < 3) return { ok: false, error: "Tournament name too short." };
    const slug = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const db = await getDb();
    const now = new Date();
    const ins = await db.collection(COLLECTIONS.TOURNAMENTS).insertOne({
      name: cleanName,
      shortName: String(shortName || cleanName.slice(0, 14)).trim(),
      slug: `${slug}-${Date.now().toString(36).slice(-4)}`,
      format: ["T20", "ODI", "TEST"].includes(format) ? format : "T20",
      season: String(season || new Date().getFullYear()),
      isActive: true,
      createdAt: now,
    });

    await logAuditEvent({
      actorId: admin._id,
      actorUsername: admin.username,
      actorRole: admin.role,
      action: "TOURNAMENT_CREATED",
      entityType: "tournament",
      entityId: ins.insertedId.toString(),
      reason: `Created tournament ${cleanName}`,
    });

    revalidatePath("/admin/matches");
    return { ok: true, id: ins.insertedId.toString(), message: "Tournament created." };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to create tournament." };
  }
}

export async function adminSaveRealTeamAction({ teamId, name, shortName, primaryColor, secondaryColor, logoUrl }) {
  try {
    const admin = await assertServerActionAdmin(PERMISSIONS.TEAMS_MANAGE);
    const cleanName = String(name || "").trim();
    const cleanShort = String(shortName || "").trim().toUpperCase();
    if (cleanName.length < 2 || cleanShort.length < 2 || cleanShort.length > 6) {
      return { ok: false, error: "Provide valid team name and 2-6 character short code." };
    }

    const db = await getDb();
    const now = new Date();
    const fields = {
      name: cleanName,
      shortName: cleanShort,
      primaryColor: primaryColor || "#071B2D",
      secondaryColor: secondaryColor || "#00B86B",
      logoUrl: logoUrl || "/images/teams/default.svg",
      updatedAt: now,
    };

    if (teamId) {
      const tid = toObjectId(teamId);
      await db.collection(COLLECTIONS.REAL_TEAMS).updateOne({ _id: tid }, { $set: fields });
      await logAuditEvent({
        actorId: admin._id,
        actorUsername: admin.username,
        actorRole: admin.role,
        action: "REAL_TEAM_UPDATED",
        entityType: "realTeam",
        entityId: tid.toString(),
        reason: `Updated team ${cleanShort}`,
      });
    } else {
      const ins = await db.collection(COLLECTIONS.REAL_TEAMS).insertOne({ ...fields, createdAt: now });
      await logAuditEvent({
        actorId: admin._id,
        actorUsername: admin.username,
        actorRole: admin.role,
        action: "REAL_TEAM_CREATED",
        entityType: "realTeam",
        entityId: ins.insertedId.toString(),
        reason: `Created team ${cleanShort}`,
      });
    }

    revalidatePath("/admin/teams");
    revalidatePath("/admin/matches");
    return { ok: true, message: `Team ${cleanShort} saved.` };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to save real team." };
  }
}

export async function adminSavePlayerAction(payload) {
  try {
    const admin = await assertServerActionAdmin(PERMISSIONS.PLAYERS_MANAGE);
    const parsed = adminPlayerSchema.safeParse(payload);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message || "Invalid player fields." };
    }

    const db = await getDb();
    const rtid = toObjectId(parsed.data.realTeamId);
    const realTeam = await db.collection(COLLECTIONS.REAL_TEAMS).findOne({ _id: rtid });
    if (!realTeam) return { ok: false, error: "Selected real team not found." };

    const now = new Date();
    const fields = {
      name: parsed.data.name,
      shortName: parsed.data.shortName,
      realTeamId: rtid,
      teamShortName: realTeam.shortName,
      category: parsed.data.category,
      credits: Math.round(parsed.data.credits * 10) / 10,
      battingStyle: parsed.data.battingStyle || "Right-hand bat",
      bowlingStyle: parsed.data.bowlingStyle || "",
      avatarUrl: parsed.data.avatarUrl || "",
      isAvailable: parsed.data.isAvailable,
      updatedAt: now,
    };

    if (payload.playerId) {
      const pid = toObjectId(payload.playerId);
      await db.collection(COLLECTIONS.PLAYERS).updateOne({ _id: pid }, { $set: fields });
      await logAuditEvent({
        actorId: admin._id,
        actorUsername: admin.username,
        actorRole: admin.role,
        action: "PLAYER_UPDATED",
        entityType: "player",
        entityId: pid.toString(),
        reason: `Updated player ${fields.name}`,
      });
    } else {
      const ins = await db.collection(COLLECTIONS.PLAYERS).insertOne({
        ...fields,
        selectionPercent: 15,
        recentPointsAvg: 40,
        recentForm: [38, 42, 40],
        createdAt: now,
      });
      await logAuditEvent({
        actorId: admin._id,
        actorUsername: admin.username,
        actorRole: admin.role,
        action: "PLAYER_CREATED",
        entityType: "player",
        entityId: ins.insertedId.toString(),
        reason: `Created player ${fields.name}`,
      });
    }

    revalidatePath("/admin/players");
    return { ok: true, message: `Player ${fields.name} saved.` };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to save player." };
  }
}

export async function adminSaveMatchAction(payload) {
  try {
    const admin = await assertServerActionAdmin(PERMISSIONS.MATCHES_MANAGE);
    const parsed = adminMatchSchema.safeParse(payload);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message || "Invalid match data." };
    }
    if (parsed.data.team1Id === parsed.data.team2Id) {
      return { ok: false, error: "Team 1 and Team 2 must be different." };
    }

    const db = await getDb();
    const [t1, t2, tour] = await Promise.all([
      db.collection(COLLECTIONS.REAL_TEAMS).findOne({ _id: toObjectId(parsed.data.team1Id) }),
      db.collection(COLLECTIONS.REAL_TEAMS).findOne({ _id: toObjectId(parsed.data.team2Id) }),
      db.collection(COLLECTIONS.TOURNAMENTS).findOne({ _id: toObjectId(parsed.data.tournamentId) }),
    ]);
    if (!t1 || !t2 || !tour) return { ok: false, error: "Invalid team or tournament reference." };

    const startTime = new Date(parsed.data.startTime);
    if (Number.isNaN(startTime.getTime())) return { ok: false, error: "Invalid start date/time." };
    const deadlineAt = new Date(startTime.getTime() - 5 * 60 * 1000);

    const activeScoring = await db
      .collection(COLLECTIONS.SCORING_VERSIONS)
      .findOne({ format: parsed.data.format, isActive: true }, { sort: { createdAt: -1 } });

    const now = new Date();
    const fields = {
      title: payload.title?.trim() || `${t1.name} vs ${t2.name} — ${parsed.data.format}`,
      tournamentId: tour._id,
      team1Id: t1._id,
      team2Id: t2._id,
      team1Short: t1.shortName,
      team2Short: t2.shortName,
      format: parsed.data.format,
      status: parsed.data.status,
      startTime,
      deadlineAt,
      venue: parsed.data.venue,
      pitchReport: parsed.data.pitchReport || "Standard cricket pitch conditions.",
      isFeatured: parsed.data.isFeatured,
      isPublished: parsed.data.isPublished,
      isDemoData: parsed.data.isDemoData,
      dataSource: parsed.data.isDemoData ? "DEMO_SAMPLE" : "ADMIN_OFFICIAL",
      updatedAt: now,
    };

    if (payload.matchId) {
      const mid = toObjectId(payload.matchId);
      await db.collection(COLLECTIONS.MATCHES).updateOne({ _id: mid }, { $set: fields });
      emitMatchUpdate(mid.toString(), { status: fields.status, title: fields.title });
      await logAuditEvent({
        actorId: admin._id,
        actorUsername: admin.username,
        actorRole: admin.role,
        action: "MATCH_UPDATED",
        entityType: "match",
        entityId: mid.toString(),
        reason: `Updated match ${fields.title}`,
      });
    } else {
      const ins = await db.collection(COLLECTIONS.MATCHES).insertOne({
        ...fields,
        scoringVersionId: activeScoring?._id || null,
        isFinalized: false,
        liveScore: { team1Score: "", team1Overs: "", team2Score: "", team2Overs: "", summary: "Match scheduled" },
        createdAt: now,
      });
      await logAuditEvent({
        actorId: admin._id,
        actorUsername: admin.username,
        actorRole: admin.role,
        action: "MATCH_CREATED",
        entityType: "match",
        entityId: ins.insertedId.toString(),
        reason: `Created match ${fields.title}`,
      });
    }

    revalidatePath("/admin/matches");
    revalidatePath("/home");
    revalidatePath("/matches");
    return { ok: true, message: `Match ${fields.title} saved.` };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to save match." };
  }
}

export async function adminUpdateMatchLiveStateAction({
  matchId,
  status,
  isPublished,
  team1Score,
  team1Overs,
  team2Score,
  team2Overs,
  summary,
  reason,
}) {
  try {
    const admin = await assertServerActionAdmin(PERMISSIONS.MATCHES_MANAGE);
    const db = await getDb();
    const mid = toObjectId(matchId);
    const match = await db.collection(COLLECTIONS.MATCHES).findOne({ _id: mid });
    if (!match) return { ok: false, error: "Match not found." };

    const nextLiveScore = {
      team1Score: team1Score ?? match.liveScore?.team1Score ?? "",
      team1Overs: team1Overs ?? match.liveScore?.team1Overs ?? "",
      team2Score: team2Score ?? match.liveScore?.team2Score ?? "",
      team2Overs: team2Overs ?? match.liveScore?.team2Overs ?? "",
      summary: summary ?? match.liveScore?.summary ?? "",
    };

    const nextStatus = status || match.status;
    await db.collection(COLLECTIONS.MATCHES).updateOne(
      { _id: mid },
      {
        $set: {
          status: nextStatus,
          isPublished: isPublished !== undefined ? Boolean(isPublished) : match.isPublished,
          liveScore: nextLiveScore,
          updatedAt: new Date(),
        },
      }
    );

    // Sync contest status when match starts
    if (nextStatus === "LIVE") {
      await db.collection(COLLECTIONS.CONTESTS).updateMany(
        { matchId: mid, status: { $in: ["OPEN", "FULL"] } },
        { $set: { status: "LIVE", updatedAt: new Date() } }
      );
    }

    emitMatchUpdate(mid.toString(), { status: nextStatus, liveScore: nextLiveScore });
    await logAuditEvent({
      actorId: admin._id,
      actorUsername: admin.username,
      actorRole: admin.role,
      action: "MATCH_LIVE_STATE_UPDATED",
      entityType: "match",
      entityId: mid.toString(),
      reason: reason || `Updated match status to ${nextStatus}`,
      after: { status: nextStatus, liveScore: nextLiveScore },
    });

    revalidatePath("/admin/matches");
    revalidatePath("/admin/leaderboards");
    revalidatePath(`/match/${mid.toString()}`);
    revalidatePath("/home");
    return { ok: true, message: "Match state & live scoreboard updated." };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to update match live state." };
  }
}

export async function adminSavePlayingXIAction({ matchId, playerIds, impactPlayerIds = [], announced = true }) {
  try {
    const admin = await assertServerActionAdmin(PERMISSIONS.MATCHES_MANAGE);
    const db = await getDb();
    const mid = toObjectId(matchId);
    const match = await db.collection(COLLECTIONS.MATCHES).findOne({ _id: mid });
    if (!match) return { ok: false, error: "Match not found." };

    const pOids = (playerIds || []).map(toObjectId).filter(Boolean);
    const impOids = (impactPlayerIds || []).map(toObjectId).filter(Boolean);
    const now = new Date();

    await db.collection(COLLECTIONS.PLAYING_XIS).updateOne(
      { matchId: mid },
      {
        $set: {
          matchId: mid,
          announced: Boolean(announced),
          playerIds: pOids,
          impactPlayerIds: impOids,
          updatedBy: admin._id,
          updatedAt: now,
        },
        $setOnInsert: { createdAt: now },
      },
      { upsert: true }
    );

    if (announced) {
      // Notify users who created teams for this match
      const teams = await db.collection(COLLECTIONS.FANTASY_TEAMS).find({ matchId: mid }).toArray();
      const uniqueUserIds = [...new Set(teams.map((t) => t.userId.toString()))];
      for (const uidStr of uniqueUserIds) {
        const notif = {
          userId: toObjectId(uidStr),
          category: "PLAYING_XI",
          title: `Playing XI Announced: ${match.team1Short} vs ${match.team2Short}`,
          message: "Official lineups are out! Review your Fantasy XI before the deadline.",
          link: `/match/${mid.toString()}`,
          isRead: false,
          createdAt: now,
        };
        await db.collection(COLLECTIONS.NOTIFICATIONS).insertOne(notif);
        emitUserNotification(uidStr, notif);
      }
    }

    let autoSwaps = 0;
    let remindedUsers = 0;
    if (announced && pOids.length > 0) {
      const recalc = await recalculateMatchScores(mid.toString());
      autoSwaps = recalc.autoSubstitutionsApplied || 0;

      // Push LINEUPS OUT alerts to users who set the Match Reminder Bell
      const reminders = await db
        .collection(COLLECTIONS.MATCH_REMINDERS)
        .find({ matchId: mid })
        .toArray();
      const matchDoc = await db.collection(COLLECTIONS.MATCHES).findOne({ _id: mid });
      if (reminders.length > 0 && matchDoc) {
        const nowAlert = new Date();
        const notifs = reminders.map((r) => ({
          userId: r.userId,
          category: "MATCH",
          title: `LINEUPS OUT: ${matchDoc.team1Short} vs ${matchDoc.team2Short}!`,
          message: `Official Playing XI announced! Review your teams or let your B1–B4 backups auto-substitute.`,
          link: `/match/${mid.toString()}`,
          isRead: false,
          createdAt: nowAlert,
        }));
        await db.collection(COLLECTIONS.NOTIFICATIONS).insertMany(notifs);
        for (const n of notifs) emitUserNotification(n.userId.toString(), n);
        remindedUsers = notifs.length;
      }
    }

    await logAuditEvent({
      actorId: admin._id,
      actorUsername: admin.username,
      actorRole: admin.role,
      action: "PLAYING_XI_SAVED",
      entityType: "playingXI",
      entityId: mid.toString(),
      reason: `Configured ${pOids.length} Playing XI players (announced=${announced}, autoSwaps=${autoSwaps})`,
    });

    revalidatePath(`/match/${mid.toString()}`);
    revalidatePath(`/create-team/${mid.toString()}`);
    revalidatePath("/admin/matches");
    return {
      ok: true,
      message: `Saved Playing XI (${pOids.length} players)${
        autoSwaps > 0 ? ` • ${autoSwaps} backup auto-swaps applied` : ""
      }${remindedUsers > 0 ? ` • Alerted ${remindedUsers} fans` : ""}.`,
    };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to save Playing XI." };
  }
}

export async function adminSaveContestAction(payload) {
  try {
    const admin = await assertServerActionAdmin(PERMISSIONS.CONTESTS_MANAGE);
    const parsed = adminContestSchema.safeParse(payload);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message || "Invalid contest details." };
    }
    if (parsed.data.winnerCount > parsed.data.maxParticipants) {
      return { ok: false, error: "Winner count cannot exceed max participants." };
    }

    const db = await getDb();
    const mid = toObjectId(parsed.data.matchId);
    const match = await db.collection(COLLECTIONS.MATCHES).findOne({ _id: mid });
    if (!match) return { ok: false, error: "Match not found." };

    const now = new Date();
    const fields = {
      matchId: mid,
      name: parsed.data.name,
      description: parsed.data.description || "Official Fantasy Cricket Contest",
      category: parsed.data.category,
      entryCoins: parsed.data.entryCoins,
      prizePoolCoins: parsed.data.prizePoolCoins,
      maxParticipants: parsed.data.maxParticipants,
      winnerCount: parsed.data.winnerCount,
      maxEntriesPerUser: parsed.data.maxEntriesPerUser,
      guaranteed: parsed.data.guaranteed,
      isFlexible: Boolean(parsed.data.isFlexible),
      autoClone: parsed.data.autoClone !== false,
      prizeDistribution: buildPrizeDistribution(parsed.data.prizePoolCoins, parsed.data.winnerCount),
      updatedAt: now,
    };

    if (payload.contestId) {
      const cid = toObjectId(payload.contestId);
      await db.collection(COLLECTIONS.CONTESTS).updateOne({ _id: cid }, { $set: fields });
      await logAuditEvent({
        actorId: admin._id,
        actorUsername: admin.username,
        actorRole: admin.role,
        action: "CONTEST_UPDATED",
        entityType: "contest",
        entityId: cid.toString(),
        reason: `Updated contest ${fields.name}`,
      });
    } else {
      const ins = await db.collection(COLLECTIONS.CONTESTS).insertOne({
        ...fields,
        joinedCount: 0,
        status: "OPEN",
        isPrivate: fields.category === "PRIVATE",
        createdBy: toObjectId(admin._id),
        createdAt: now,
      });
      await logAuditEvent({
        actorId: admin._id,
        actorUsername: admin.username,
        actorRole: admin.role,
        action: "CONTEST_CREATED",
        entityType: "contest",
        entityId: ins.insertedId.toString(),
        reason: `Created contest ${fields.name}`,
      });
    }

    revalidatePath("/admin/contests");
    revalidatePath(`/contests/${mid.toString()}`);
    revalidatePath(`/match/${mid.toString()}`);
    return { ok: true, message: `Contest "${fields.name}" saved.` };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to save contest." };
  }
}

export async function adminUpdateContestStatusAction({ contestId, status, reason }) {
  try {
    const admin = await assertServerActionAdmin(PERMISSIONS.CONTESTS_MANAGE);
    const allowed = ["OPEN", "PAUSED", "CLOSED", "LIVE", "CANCELLED"];
    if (!allowed.includes(status)) return { ok: false, error: "Invalid contest status." };
    if (!reason || reason.trim().length < 4) {
      return { ok: false, error: "Provide an audit reason for status change." };
    }

    const db = await getDb();
    const cid = toObjectId(contestId);
    const contest = await db.collection(COLLECTIONS.CONTESTS).findOne({ _id: cid });
    if (!contest) return { ok: false, error: "Contest not found." };

    const now = new Date();
    await db.collection(COLLECTIONS.CONTESTS).updateOne(
      { _id: cid },
      { $set: { status, updatedAt: now } }
    );

    // If cancelled, refund entry Mania Coins idempotently to every entrant!
    let refunded = 0;
    if (status === "CANCELLED") {
      const entries = await db
        .collection(COLLECTIONS.CONTEST_ENTRIES)
        .find({ contestId: cid, status: { $ne: "CANCELLED" } })
        .toArray();
      for (const entry of entries) {
        if (Number(entry.entryCoinsPaid || 0) > 0) {
          await creditVirtualCoins({
            userId: entry.userId,
            amount: entry.entryCoinsPaid,
            coinBucket: "availableCoins",
            type: "CONTEST_REFUND",
            description: `Refund for cancelled contest "${contest.name}"`,
            idempotencyKey: `refund:${cid.toString()}:${entry._id.toString()}`,
            referenceType: "contest",
            referenceId: cid.toString(),
          });
          refunded++;
        }
        await db.collection(COLLECTIONS.CONTEST_ENTRIES).updateOne(
          { _id: entry._id },
          { $set: { status: "CANCELLED", updatedAt: now } }
        );
      }
    }

    await logAuditEvent({
      actorId: admin._id,
      actorUsername: admin.username,
      actorRole: admin.role,
      action: `CONTEST_STATUS_${status}`,
      entityType: "contest",
      entityId: cid.toString(),
      reason,
      before: { status: contest.status },
      after: { status, refundedEntries: refunded },
    });

    revalidatePath("/admin/contests");
    revalidatePath("/admin/leaderboards");
    revalidatePath(`/contest/${cid.toString()}`);
    return {
      ok: true,
      message:
        status === "CANCELLED"
          ? `Contest cancelled and ${refunded} entries refunded.`
          : `Contest status updated to ${status}.`,
    };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to update contest status." };
  }
}

export async function adminPublishScoringVersionAction({ format, version, name, rules, reason }) {
  try {
    const admin = await assertServerActionAdmin(PERMISSIONS.SCORING_MANAGE);
    if (!["T20", "ODI", "TEST"].includes(format)) return { ok: false, error: "Invalid format." };
    if (!version || !name) return { ok: false, error: "Version and name are required." };
    if (!reason || reason.trim().length < 4) return { ok: false, error: "Audit reason required." };

    const db = await getDb();
    const now = new Date();

    // Mark previous versions for this format as inactive (finalized matches keep their pinned scoringVersionId!)
    await db
      .collection(COLLECTIONS.SCORING_VERSIONS)
      .updateMany({ format, isActive: true }, { $set: { isActive: false, updatedAt: now } });

    const ins = await db.collection(COLLECTIONS.SCORING_VERSIONS).insertOne({
      format,
      version: String(version).trim(),
      name: String(name).trim(),
      isActive: true,
      rules,
      publishedBy: admin.username,
      createdAt: now,
      updatedAt: now,
    });

    await db.collection(COLLECTIONS.SCORING_RULES).insertOne({
      versionId: ins.insertedId,
      format,
      version: String(version).trim(),
      rules,
      createdAt: now,
    });

    await logAuditEvent({
      actorId: admin._id,
      actorUsername: admin.username,
      actorRole: admin.role,
      action: "SCORING_VERSION_PUBLISHED",
      entityType: "scoringVersion",
      entityId: ins.insertedId.toString(),
      reason,
      after: { format, version, name },
    });

    revalidatePath("/admin/scoring");
    revalidatePath("/points-system");
    return { ok: true, message: `Published scoring rule ${format} v${version} for future matches.` };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to publish scoring version." };
  }
}

export async function adminRecordMatchEventAction(payload) {
  try {
    const admin = await assertServerActionAdmin(PERMISSIONS.SCORING_MANAGE);
    const parsed = matchEventSchema.safeParse(payload);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message || "Invalid match event data." };
    }

    const db = await getDb();
    const mid = toObjectId(parsed.data.matchId);
    const pid = toObjectId(parsed.data.playerId);
    const match = await db.collection(COLLECTIONS.MATCHES).findOne({ _id: mid });
    if (!match) return { ok: false, error: "Match not found." };
    if (match.isFinalized) {
      return { ok: false, error: "Match is already finalized and locked against silent edits." };
    }

    const eventKey =
      payload.eventKey ||
      `${parsed.data.eventType}:${mid.toString()}:${pid.toString()}:${Date.now()}`;

    const eventDoc = {
      matchId: mid,
      playerId: pid,
      eventKey,
      eventType: parsed.data.eventType,
      payload: {
        inPlayingXI: parsed.data.inPlayingXI,
        isImpactPlayer: parsed.data.isImpactPlayer,
        runs: parsed.data.runs,
        ballsFaced: parsed.data.ballsFaced,
        fours: parsed.data.fours,
        sixes: parsed.data.sixes,
        isOut: parsed.data.isOut,
        oversBowled: parsed.data.oversBowled,
        maidens: parsed.data.maidens,
        runsConceded: parsed.data.runsConceded,
        wickets: parsed.data.wickets,
        lbwBowled: parsed.data.lbwBowled,
        dotBalls: parsed.data.dotBalls,
        catches: parsed.data.catches,
        stumpings: parsed.data.stumpings,
        runOutDirect: parsed.data.runOutDirect,
        runOutAssisted: parsed.data.runOutAssisted,
      },
      source: "ADMIN_VERIFIED",
      recordedBy: admin.username,
      reason: parsed.data.reason,
      status: "VERIFIED",
      createdAt: new Date(),
    };

    await db.collection(COLLECTIONS.MATCH_EVENTS).insertOne(eventDoc);
    const summary = await recalculateMatchScores(mid.toString());

    await logAuditEvent({
      actorId: admin._id,
      actorUsername: admin.username,
      actorRole: admin.role,
      action: "MATCH_SCORING_EVENT_RECORDED",
      entityType: "matchEvent",
      entityId: mid.toString(),
      reason: parsed.data.reason,
      after: { playerId: pid.toString(), eventType: parsed.data.eventType, ...summary },
    });

    revalidatePath("/admin/scoring");
    revalidatePath("/admin/results");
    revalidatePath(`/match/${mid.toString()}`);
    return {
      ok: true,
      summary,
      message: `Scorecard updated! Recalculated ${summary.teamsRecalculated} teams across ${summary.contestsUpdated} contests.`,
    };
  } catch (err) {
    if (err?.code === 11000) {
      return { ok: false, error: "Duplicate scoring event key ignored." };
    }
    return { ok: false, error: err?.message || "Failed to record match event." };
  }
}

export async function adminRecalculateMatchAction({ matchId, reason }) {
  try {
    const admin = await assertServerActionAdmin(PERMISSIONS.SCORING_MANAGE);
    if (!reason || reason.trim().length < 4) {
      return { ok: false, error: "Provide an audit reason for score recalculation." };
    }
    const summary = await recalculateMatchScores(matchId);
    await logAuditEvent({
      actorId: admin._id,
      actorUsername: admin.username,
      actorRole: admin.role,
      action: "MATCH_SCORES_RECALCULATED",
      entityType: "match",
      entityId: matchId,
      reason,
      after: summary,
    });
    revalidatePath("/admin/results");
    revalidatePath("/admin/scoring");
    revalidatePath(`/match/${matchId}`);
    return {
      ok: true,
      summary,
      message: `Recalculated ${summary.playersScored} players & ${summary.teamsRecalculated} teams.`,
    };
  } catch (err) {
    return { ok: false, error: err?.message || "Recalculation failed." };
  }
}

/**
 * Finalizes a completed match: recalculates final authoritative rankings,
 * credits virtual Mania Coin prizes idempotently, sends notifications, and
 * records an immutable audit trail entry.
 */
export async function adminFinalizeMatchAction({ matchId, resultSummary, reason }) {
  try {
    const admin = await assertServerActionAdmin(PERMISSIONS.RESULTS_FINALIZE);
    if (!reason || reason.trim().length < 5) {
      return { ok: false, error: "Provide a verification reason (min 5 chars) to finalize results." };
    }

    const db = await getDb();
    const mid = toObjectId(matchId);
    const match = await db.collection(COLLECTIONS.MATCHES).findOne({ _id: mid });
    if (!match) return { ok: false, error: "Match not found." };
    if (match.isFinalized) {
      return { ok: false, error: "Match is already finalized." };
    }

    // Step 1: Final authoritative score & rank recalculation
    const recalc = await recalculateMatchScores(mid.toString());
    const now = new Date();

    // Step 2: Settle every active contest and distribute virtual Mania Coins idempotently
    const contests = await db
      .collection(COLLECTIONS.CONTESTS)
      .find({ matchId: mid, status: { $ne: "CANCELLED" } })
      .toArray();

    let totalWinnersRewarded = 0;
    let totalCoinsDistributed = 0;

    for (const contest of contests) {
      const lbRows = await db
        .collection(COLLECTIONS.LEADERBOARDS)
        .find({ contestId: contest._id })
        .sort({ rank: 1 })
        .toArray();

      // Flexible Contest: proportionally scale prize distribution when partially filled
      let effectiveDist = contest.prizeDistribution;
      if (
        contest.isFlexible &&
        lbRows.length > 0 &&
        lbRows.length < Number(contest.maxParticipants || 1)
      ) {
        const fillRatio = lbRows.length / Number(contest.maxParticipants || 1);
        const scaledPool = Math.round(Number(contest.prizePoolCoins || 0) * fillRatio);
        const scaledWinners = Math.max(1, Math.min(lbRows.length, Math.round(Number(contest.winnerCount || 1) * fillRatio)));
        effectiveDist = buildPrizeDistribution(scaledPool, scaledWinners);
      }

      for (const row of lbRows) {
        const prizeCoins = getPrizeForRank(effectiveDist, row.rank);
        if (prizeCoins > 0) {
          const res = await creditVirtualCoins({
            userId: row.userId,
            amount: prizeCoins,
            coinBucket: "winningsBalance",
            type: "CONTEST_REWARD",
            description: `Rank #${row.rank} winnings in "${contest.name}" (${match.team1Short} vs ${match.team2Short})`,
            idempotencyKey: `prize:${contest._id.toString()}:${row.entryId.toString()}`,
            referenceType: "contest",
            referenceId: contest._id.toString(),
            metadata: { rank: row.rank, totalPoints: row.totalPoints },
          });

          if (!res.duplicated) {
            totalWinnersRewarded++;
            totalCoinsDistributed += prizeCoins;
            await db.collection(COLLECTIONS.USER_PROFILES).updateOne(
              { userId: row.userId },
              {
                $inc: { "stats.contestsWon": 1, "stats.totalFantasyPoints": row.totalPoints },
                $set: { updatedAt: now },
              }
            );
          }

          const notif = {
            userId: row.userId,
            category: "REWARD",
            title: `You Ranked #${row.rank} & Won ₹${prizeCoins.toLocaleString("en-IN")}!`,
            message: `"${row.teamName}" scored ${row.totalPoints} pts in "${contest.name}". Credited to Withdrawable Winnings!`,
            link: `/leaderboard/${contest._id.toString()}`,
            isRead: false,
            createdAt: now,
          };
          await db.collection(COLLECTIONS.NOTIFICATIONS).insertOne(notif);
          emitUserNotification(row.userId.toString(), notif);
        }

        await db.collection(COLLECTIONS.CONTEST_ENTRIES).updateOne(
          { _id: row.entryId },
          { $set: { status: "SETTLED", prizeWonCoins: prizeCoins, updatedAt: now } }
        );
      }

      await db.collection(COLLECTIONS.CONTESTS).updateOne(
        { _id: contest._id },
        { $set: { status: "COMPLETED", finalizedAt: now, updatedAt: now } }
      );
    }

    // Step 3: Lock match as COMPLETED & finalized
    await db.collection(COLLECTIONS.MATCHES).updateOne(
      { _id: mid },
      {
        $set: {
          status: "COMPLETED",
          isFinalized: true,
          finalizedAt: now,
          finalizedBy: admin.username,
          "liveScore.summary": resultSummary || match.liveScore?.summary || "Official Result Finalized",
          updatedAt: now,
        },
      }
    );

    emitMatchUpdate(mid.toString(), { status: "COMPLETED", isFinalized: true });

    await logAuditEvent({
      actorId: admin._id,
      actorUsername: admin.username,
      actorRole: admin.role,
      action: "MATCH_RESULTS_FINALIZED",
      entityType: "match",
      entityId: mid.toString(),
      reason,
      after: {
        ...recalc,
        contestsSettled: contests.length,
        totalWinnersRewarded,
        totalCoinsDistributed,
      },
    });

    revalidatePath("/admin/results");
    revalidatePath("/admin/matches");
    revalidatePath(`/match/${mid.toString()}`);
    revalidatePath("/home");
    return {
      ok: true,
      message: `Match finalized! Distributed ₹${totalCoinsDistributed.toLocaleString("en-IN")} across ${totalWinnersRewarded} winning entries.`,
    };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to finalize match." };
  }
}

export async function adminAdjustWalletAction(payload) {
  try {
    const admin = await assertServerActionAdmin(PERMISSIONS.WALLET_ADJUST);
    const parsed = adminWalletAdjustmentSchema.safeParse(payload);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message || "Invalid adjustment." };
    }

    const key = `admin_adj:${admin._id}:${parsed.data.userId}:${Date.now()}`;
    if (parsed.data.amount > 0) {
      await creditVirtualCoins({
        userId: parsed.data.userId,
        amount: parsed.data.amount,
        coinBucket: parsed.data.coinBucket,
        type: "ADMIN_ADJUSTMENT",
        description: `Admin Credit: ${parsed.data.reason}`,
        idempotencyKey: key,
        actor: admin,
      });
    } else {
      await debitVirtualCoins({
        userId: parsed.data.userId,
        amount: Math.abs(parsed.data.amount),
        type: "ADMIN_ADJUSTMENT",
        description: `Admin Debit: ${parsed.data.reason}`,
        idempotencyKey: key,
        allowPromoContribution: false,
        forceBucket: parsed.data.coinBucket,
        actor: admin,
      });
    }

    revalidatePath("/admin/wallet");
    revalidatePath("/admin/transactions");
    return { ok: true, message: "Virtual wallet adjusted and recorded in immutable audit ledger." };
  } catch (err) {
    return { ok: false, error: err?.message || "Wallet adjustment failed." };
  }
}

export async function adminBroadcastNotificationAction({ title, message, link = "/home", targetRole = "ALL" }) {
  try {
    const admin = await assertServerActionAdmin(PERMISSIONS.NOTIFICATIONS_BROADCAST);
    if (!title || title.trim().length < 3 || !message || message.trim().length < 5) {
      return { ok: false, error: "Title and message are required." };
    }

    const db = await getDb();
    const filter = targetRole === "ALL" ? { status: "ACTIVE" } : { status: "ACTIVE", role: targetRole };
    const users = await db.collection(COLLECTIONS.USERS).find(filter, { projection: { _id: 1 } }).toArray();
    const now = new Date();

    if (users.length > 0) {
      const docs = users.map((u) => ({
        userId: u._id,
        category: "ANNOUNCEMENT",
        title: title.trim(),
        message: message.trim(),
        link: link || "/home",
        isRead: false,
        sentBy: admin.username,
        createdAt: now,
      }));
      await db.collection(COLLECTIONS.NOTIFICATIONS).insertMany(docs);
      for (const d of docs) {
        emitUserNotification(d.userId.toString(), d);
      }
    }

    await logAuditEvent({
      actorId: admin._id,
      actorUsername: admin.username,
      actorRole: admin.role,
      action: "ADMIN_NOTIFICATION_BROADCAST",
      entityType: "notification",
      reason: `Broadcast to ${users.length} users (${targetRole}): ${title.trim()}`,
    });

    revalidatePath("/admin/notifications");
    return { ok: true, message: `Broadcast sent to ${users.length} active users.` };
  } catch (err) {
    return { ok: false, error: err?.message || "Broadcast failed." };
  }
}

export async function adminUpdateAppSettingsAction(payload) {
  try {
    const admin = await assertServerActionAdmin(PERMISSIONS.SETTINGS_MANAGE);
    const db = await getDb();
    const now = new Date();

    const existingSettings = await db.collection(COLLECTIONS.APP_SETTINGS).findOne({ key: "global" });
    const incomingApiKey = String(payload.sportsApiKey || "").trim();

    const update = {
      upiId: String(payload.upiId || "cricketmania@upi").trim(),
      upiMerchantName: String(payload.upiMerchantName || "Cricket Mania").trim(),
      minDepositInr: Math.max(1, Number(payload.minDepositInr ?? 50)),
      maxDepositInr: Math.max(50, Number(payload.maxDepositInr ?? 50000)),
      minWithdrawInr: Math.max(1, Number(payload.minWithdrawInr ?? 100)),
      maxWithdrawInr: Math.max(100, Number(payload.maxWithdrawInr ?? 25000)),
      depositsEnabled: payload.depositsEnabled !== false,
      withdrawalsEnabled: payload.withdrawalsEnabled !== false,
      requireKycForWithdrawal: Boolean(payload.requireKycForWithdrawal),
      dreamCoinsPerEntryPercent: Math.min(50, Math.max(0, Number(payload.dreamCoinsPerEntryPercent ?? 10))),
      sportsApiBaseUrl: String(payload.sportsApiBaseUrl ?? existingSettings?.sportsApiBaseUrl ?? "").trim(),
      sportsApiKey: incomingApiKey || existingSettings?.sportsApiKey || "",
      autoSyncEnabled: Boolean(payload.autoSyncEnabled),
      autoSyncIntervalSeconds: Math.max(30, Math.min(600, Number(payload.autoSyncIntervalSeconds ?? 60))),
      welcomeBonusCoins: Math.max(0, Number(payload.welcomeBonusCoins ?? 500)),
      promotionalWelcomeCoins: Math.max(0, Number(payload.promotionalWelcomeCoins ?? 100)),
      referralRewardReferrer: Math.max(0, Number(payload.referralRewardReferrer ?? 150)),
      referralRewardReferee: Math.max(0, Number(payload.referralRewardReferee ?? 100)),
      dailyPracticeRewardCoins: Math.max(0, Number(payload.dailyPracticeRewardCoins ?? 50)),
      promoCoinMaxUsagePercent: Math.min(100, Math.max(0, Number(payload.promoCoinMaxUsagePercent ?? 25))),
      deadlineMinutesBeforeStart: Math.max(0, Number(payload.deadlineMinutesBeforeStart ?? 5)),
      allowNewRegistrations: Boolean(payload.allowNewRegistrations),
      allowPrivateContests: Boolean(payload.allowPrivateContests),
      maintenanceMode: Boolean(payload.maintenanceMode),
      teamRules: {
        totalPlayers: Number(payload.totalPlayers ?? 11),
        maxCredits: Number(payload.maxCredits ?? 100),
        maxPerRealTeam: Number(payload.maxPerRealTeam ?? 7),
        maxTeamsPerUserPerMatch: Number(payload.maxTeamsPerUserPerMatch ?? 6),
        captainMultiplier: Number(payload.captainMultiplier ?? 2),
        viceCaptainMultiplier: Number(payload.viceCaptainMultiplier ?? 1.5),
        categories: {
          WK: { label: "Wicket Keeper", min: Number(payload.wkMin ?? 1), max: Number(payload.wkMax ?? 4) },
          BAT: { label: "Batter", min: Number(payload.batMin ?? 3), max: Number(payload.batMax ?? 6) },
          AR: { label: "All-Rounder", min: Number(payload.arMin ?? 1), max: Number(payload.arMax ?? 4) },
          BOWL: { label: "Bowler", min: Number(payload.bowlMin ?? 3), max: Number(payload.bowlMax ?? 6) },
        },
      },
      updatedAt: now,
      updatedBy: admin.username,
    };

    await db.collection(COLLECTIONS.APP_SETTINGS).updateOne(
      { key: "global" },
      { $set: update, $setOnInsert: { key: "global", createdAt: now } },
      { upsert: true }
    );

    await logAuditEvent({
      actorId: admin._id,
      actorUsername: admin.username,
      actorRole: admin.role,
      action: "APP_SETTINGS_UPDATED",
      entityType: "appSettings",
      entityId: "global",
      reason: payload.reason || "Updated platform configuration",
      after: update,
    });

    revalidatePath("/admin/settings");
    return { ok: true, message: "Application settings saved." };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to update settings." };
  }
}

export async function adminTriggerSportsSyncAction() {
  try {
    const admin = await assertServerActionAdmin(PERMISSIONS.MATCHES_MANAGE);
    const res = await syncMatchesFromSportsApi();
    await logAuditEvent({
      actorId: admin._id,
      actorUsername: admin.username,
      actorRole: admin.role,
      action: "SPORTS_API_SYNC_TRIGGERED",
      entityType: "sportsApi",
      reason: res.message,
      after: { ok: res.ok, syncedCount: res.syncedCount },
    });
    revalidatePath("/admin/leaderboards");
    revalidatePath("/admin/matches");
    revalidatePath("/home");
    return res;
  } catch (err) {
    return { ok: false, message: err?.message || "Sports API sync failed." };
  }
}

/**
 * Admin-only Live Over Simulator for clearly-labelled SAMPLE/DEMO matches.
 * Strictly blocked for official API matches so live official data is never fabricated.
 * Simulates 1 cricket over, updates liveScore + recent over balls, records verified
 * matchEvents, recalculates playerPoints + leaderboards, and pushes Socket.IO updates!
 */
export async function adminSimulateNextOverAction({ matchId }) {
  try {
    const admin = await assertServerActionAdmin(PERMISSIONS.SCORING_MANAGE);
    const db = await getDb();
    const mid = toObjectId(matchId);
    const match = await db.collection(COLLECTIONS.MATCHES).findOne({ _id: mid });
    if (!match) return { ok: false, error: "Match not found." };
    if (!match.isDemoData) {
      return {
        ok: false,
        error: "Live Over Simulator is strictly restricted to Sample/Demo matches.",
      };
    }
    if (match.isFinalized) {
      return { ok: false, error: "Match is already finalized." };
    }

    const players = await db
      .collection(COLLECTIONS.PLAYERS)
      .find({ realTeamId: { $in: [match.team1Id, match.team2Id] } })
      .toArray();

    const team2Batters = players.filter(
      (p) => p.realTeamId?.equals(match.team2Id) && ["BAT", "WK", "AR"].includes(p.category)
    );
    const team1Bowlers = players.filter(
      (p) => p.realTeamId?.equals(match.team1Id) && ["BOWL", "AR"].includes(p.category)
    );
    const team1Fielders = players.filter((p) => p.realTeamId?.equals(match.team1Id));

    const striker = team2Batters[Math.floor(Math.random() * team2Batters.length)] || players[0];
    const bowler = team1Bowlers[Math.floor(Math.random() * team1Bowlers.length)] || players[players.length - 1];
    const fielder = team1Fielders[Math.floor(Math.random() * team1Fielders.length)] || bowler;

    const outcomes = ["0", "1", "1", "2", "4", "0", "1", "6", "W", "0", "2", "4"];
    const balls = [];
    let overRuns = 0;
    let overFours = 0;
    let overSixes = 0;
    let overDots = 0;
    let overWickets = 0;

    for (let i = 0; i < 6; i++) {
      const ball = outcomes[Math.floor(Math.random() * outcomes.length)];
      balls.push(ball);
      if (ball === "W") {
        overWickets += 1;
        overDots += 1;
      } else {
        const r = Number(ball);
        overRuns += r;
        if (r === 0) overDots += 1;
        if (r === 4) overFours += 1;
        if (r === 6) overSixes += 1;
      }
    }

    // Parse & increment Team 2 live score cleanly
    const prevScoreStr = match.liveScore?.team2Score || "120/3";
    const [prevR, prevW] = prevScoreStr.split("/").map((x) => parseInt(x, 10) || 0);
    const prevOv = parseFloat(match.liveScore?.team2Overs || "14.0") || 14;
    const nextRuns = prevR + overRuns;
    const nextWkts = Math.min(10, prevW + overWickets);
    const nextOvers = Math.min(20, Math.floor(prevOv) + 1);

    const t1Target = parseInt((match.liveScore?.team1Score || "184/5").split("/")[0], 10) + 1 || 185;
    const runsNeeded = Math.max(0, t1Target - nextRuns);
    const ballsLeft = Math.max(0, (20 - nextOvers) * 6);
    const summary =
      runsNeeded === 0
        ? `${match.team2Short} chased down the target! (Sample Live Simulator)`
        : `${match.team2Short} need ${runsNeeded} runs in ${ballsLeft} balls • Last over: ${balls.join(" ")} (Sample Live)`;

    const now = new Date();
    const ts = Date.now();

    // Persist batting delta event for striker
    await db.collection(COLLECTIONS.MATCH_EVENTS).insertOne({
      matchId: mid,
      playerId: striker._id,
      eventKey: `sim_bat:${mid.toString()}:${striker._id.toString()}:${ts}`,
      eventType: "BATTING_STATS",
      payload: {
        inPlayingXI: true,
        runs: overRuns,
        ballsFaced: 6,
        fours: overFours,
        sixes: overSixes,
        isOut: overWickets > 0,
      },
      source: "DEMO_SIMULATOR",
      recordedBy: admin.username,
      reason: `Simulated Over ${nextOvers}: ${balls.join(" ")}`,
      status: "VERIFIED",
      createdAt: now,
    });

    // Persist bowling delta event for bowler
    const prevBowlerPts = await db
      .collection(COLLECTIONS.PLAYER_POINTS)
      .findOne({ matchId: mid, playerId: bowler._id });
    const prevBowlerOv = Number(prevBowlerPts?.stats?.oversBowled || 0);

    await db.collection(COLLECTIONS.MATCH_EVENTS).insertOne({
      matchId: mid,
      playerId: bowler._id,
      eventKey: `sim_bowl:${mid.toString()}:${bowler._id.toString()}:${ts}`,
      eventType: "BOWLING_STATS",
      payload: {
        inPlayingXI: true,
        oversBowled: Math.min(4, Math.floor(prevBowlerOv) + 1),
        maidens: overRuns === 0 ? 1 : 0,
        runsConceded: overRuns,
        wickets: overWickets,
        lbwBowled: overWickets > 0 && Math.random() > 0.5 ? 1 : 0,
        dotBalls: overDots,
      },
      source: "DEMO_SIMULATOR",
      recordedBy: admin.username,
      reason: `Simulated Over ${nextOvers} bowled by ${bowler.name}`,
      status: "VERIFIED",
      createdAt: now,
    });

    if (overWickets > 0 && fielder && !fielder._id.equals(bowler._id)) {
      await db.collection(COLLECTIONS.MATCH_EVENTS).insertOne({
        matchId: mid,
        playerId: fielder._id,
        eventKey: `sim_fld:${mid.toString()}:${fielder._id.toString()}:${ts}`,
        eventType: "FIELDING_STATS",
        payload: { inPlayingXI: true, catches: 1 },
        source: "DEMO_SIMULATOR",
        recordedBy: admin.username,
        reason: `Simulated catch by ${fielder.name} in Over ${nextOvers}`,
        status: "VERIFIED",
        createdAt: now,
      });
    }

    const crr = nextOvers > 0 ? (nextRuns / nextOvers).toFixed(2) : "0.00";
    const rrr = ballsLeft > 0 ? ((runsNeeded / ballsLeft) * 6).toFixed(2) : "0.00";

    // Build realistic Dream11 Ball-by-Ball Commentary entries for the simulated over
    const commSnippets = {
      "0": [
        "Tight length delivery on off stump, defended solidly back to the bowler.",
        "Good bounce outside off, beaten on the outside edge! Dot ball.",
      ],
      "1": [
        "Worked smoothly into the mid-wicket gap for a quick single.",
        "Tapped gently to point and scampers across for one.",
      ],
      "2": [
        "Punched into the deep cover pocket — great running brings back two!",
        "Tucked fine past square leg for a comfortable couple.",
      ],
      "4": [
        "FOUR! Cracking cover drive through the infield — raced away to the rope!",
        "FOUR! Short and punished with a fierce pull shot to deep mid-wicket!",
      ],
      "6": [
        "SIX! Clean strike launched way back into the second tier over long-on!",
        "MASSIVE SIX! Steps down the track and deposits it into the crowd!",
      ],
      "W": [
        `OUT! Big breakthrough! ${bowler.shortName} draws the edge and ${fielder.shortName} takes a sharp catch!`,
        `WICKET! Cleaned up! ${striker.shortName} departs after trying to go big!`,
      ],
    };
    const newCommLines = balls.map((b, idx) => {
      const pool = commSnippets[b] || commSnippets["1"];
      const desc = pool[idx % pool.length];
      return {
        id: `${ts}_${idx}`,
        over: `${Math.max(0, nextOvers - 1)}.${idx + 1}`,
        outcome: b,
        bowler: bowler.shortName,
        batter: striker.shortName,
        text: `${bowler.shortName} to ${striker.shortName}, ${desc}`,
        createdAt: now,
      };
    }).reverse();

    const prevComm = Array.isArray(match.commentary) ? match.commentary : [];
    const updatedCommentary = [...newCommLines, ...prevComm].slice(0, 60);

    const prevFow = Array.isArray(match.liveScore?.fallOfWickets) ? match.liveScore.fallOfWickets : [];
    const updatedFow =
      overWickets > 0
        ? [
            ...prevFow,
            `${nextRuns}/${nextWkts} (${striker.shortName}, ${nextOvers - 1}.${balls.indexOf("W") + 1} ov)`,
          ].slice(-10)
        : prevFow;

    const nextLiveScore = {
      team1Score: match.liveScore?.team1Score || "184/5",
      team1Overs: match.liveScore?.team1Overs || "20.0 ov",
      team2Score: `${nextRuns}/${nextWkts}`,
      team2Overs: `${nextOvers}.0 ov`,
      crr,
      rrr,
      partnership: overWickets > 0 ? "0 (0)" : `${Math.max(12, overRuns + 18)} (${Math.max(8, 12)})`,
      fallOfWickets: updatedFow,
      lastOverBalls: balls,
      lastOverBowler: bowler.shortName,
      lastOverBatter: striker.shortName,
      summary,
    };

    await db.collection(COLLECTIONS.MATCHES).updateOne(
      { _id: mid },
      {
        $set: {
          status: "LIVE",
          liveScore: nextLiveScore,
          commentary: updatedCommentary,
          updatedAt: now,
        },
      }
    );

    const recalc = await recalculateMatchScores(mid.toString());
    emitMatchUpdate(mid.toString(), {
      status: "LIVE",
      liveScore: nextLiveScore,
      commentary: updatedCommentary.slice(0, 12),
    });

    await logAuditEvent({
      actorId: admin._id,
      actorUsername: admin.username,
      actorRole: admin.role,
      action: "DEMO_MATCH_OVER_SIMULATED",
      entityType: "match",
      entityId: mid.toString(),
      reason: `Simulated Over ${nextOvers} (${balls.join(" ")}) on sample match`,
      after: { score: nextLiveScore.team2Score, ...recalc },
    });

    revalidatePath("/admin/leaderboards");
    revalidatePath(`/match/${mid.toString()}`);
    return {
      ok: true,
      balls,
      liveScore: nextLiveScore,
      message: `Over ${nextOvers} simulated (${balls.join(" ")})! ${striker.shortName} +${overRuns} runs, ${bowler.shortName} ${overWickets}W. Leaderboards updated live!`,
    };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to simulate over." };
  }
}

/**
 * On-demand squad fetch for an official match. The free API tier often reports
 * `hasSquad: false`, so the nightly sync never imports its players. An admin can
 * try the squad endpoint manually — this costs one API hit, only when clicked.
 */
export async function adminFetchMatchSquadAction({ matchId }) {
  try {
    const admin = await assertServerActionAdmin(PERMISSIONS.PLAYERS_MANAGE);
    const mid = toObjectId(matchId);
    if (!mid) return { ok: false, error: "Invalid match ID." };

    const db = await getDb();
    const match = await db.collection(COLLECTIONS.MATCHES).findOne({ _id: mid });
    if (!match) return { ok: false, error: "Match not found." };
    if (!match.externalId) {
      return { ok: false, error: "This match has no official API ID. Use Bulk Import Squad instead." };
    }

    const res = await fetchMatchSquadFromSportsApi(match.externalId);
    if (!res.ok || !Array.isArray(res.players) || res.players.length === 0) {
      return {
        ok: false,
        error: res.error || "Squad not available from the sports provider for this match yet.",
      };
    }

    const [t1, t2] = await Promise.all([
      db.collection(COLLECTIONS.REAL_TEAMS).findOne({ _id: match.team1Id }),
      db.collection(COLLECTIONS.REAL_TEAMS).findOne({ _id: match.team2Id }),
    ]);
    const now = new Date();
    let created = 0;
    let updated = 0;

    for (const p of res.players) {
      const teamLabel = String(p.teamName || "").toLowerCase();
      const target =
        teamLabel.includes(String(t1?.shortName || "").toLowerCase()) ||
        teamLabel.includes(String(t1?.name || "").toLowerCase())
          ? t1
          : t2;
      if (!target) continue;
      const filter = { name: p.name, realTeamId: target._id };
      const existing = await db.collection(COLLECTIONS.PLAYERS).findOne(filter);
      await db.collection(COLLECTIONS.PLAYERS).updateOne(
        filter,
        {
          $setOnInsert: {
            externalId: p.externalId || "",
            name: p.name,
            shortName: p.shortName,
            realTeamId: target._id,
            teamShortName: target.shortName,
            category: p.category,
            credits: p.credits,
            isAvailable: true,
            createdAt: now,
          },
        },
        { upsert: true }
      );
      if (existing) updated++;
      else created++;
    }

    await logAuditEvent({
      actorId: admin._id,
      actorUsername: admin.username,
      actorRole: admin.role,
      action: "MATCH_SQUAD_FETCHED",
      entityType: "match",
      entityId: mid.toString(),
      reason: `On-demand squad fetch from official sports API (${created} new, ${updated} existing)`,
      metadata: { created, updated },
    });

    revalidatePath("/admin/matches");
    revalidatePath(`/match/${mid.toString()}`);
    revalidatePath(`/create-team/${mid.toString()}`);
    return {
      ok: created + updated > 0,
      message: `Squad synced: ${created} new player(s), ${updated} already existed.`,
      created,
      updated,
    };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to fetch match squad." };
  }
}

/**
 * Admin Bulk Squad Importer for Official CricketData.org matches where free tier has `hasSquad: false`.
 * Accepts newline-separated rows per team: `Player Name, ROLE (WK/BAT/AR/BOWL), Credits`
 */
export async function adminBulkImportSquadAction({ matchId, team1Text = "", team2Text = "" }) {
  try {
    const admin = await assertServerActionAdmin(PERMISSIONS.PLAYERS_MANAGE);
    const db = await getDb();
    const mid = toObjectId(matchId);
    const match = await db.collection(COLLECTIONS.MATCHES).findOne({ _id: mid });
    if (!match) return { ok: false, error: "Match not found." };

    const [t1, t2] = await Promise.all([
      db.collection(COLLECTIONS.REAL_TEAMS).findOne({ _id: match.team1Id }),
      db.collection(COLLECTIONS.REAL_TEAMS).findOne({ _id: match.team2Id }),
    ]);

    const parseLines = (raw, realTeam) => {
      if (!realTeam) return [];
      const rows = [];
      for (const line of String(raw || "").split(/\r?\n/)) {
        const clean = line.trim();
        if (!clean) continue;
        const parts = clean.split(",").map((p) => p.trim());
        const name = parts[0];
        if (!name || name.length < 2) continue;
        const roleRaw = (parts[1] || "BAT").toUpperCase();
        const category = ["WK", "BAT", "AR", "BOWL"].includes(roleRaw) ? roleRaw : "BAT";
        const credits = Math.max(6.5, Math.min(11, parseFloat(parts[2]) || 8.0));
        rows.push({
          name,
          shortName: name.split(/\s+/).slice(-1)[0] || name,
          realTeamId: realTeam._id,
          teamShortName: realTeam.shortName,
          category,
          credits,
        });
      }
      return rows;
    };

    const allPlayers = [...parseLines(team1Text, t1), ...parseLines(team2Text, t2)];
    if (allPlayers.length === 0) {
      return { ok: false, error: "Enter at least one player line (e.g., Alyssa Healy, WK, 9.5)." };
    }

    const now = new Date();
    let upserted = 0;
    for (const p of allPlayers) {
      await db.collection(COLLECTIONS.PLAYERS).updateOne(
        { name: p.name, realTeamId: p.realTeamId },
        {
          $set: {
            shortName: p.shortName,
            teamShortName: p.teamShortName,
            category: p.category,
            credits: p.credits,
            isAvailable: true,
            updatedAt: now,
          },
          $setOnInsert: {
            battingStyle: "Right-hand bat",
            bowlingStyle: p.category === "BOWL" ? "Right-arm pace" : "",
            avatarUrl: "",
            selectionPercent: 52,
            recentPointsAvg: 44,
            createdAt: now,
          },
        },
        { upsert: true }
      );
      upserted++;
    }

    await db.collection(COLLECTIONS.MATCHES).updateOne(
      { _id: mid },
      { $set: { hasSquad: true, updatedAt: now } }
    );

    await logAuditEvent({
      actorId: admin._id,
      actorUsername: admin.username,
      actorRole: admin.role,
      action: "SQUAD_BULK_IMPORTED",
      entityType: "match",
      entityId: mid.toString(),
      reason: `Imported ${upserted} squad players for ${match.team1Short} vs ${match.team2Short}`,
    });

    revalidatePath(`/create-team/${mid.toString()}`);
    revalidatePath(`/match/${mid.toString()}`);
    revalidatePath("/admin/matches");
    revalidatePath("/admin/players");
    return { ok: true, message: `Imported ${upserted} squad players for ${match.team1Short} vs ${match.team2Short}!` };
  } catch (err) {
    return { ok: false, error: err?.message || "Squad import failed." };
  }
}

export async function adminRunAutoLifecycleAction() {
  try {
    await assertServerActionAdmin(PERMISSIONS.RESULTS_FINALIZE);
    const res = await runAutoLifecycleTasks();
    revalidatePath("/admin/results");
    revalidatePath("/admin/contests");
    return {
      ok: true,
      message: `Auto-Lifecycle complete: ${res.refunds.cancelledContests} unfilled contests refunded (${res.refunds.refundedEntries} entries), ${res.settlements.finalizedMatches} completed official matches auto-settled!`,
    };
  } catch (err) {
    return { ok: false, error: err?.message || "Auto-lifecycle run failed." };
  }
}

