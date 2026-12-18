"use server";

import { revalidatePath } from "next/cache";
import { getDb, toObjectId } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import { assertServerActionAdmin, hashPassword } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/permissions";
import {
  creditVirtualCoins,
  debitVirtualCoins,
  creditDreamCoins,
  spendDreamCoins,
  ensureVirtualWallet,
} from "@/lib/wallet/ledger";
import { recalculateMatchScores } from "@/lib/scoring/recalculator";
import { buildPrizeDistribution } from "@/models/index";
import { logAuditEvent } from "@/lib/utils/audit";
import { emitMatchUpdate, emitUserNotification } from "@/lib/realtime/emitter";

function cleanReason(reason, minLen = 4) {
  const s = String(reason || "").trim();
  if (s.length < minLen) throw new Error(`Audit reason required (min ${minLen} characters).`);
  return s;
}

/* ============================================================================
 * MODULE A: DEEP USER & 5-BUCKET PRECISION WALLET CONTROL
 * ========================================================================== */

export async function adminEditUserProfileAction({
  userId,
  displayName,
  username,
  email,
  mobile = "",
  status,
  withdrawalsFrozen,
  reason,
}) {
  try {
    const admin = await assertServerActionAdmin(PERMISSIONS.USERS_DEEP_MANAGE);
    const auditReason = cleanReason(reason);
    const uid = toObjectId(userId);
    if (!uid) return { ok: false, error: "Invalid user ID." };

    const db = await getDb();
    const target = await db.collection(COLLECTIONS.USERS).findOne({ _id: uid });
    if (!target) return { ok: false, error: "User not found." };
    if (target.role === "SUPER_ADMIN" && admin.role !== "SUPER_ADMIN") {
      return { ok: false, error: "Only a Super Admin can edit a Super Admin account." };
    }

    const cleanName = String(displayName || target.displayName || "").trim().slice(0, 60);
    const cleanUser = String(username || target.username || "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, "");
    const cleanEmail = String(email || target.email || "").trim().toLowerCase();
    const cleanMobile = String(mobile ?? target.mobile ?? "").trim().slice(0, 20);
    const nextStatus = ["ACTIVE", "SUSPENDED", "BANNED"].includes(status) ? status : target.status;

    if (cleanName.length < 2) return { ok: false, error: "Display name must be at least 2 characters." };
    if (cleanUser.length < 3) return { ok: false, error: "Username must be at least 3 alphanumeric/underscore chars." };
    if (!cleanEmail.includes("@")) return { ok: false, error: "Valid email required." };

    if (cleanUser !== target.username) {
      const clash = await db.collection(COLLECTIONS.USERS).findOne({ username: cleanUser, _id: { $ne: uid } });
      if (clash) return { ok: false, error: `Username @${cleanUser} is already taken.` };
    }
    if (cleanEmail !== target.email) {
      const clash = await db.collection(COLLECTIONS.USERS).findOne({ email: cleanEmail, _id: { $ne: uid } });
      if (clash) return { ok: false, error: `Email ${cleanEmail} is already registered.` };
    }

    const now = new Date();
    const patch = {
      displayName: cleanName,
      username: cleanUser,
      email: cleanEmail,
      mobile: cleanMobile,
      status: target.role === "SUPER_ADMIN" ? "ACTIVE" : nextStatus,
      withdrawalsFrozen: Boolean(withdrawalsFrozen),
      updatedAt: now,
    };

    const updateDoc = { $set: patch };
    if (patch.status !== "ACTIVE") {
      updateDoc.$inc = { sessionVersion: 1 };
    }

    await db.collection(COLLECTIONS.USERS).updateOne({ _id: uid }, updateDoc);
    await db.collection(COLLECTIONS.USER_PROFILES).updateOne(
      { userId: uid },
      { $set: { displayName: cleanName, updatedAt: now } },
      { upsert: true }
    );

    await logAuditEvent({
      actorId: admin._id,
      actorUsername: admin.username,
      actorRole: admin.role,
      action: "USER_DEEP_PROFILE_EDITED",
      entityType: "user",
      entityId: uid.toString(),
      reason: auditReason,
      before: {
        displayName: target.displayName,
        username: target.username,
        email: target.email,
        status: target.status,
        withdrawalsFrozen: Boolean(target.withdrawalsFrozen),
      },
      after: patch,
    });

    revalidatePath("/admin/users");
    revalidatePath(`/admin/users/${uid.toString()}`);
    return { ok: true, message: `Updated profile & controls for @${cleanUser}.` };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to update user profile." };
  }
}

export async function adminForceResetPasswordAction({ userId, newPassword, reason }) {
  try {
    const admin = await assertServerActionAdmin(PERMISSIONS.USERS_DEEP_MANAGE);
    const auditReason = cleanReason(reason);
    const uid = toObjectId(userId);
    if (!uid) return { ok: false, error: "Invalid user ID." };
    if (!newPassword || String(newPassword).length < 6) {
      return { ok: false, error: "New password must be at least 6 characters." };
    }

    const db = await getDb();
    const target = await db.collection(COLLECTIONS.USERS).findOne({ _id: uid });
    if (!target) return { ok: false, error: "User not found." };
    if (target.role === "SUPER_ADMIN" && admin.role !== "SUPER_ADMIN") {
      return { ok: false, error: "Only Super Admin can reset a Super Admin password." };
    }

    const passwordHash = await hashPassword(String(newPassword));
    await db.collection(COLLECTIONS.USERS).updateOne(
      { _id: uid },
      {
        $set: { passwordHash, updatedAt: new Date() },
        $inc: { sessionVersion: 1 },
      }
    );

    await logAuditEvent({
      actorId: admin._id,
      actorUsername: admin.username,
      actorRole: admin.role,
      action: "USER_PASSWORD_FORCE_RESET",
      entityType: "user",
      entityId: uid.toString(),
      reason: auditReason,
    });

    revalidatePath(`/admin/users/${uid.toString()}`);
    return { ok: true, message: `Password reset for @${target.username} and all existing sessions invalidated.` };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to reset password." };
  }
}

export async function adminForceLogoutUserAction({ userId, reason }) {
  try {
    const admin = await assertServerActionAdmin(PERMISSIONS.USERS_DEEP_MANAGE);
    const auditReason = cleanReason(reason);
    const uid = toObjectId(userId);
    if (!uid) return { ok: false, error: "Invalid user ID." };

    const db = await getDb();
    const target = await db.collection(COLLECTIONS.USERS).findOne({ _id: uid });
    if (!target) return { ok: false, error: "User not found." };

    await db.collection(COLLECTIONS.USERS).updateOne(
      { _id: uid },
      { $inc: { sessionVersion: 1 }, $set: { updatedAt: new Date() } }
    );

    await logAuditEvent({
      actorId: admin._id,
      actorUsername: admin.username,
      actorRole: admin.role,
      action: "USER_FORCE_LOGOUT",
      entityType: "user",
      entityId: uid.toString(),
      reason: auditReason,
    });

    revalidatePath(`/admin/users/${uid.toString()}`);
    revalidatePath("/admin/users");
    return { ok: true, message: `All active sessions revoked for @${target.username}.` };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to force logout user." };
  }
}

export async function adminToggleWithdrawalFreezeAction({ userId, frozen, reason }) {
  try {
    const admin = await assertServerActionAdmin(PERMISSIONS.USERS_DEEP_MANAGE);
    const auditReason = cleanReason(reason);
    const uid = toObjectId(userId);
    if (!uid) return { ok: false, error: "Invalid user ID." };

    const db = await getDb();
    const target = await db.collection(COLLECTIONS.USERS).findOne({ _id: uid });
    if (!target) return { ok: false, error: "User not found." };

    await db.collection(COLLECTIONS.USERS).updateOne(
      { _id: uid },
      { $set: { withdrawalsFrozen: Boolean(frozen), updatedAt: new Date() } }
    );

    await logAuditEvent({
      actorId: admin._id,
      actorUsername: admin.username,
      actorRole: admin.role,
      action: frozen ? "USER_WITHDRAWALS_FROZEN" : "USER_WITHDRAWALS_UNFROZEN",
      entityType: "user",
      entityId: uid.toString(),
      reason: auditReason,
    });

    revalidatePath("/admin/users");
    revalidatePath(`/admin/users/${uid.toString()}`);
    return {
      ok: true,
      message: `Withdrawals ${frozen ? "frozen" : "unfrozen"} for @${target.username}.`,
    };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to update withdrawal freeze." };
  }
}

export async function adminDeleteUserAction({ userId, confirmUsername, reason }) {
  try {
    const admin = await assertServerActionAdmin(PERMISSIONS.SYSTEM_OPS);
    const auditReason = cleanReason(reason, 5);
    const uid = toObjectId(userId);
    if (!uid) return { ok: false, error: "Invalid user ID." };
    if (uid.toString() === admin._id.toString()) {
      return { ok: false, error: "You cannot delete your own Super Admin account." };
    }

    const db = await getDb();
    const target = await db.collection(COLLECTIONS.USERS).findOne({ _id: uid });
    if (!target) return { ok: false, error: "User not found." };
    if (target.role === "SUPER_ADMIN") {
      return { ok: false, error: "SUPER_ADMIN accounts cannot be deleted." };
    }
    if (String(confirmUsername || "").trim().toLowerCase() !== String(target.username || "").toLowerCase()) {
      return { ok: false, error: `Confirmation failed. Type exact username "${target.username}".` };
    }

    await Promise.all([
      db.collection(COLLECTIONS.USERS).deleteOne({ _id: uid }),
      db.collection(COLLECTIONS.USER_PROFILES).deleteOne({ userId: uid }),
      db.collection(COLLECTIONS.VIRTUAL_WALLETS).deleteOne({ userId: uid }),
      db.collection(COLLECTIONS.NOTIFICATIONS).deleteMany({ userId: uid }),
      db.collection(COLLECTIONS.MATCH_REMINDERS).deleteMany({ userId: uid }),
      db.collection(COLLECTIONS.GROUPS).updateMany({}, { $pull: { memberIds: uid } }),
    ]);

    await logAuditEvent({
      actorId: admin._id,
      actorUsername: admin.username,
      actorRole: admin.role,
      action: "USER_PERMANENTLY_DELETED",
      entityType: "user",
      entityId: uid.toString(),
      reason: auditReason,
      before: { username: target.username, email: target.email, role: target.role },
    });

    revalidatePath("/admin/users");
    return { ok: true, message: `User @${target.username} permanently deleted.` };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to delete user." };
  }
}

export async function adminPrecisionWalletAction({ userId, bucket, amount, reason }) {
  try {
    const admin = await assertServerActionAdmin(PERMISSIONS.WALLET_ADJUST);
    const auditReason = cleanReason(reason, 5);
    const uid = toObjectId(userId);
    if (!uid) return { ok: false, error: "Invalid user ID." };

    const num = Math.round(Number(amount));
    if (!Number.isFinite(num) || num === 0) {
      return { ok: false, error: "Amount must be a non-zero integer." };
    }

    const db = await getDb();
    const target = await db.collection(COLLECTIONS.USERS).findOne({ _id: uid });
    if (!target) return { ok: false, error: "User not found." };

    if (bucket === "dreamCoins") {
      if (num > 0) {
        await creditDreamCoins({ userId: uid, amount: num });
      } else {
        await spendDreamCoins({ userId: uid, amount: Math.abs(num) });
      }
      await logAuditEvent({
        actorId: admin._id,
        actorUsername: admin.username,
        actorRole: admin.role,
        action: "WALLET_DREAMCOINS_ADJUSTED",
        entityType: "virtualWallet",
        entityId: uid.toString(),
        reason: auditReason,
        metadata: { delta: num },
      });
    } else if (bucket === "unlockLocked") {
      await assertServerActionAdmin(PERMISSIONS.WALLET_BULK_BONUS);
      const releaseAmt = Math.abs(num);
      const wallet = await ensureVirtualWallet(uid);
      if (Number(wallet.lockedBalance || 0) < releaseAmt) {
        return { ok: false, error: `Locked balance is only ₹${wallet.lockedBalance || 0}.` };
      }
      await db.collection(COLLECTIONS.VIRTUAL_WALLETS).updateOne(
        { userId: uid, lockedBalance: { $gte: releaseAmt } },
        {
          $inc: {
            lockedBalance: -releaseAmt,
            winningsBalance: releaseAmt,
            availableCoins: releaseAmt,
          },
          $set: { updatedAt: new Date() },
        }
      );
      await logAuditEvent({
        actorId: admin._id,
        actorUsername: admin.username,
        actorRole: admin.role,
        action: "WALLET_LOCKED_RELEASED",
        entityType: "virtualWallet",
        entityId: uid.toString(),
        reason: auditReason,
        metadata: { releaseAmt },
      });
    } else if (["depositBalance", "winningsBalance", "promotionalCoins"].includes(bucket)) {
      const idem = `admin_prec:${admin._id}:${uid.toString()}:${bucket}:${Date.now()}`;
      if (num > 0) {
        await creditVirtualCoins({
          userId: uid,
          amount: num,
          coinBucket: bucket,
          type: "ADMIN_ADJUSTMENT",
          description: `Admin Credit (${bucket}): ${auditReason}`,
          idempotencyKey: idem,
          actor: admin,
        });
      } else {
        await debitVirtualCoins({
          userId: uid,
          amount: Math.abs(num),
          type: "ADMIN_ADJUSTMENT",
          description: `Admin Debit (${bucket}): ${auditReason}`,
          idempotencyKey: idem,
          allowPromoContribution: false,
          forceBucket: bucket,
          actor: admin,
        });
      }
    } else {
      return { ok: false, error: "Invalid wallet bucket." };
    }

    revalidatePath("/admin/wallet");
    revalidatePath("/admin/users");
    revalidatePath(`/admin/users/${uid.toString()}`);
    revalidatePath("/admin/transactions");
    revalidatePath("/wallet");
    return {
      ok: true,
      message: `Applied ${num > 0 ? "+" : ""}${num} to ${bucket} for @${target.username}.`,
    };
  } catch (err) {
    return { ok: false, error: err?.message || "Precision wallet adjustment failed." };
  }
}

export async function adminBulkBonusAction({
  amount,
  bucket = "promotionalCoins",
  target = "ACTIVE_USERS",
  usernamesCsv = "",
  title = "Special Bonus Credited!",
  reason,
}) {
  try {
    const admin = await assertServerActionAdmin(PERMISSIONS.WALLET_BULK_BONUS);
    const auditReason = cleanReason(reason, 5);
    const num = Math.round(Number(amount));
    if (!Number.isFinite(num) || num <= 0 || num > 10000) {
      return { ok: false, error: "Bulk bonus amount must be between 1 and 10,000." };
    }
    if (!["promotionalCoins", "dreamCoins", "depositBalance"].includes(bucket)) {
      return { ok: false, error: "Invalid bonus bucket." };
    }

    const db = await getDb();
    let query = { status: "ACTIVE", role: "USER" };
    if (target === "CUSTOM") {
      const names = String(usernamesCsv || "")
        .split(/[\s,;]+/)
        .map((s) => s.replace(/^@/, "").trim().toLowerCase())
        .filter(Boolean);
      if (names.length === 0) {
        return { ok: false, error: "Provide at least one username for custom targeting." };
      }
      query = { username: { $in: names } };
    }

    const recipients = await db
      .collection(COLLECTIONS.USERS)
      .find(query, { projection: { _id: 1, username: 1 } })
      .limit(500)
      .toArray();

    if (recipients.length === 0) {
      return { ok: false, error: "No matching active users found." };
    }

    const batchTag = Date.now().toString(36);
    const now = new Date();
    let credited = 0;

    for (const u of recipients) {
      try {
        if (bucket === "dreamCoins") {
          await creditDreamCoins({ userId: u._id, amount: num });
        } else {
          await creditVirtualCoins({
            userId: u._id,
            amount: num,
            coinBucket: bucket,
            type: "PROMO_BONUS",
            description: `${title} — ${auditReason}`,
            idempotencyKey: `bulk_${batchTag}:${u._id.toString()}`,
          });
        }
        await db.collection(COLLECTIONS.NOTIFICATIONS).insertOne({
          userId: u._id,
          category: "REWARD",
          title: String(title || "Special Bonus Credited!").slice(0, 80),
          message:
            bucket === "dreamCoins"
              ? `You received +${num} DreamCoins! (${auditReason})`
              : `You received ₹${num.toLocaleString("en-IN")} bonus in your wallet! (${auditReason})`,
          link: "/wallet",
          isRead: false,
          createdAt: now,
        });
        emitUserNotification(u._id.toString(), { title });
        credited++;
      } catch {
        // Continue with remaining recipients cleanly
      }
    }

    await logAuditEvent({
      actorId: admin._id,
      actorUsername: admin.username,
      actorRole: admin.role,
      action: "WALLET_BULK_BONUS_DROP",
      entityType: "virtualWallet",
      entityId: batchTag,
      reason: auditReason,
      metadata: { bucket, amount: num, target, creditedCount: credited },
    });

    revalidatePath("/admin/wallet");
    revalidatePath("/admin/transactions");
    return {
      ok: true,
      message: `Bulk bonus (+${bucket === "dreamCoins" ? `${num} DC` : `₹${num}`}) credited to ${credited} user(s)!`,
    };
  } catch (err) {
    return { ok: false, error: err?.message || "Bulk bonus drop failed." };
  }
}

/* ============================================================================
 * MODULE B: DEEP MATCH, PLAYER & LIVE SCORE / COMMENTARY / POINTS CONTROL
 * ========================================================================== */

export async function adminUpdateMatchDetailsAction({
  matchId,
  title,
  format,
  status,
  startTime,
  deadlineAt,
  venue,
  pitchReport,
  tossInfo,
  isFeatured,
  isPublished,
  isDemoData,
  manualSyncLocked,
  venueStats,
  headToHead,
  reason,
}) {
  try {
    const admin = await assertServerActionAdmin(PERMISSIONS.MATCHES_DEEP_MANAGE);
    const auditReason = cleanReason(reason);
    const mid = toObjectId(matchId);
    if (!mid) return { ok: false, error: "Invalid match ID." };

    const db = await getDb();
    const existing = await db.collection(COLLECTIONS.MATCHES).findOne({ _id: mid });
    if (!existing) return { ok: false, error: "Match not found." };

    const parsedStart = startTime ? new Date(startTime) : existing.startTime;
    const parsedDeadline = deadlineAt ? new Date(deadlineAt) : existing.deadlineAt;
    if (Number.isNaN(parsedStart.getTime())) return { ok: false, error: "Invalid start time." };
    if (parsedDeadline && Number.isNaN(parsedDeadline.getTime())) {
      return { ok: false, error: "Invalid deadline time." };
    }

    const patch = {
      title: String(title || existing.title || "").trim().slice(0, 140),
      format: ["T20", "ODI", "TEST"].includes(format) ? format : existing.format,
      status: ["UPCOMING", "LIVE", "COMPLETED", "CANCELLED"].includes(status) ? status : existing.status,
      startTime: parsedStart,
      deadlineAt: parsedDeadline || new Date(parsedStart.getTime() - 5 * 60 * 1000),
      venue: String(venue || existing.venue || "").trim().slice(0, 140),
      pitchReport: String(pitchReport ?? existing.pitchReport ?? "").trim().slice(0, 400),
      tossInfo: String(tossInfo ?? existing.tossInfo ?? "").trim().slice(0, 240),
      isFeatured: Boolean(isFeatured),
      isPublished: Boolean(isPublished),
      isDemoData: Boolean(isDemoData),
      manualSyncLocked:
        manualSyncLocked !== undefined ? Boolean(manualSyncLocked) : Boolean(existing.manualSyncLocked),
      updatedAt: new Date(),
    };

    if (venueStats && typeof venueStats === "object") {
      patch.venueStats = {
        avg1stInnings: Number(venueStats.avg1stInnings || 170),
        avg2ndInnings: Number(venueStats.avg2ndInnings || 155),
        batFirstWinPct: Number(venueStats.batFirstWinPct || 52),
        paceWicketsPct: Number(venueStats.paceWicketsPct || 62),
        spinWicketsPct: Number(venueStats.spinWicketsPct || 38),
        pitchType: String(venueStats.pitchType || "Balanced Pitch").slice(0, 80),
        weather: String(venueStats.weather || "Clear Conditions").slice(0, 80),
      };
    }

    if (headToHead && typeof headToHead === "object") {
      patch.headToHead = {
        ...(existing.headToHead || {}),
        total: Number(headToHead.total || 10),
        team1Wins: Number(headToHead.team1Wins ?? 5),
        team2Wins: Number(headToHead.team2Wins ?? 5),
      };
    }

    await db.collection(COLLECTIONS.MATCHES).updateOne({ _id: mid }, { $set: patch });

    await logAuditEvent({
      actorId: admin._id,
      actorUsername: admin.username,
      actorRole: admin.role,
      action: "MATCH_DEEP_UPDATED",
      entityType: "match",
      entityId: mid.toString(),
      reason: auditReason,
      before: {
        status: existing.status,
        deadlineAt: existing.deadlineAt,
        isPublished: existing.isPublished,
      },
      after: {
        status: patch.status,
        deadlineAt: patch.deadlineAt,
        isPublished: patch.isPublished,
      },
    });

    emitMatchUpdate(mid.toString(), { status: patch.status });
    revalidatePath("/admin/matches");
    revalidatePath(`/match/${mid.toString()}`);
    revalidatePath("/home");
    revalidatePath("/matches");
    return { ok: true, message: "Match details, deadline & pitch stats updated!" };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to update match details." };
  }
}

export async function adminDeleteMatchAction({ matchId, force = false, reason }) {
  try {
    const admin = await assertServerActionAdmin(PERMISSIONS.SYSTEM_OPS);
    const auditReason = cleanReason(reason, 5);
    const mid = toObjectId(matchId);
    if (!mid) return { ok: false, error: "Invalid match ID." };

    const db = await getDb();
    const match = await db.collection(COLLECTIONS.MATCHES).findOne({ _id: mid });
    if (!match) return { ok: false, error: "Match not found." };

    const activeEntries = await db
      .collection(COLLECTIONS.CONTEST_ENTRIES)
      .find({ matchId: mid, status: { $nin: ["CANCELLED", "REFUNDED"] } })
      .toArray();

    if (activeEntries.length > 0 && !force) {
      return {
        ok: false,
        error: `Match has ${activeEntries.length} active contest entries. Check "Force Delete & Auto-Refund" to refund all users and delete.`,
      };
    }

    let refunded = 0;
    for (const entry of activeEntries) {
      if (Number(entry.entryCoinsPaid || 0) > 0) {
        await creditVirtualCoins({
          userId: entry.userId,
          amount: entry.entryCoinsPaid,
          coinBucket: "depositBalance",
          type: "CONTEST_REFUND",
          description: `Refund: Match ${match.team1Short} vs ${match.team2Short} cancelled/removed`,
          idempotencyKey: `match_del_refund:${entry._id.toString()}`,
          referenceType: "match",
          referenceId: mid.toString(),
          actor: admin,
        });
        refunded++;
      }
    }

    await Promise.all([
      db.collection(COLLECTIONS.MATCHES).deleteOne({ _id: mid }),
      db.collection(COLLECTIONS.CONTESTS).deleteMany({ matchId: mid }),
      db.collection(COLLECTIONS.CONTEST_ENTRIES).deleteMany({ matchId: mid }),
      db.collection(COLLECTIONS.FANTASY_TEAMS).deleteMany({ matchId: mid }),
      db.collection(COLLECTIONS.PLAYING_XIS).deleteMany({ matchId: mid }),
      db.collection(COLLECTIONS.MATCH_EVENTS).deleteMany({ matchId: mid }),
      db.collection(COLLECTIONS.PLAYER_POINTS).deleteMany({ matchId: mid }),
      db.collection(COLLECTIONS.SECOND_INNINGS_PLAYER_POINTS).deleteMany({ matchId: mid }),
      db.collection(COLLECTIONS.LEADERBOARDS).deleteMany({ matchId: mid }),
    ]);

    await logAuditEvent({
      actorId: admin._id,
      actorUsername: admin.username,
      actorRole: admin.role,
      action: "MATCH_DELETED",
      entityType: "match",
      entityId: mid.toString(),
      reason: auditReason,
      metadata: { title: match.title, refundedEntries: refunded },
    });

    revalidatePath("/admin/matches");
    revalidatePath("/admin/contests");
    revalidatePath("/home");
    revalidatePath("/matches");
    return {
      ok: true,
      message: `Deleted match ${match.team1Short} vs ${match.team2Short}${refunded ? ` (refunded ${refunded} entries)` : ""}.`,
    };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to delete match." };
  }
}

export async function adminDeletePlayerAction({ playerId, reason }) {
  try {
    const admin = await assertServerActionAdmin(PERMISSIONS.PLAYERS_MANAGE);
    const auditReason = cleanReason(reason);
    const pid = toObjectId(playerId);
    if (!pid) return { ok: false, error: "Invalid player ID." };

    const db = await getDb();
    const player = await db.collection(COLLECTIONS.PLAYERS).findOne({ _id: pid });
    if (!player) return { ok: false, error: "Player not found." };

    const teamCount = await db
      .collection(COLLECTIONS.FANTASY_TEAMS)
      .countDocuments({ playerIds: pid });
    if (teamCount > 0) {
      return {
        ok: false,
        error: `${player.name} is currently selected in ${teamCount} Fantasy Team(s). Mark as Unavailable instead of deleting.`,
      };
    }

    await db.collection(COLLECTIONS.PLAYERS).deleteOne({ _id: pid });
    await logAuditEvent({
      actorId: admin._id,
      actorUsername: admin.username,
      actorRole: admin.role,
      action: "PLAYER_DELETED",
      entityType: "player",
      entityId: pid.toString(),
      reason: auditReason,
      before: { name: player.name, teamShortName: player.teamShortName },
    });

    revalidatePath("/admin/players");
    return { ok: true, message: `Deleted player ${player.name}.` };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to delete player." };
  }
}

export async function adminBulkAdjustPlayerCreditsAction({ teamId, delta, reason }) {
  try {
    const admin = await assertServerActionAdmin(PERMISSIONS.PLAYERS_MANAGE);
    const auditReason = cleanReason(reason);
    const numDelta = Number(delta);
    if (!Number.isFinite(numDelta) || numDelta === 0 || Math.abs(numDelta) > 3) {
      return { ok: false, error: "Credit delta must be between -3 and +3 (non-zero)." };
    }

    const db = await getDb();
    const filter = teamId && teamId !== "ALL" ? { realTeamId: toObjectId(teamId) } : {};
    const players = await db.collection(COLLECTIONS.PLAYERS).find(filter).toArray();
    let updated = 0;

    for (const p of players) {
      const next = Math.min(15, Math.max(5, Math.round((Number(p.credits || 8) + numDelta) * 2) / 2));
      if (next !== p.credits) {
        await db.collection(COLLECTIONS.PLAYERS).updateOne(
          { _id: p._id },
          { $set: { credits: next, updatedAt: new Date() } }
        );
        updated++;
      }
    }

    await logAuditEvent({
      actorId: admin._id,
      actorUsername: admin.username,
      actorRole: admin.role,
      action: "PLAYERS_BULK_CREDITS_ADJUSTED",
      entityType: "player",
      entityId: String(teamId || "ALL"),
      reason: auditReason,
      metadata: { delta: numDelta, updatedCount: updated },
    });

    revalidatePath("/admin/players");
    return { ok: true, message: `Adjusted credits by ${numDelta > 0 ? "+" : ""}${numDelta} for ${updated} player(s).` };
  } catch (err) {
    return { ok: false, error: err?.message || "Bulk credit update failed." };
  }
}

export async function adminUpdateLiveCommentaryAction({
  matchId,
  status,
  team1Score,
  team1Overs,
  team2Score,
  team2Overs,
  summary,
  crr,
  rrr,
  partnership,
  fallOfWicketsText,
  lastOverBallsText,
  newBallOver,
  newBallOutcome,
  newBallText,
  reason,
}) {
  try {
    const admin = await assertServerActionAdmin(PERMISSIONS.MATCHES_DEEP_MANAGE);
    const auditReason = cleanReason(reason);
    const mid = toObjectId(matchId);
    if (!mid) return { ok: false, error: "Invalid match ID." };

    const db = await getDb();
    const match = await db.collection(COLLECTIONS.MATCHES).findOne({ _id: mid });
    if (!match) return { ok: false, error: "Match not found." };

    const fow = String(fallOfWicketsText || "")
      .split(/\n|,/)
      .map((s) => s.trim())
      .filter(Boolean);
    const lastBalls = String(lastOverBallsText || "")
      .split(/[\s,]+/)
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean)
      .slice(0, 8);

    const nextLiveScore = {
      ...(match.liveScore || {}),
      team1Score: String(team1Score ?? match.liveScore?.team1Score ?? ""),
      team1Overs: String(team1Overs ?? match.liveScore?.team1Overs ?? ""),
      team2Score: String(team2Score ?? match.liveScore?.team2Score ?? ""),
      team2Overs: String(team2Overs ?? match.liveScore?.team2Overs ?? ""),
      summary: String(summary ?? match.liveScore?.summary ?? ""),
      crr: String(crr ?? match.liveScore?.crr ?? ""),
      rrr: String(rrr ?? match.liveScore?.rrr ?? ""),
      partnership: String(partnership ?? match.liveScore?.partnership ?? ""),
      fallOfWickets: fow,
      lastOverBalls: lastBalls,
    };

    const existingComm = Array.isArray(match.commentary) ? match.commentary : [];
    const nextComm =
      newBallText && String(newBallText).trim()
        ? [
            {
              id: `adm_${Date.now()}`,
              over: String(newBallOver || "LIVE").trim(),
              outcome: String(newBallOutcome || "•").trim().toUpperCase(),
              text: String(newBallText).trim().slice(0, 300),
              createdAt: new Date().toISOString(),
            },
            ...existingComm,
          ].slice(0, 80)
        : existingComm;

    const nextStatus = ["UPCOMING", "LIVE", "COMPLETED", "CANCELLED"].includes(status)
      ? status
      : match.status;

    await db.collection(COLLECTIONS.MATCHES).updateOne(
      { _id: mid },
      {
        $set: {
          status: nextStatus,
          liveScore: nextLiveScore,
          commentary: nextComm,
          updatedAt: new Date(),
        },
      }
    );

    await logAuditEvent({
      actorId: admin._id,
      actorUsername: admin.username,
      actorRole: admin.role,
      action: "MATCH_LIVE_TELEMETRY_UPDATED",
      entityType: "match",
      entityId: mid.toString(),
      reason: auditReason,
      after: { status: nextStatus, summary: nextLiveScore.summary, addedBall: Boolean(newBallText) },
    });

    emitMatchUpdate(mid.toString(), {
      status: nextStatus,
      liveScore: nextLiveScore,
      commentary: nextComm.slice(0, 15),
    });

    revalidatePath("/admin/matches");
    revalidatePath("/admin/leaderboards");
    revalidatePath(`/match/${mid.toString()}`);
    revalidatePath("/home");
    return { ok: true, message: "Live scoreboard, CRR/RRR/FOW & commentary updated!" };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to update live telemetry." };
  }
}

export async function adminToggleMatchSyncLockAction({ matchId, locked, reason }) {
  try {
    const admin = await assertServerActionAdmin(PERMISSIONS.MATCHES_DEEP_MANAGE);
    const auditReason = cleanReason(reason || (locked ? "Enabled manual API sync lock" : "Released manual API sync lock"));
    const mid = toObjectId(matchId);
    if (!mid) return { ok: false, error: "Invalid match ID." };

    const db = await getDb();
    const match = await db.collection(COLLECTIONS.MATCHES).findOne({ _id: mid });
    if (!match) return { ok: false, error: "Match not found." };

    const nextLocked = Boolean(locked);
    await db.collection(COLLECTIONS.MATCHES).updateOne(
      { _id: mid },
      { $set: { manualSyncLocked: nextLocked, updatedAt: new Date() } }
    );

    await logAuditEvent({
      actorId: admin._id,
      actorUsername: admin.username,
      actorRole: admin.role,
      action: nextLocked ? "MATCH_SYNC_LOCK_ENABLED" : "MATCH_SYNC_LOCK_DISABLED",
      entityType: "match",
      entityId: mid.toString(),
      reason: auditReason,
      after: { manualSyncLocked: nextLocked },
    });

    revalidatePath("/admin/matches");
    revalidatePath("/admin/system");
    revalidatePath(`/match/${mid.toString()}`);
    return {
      ok: true,
      message: nextLocked
        ? `API Sync LOCKED for ${match.team1Short} vs ${match.team2Short} (manual control protected).`
        : `API Sync UNLOCKED for ${match.team1Short} vs ${match.team2Short}.`,
    };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to toggle match sync lock." };
  }
}

export async function adminOverridePlayerPointsAction({
  matchId,
  playerId,
  manualPoints,
  silent = true,
  reason,
}) {
  try {
    const admin = await assertServerActionAdmin(PERMISSIONS.MATCHES_DEEP_MANAGE);
    const auditReason = cleanReason(reason, 5);
    const mid = toObjectId(matchId);
    const pid = toObjectId(playerId);
    const pts = Number(manualPoints);
    if (!mid || !pid) return { ok: false, error: "Invalid match or player ID." };
    if (!Number.isFinite(pts) || pts < -100 || pts > 1000) {
      return { ok: false, error: "Manual points must be between -100 and 1000." };
    }

    const db = await getDb();
    const [match, player] = await Promise.all([
      db.collection(COLLECTIONS.MATCHES).findOne({ _id: mid }),
      db.collection(COLLECTIONS.PLAYERS).findOne({ _id: pid }),
    ]);
    if (!match || !player) return { ok: false, error: "Match or player not found." };

    await db.collection(COLLECTIONS.MATCH_EVENTS).insertOne({
      matchId: mid,
      playerId: pid,
      eventType: "MANUAL_POINTS_OVERRIDE",
      payload: { manualPoints: pts, silent: Boolean(silent), reason: auditReason },
      status: "ACTIVE",
      recordedBy: admin.username,
      createdAt: new Date(),
    });

    const recalc = await recalculateMatchScores(mid.toString());

    await logAuditEvent({
      actorId: admin._id,
      actorUsername: admin.username,
      actorRole: admin.role,
      action: "PLAYER_POINTS_MANUAL_OVERRIDE",
      entityType: "playerPoints",
      entityId: `${mid.toString()}:${pid.toString()}`,
      reason: auditReason,
      metadata: { playerName: player.name, manualPoints: pts, silent: Boolean(silent), recalc },
    });

    revalidatePath("/admin/matches");
    revalidatePath("/admin/scoring");
    revalidatePath("/admin/leaderboards");
    revalidatePath(`/match/${mid.toString()}`);
    return {
      ok: true,
      message: `Set ${player.name} to ${pts} pts (${silent ? "Silent" : "Labelled"}) & recalculated ${
        recalc.teamsRecalculated || 0
      } team(s)!`,
    };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to override player points." };
  }
}

export async function adminClearPlayerPointsOverrideAction({ matchId, playerId, reason }) {
  try {
    const admin = await assertServerActionAdmin(PERMISSIONS.MATCHES_DEEP_MANAGE);
    const auditReason = cleanReason(reason || "Cleared manual override to restore automatic scoring");
    const mid = toObjectId(matchId);
    const pid = toObjectId(playerId);
    if (!mid || !pid) return { ok: false, error: "Invalid match or player ID." };

    const db = await getDb();
    const [match, player] = await Promise.all([
      db.collection(COLLECTIONS.MATCHES).findOne({ _id: mid }),
      db.collection(COLLECTIONS.PLAYERS).findOne({ _id: pid }),
    ]);
    if (!match || !player) return { ok: false, error: "Match or player not found." };

    const voidRes = await db.collection(COLLECTIONS.MATCH_EVENTS).updateMany(
      {
        matchId: mid,
        playerId: pid,
        eventType: "MANUAL_POINTS_OVERRIDE",
        status: { $ne: "VOIDED" },
      },
      {
        $set: {
          status: "VOIDED",
          voidedBy: admin.username,
          voidedAt: new Date(),
          voidReason: auditReason,
        },
      }
    );

    const recalc = await recalculateMatchScores(mid.toString());

    await logAuditEvent({
      actorId: admin._id,
      actorUsername: admin.username,
      actorRole: admin.role,
      action: "PLAYER_POINTS_OVERRIDE_CLEARED",
      entityType: "playerPoints",
      entityId: `${mid.toString()}:${pid.toString()}`,
      reason: auditReason,
      metadata: { playerName: player.name, voidedEvents: voidRes.modifiedCount, recalc },
    });

    revalidatePath("/admin/matches");
    revalidatePath("/admin/scoring");
    revalidatePath("/admin/leaderboards");
    revalidatePath(`/match/${mid.toString()}`);
    return {
      ok: true,
      message: `Cleared override for ${player.name} (${voidRes.modifiedCount} event voided) & recalculated ${
        recalc.teamsRecalculated || 0
      } team(s)!`,
    };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to clear player points override." };
  }
}

export async function adminEditUserFantasyTeamAction({
  fantasyTeamId,
  teamName,
  playerIds = [],
  captainId,
  viceCaptainId,
  manualScoreOverride,
  clearScoreOverride = false,
  reason,
}) {
  try {
    const admin = await assertServerActionAdmin(PERMISSIONS.SYSTEM_OPS);
    const auditReason = cleanReason(reason, 5);
    const tid = toObjectId(fantasyTeamId);
    if (!tid) return { ok: false, error: "Invalid Fantasy Team ID." };

    const db = await getDb();
    const team = await db.collection(COLLECTIONS.FANTASY_TEAMS).findOne({ _id: tid });
    if (!team) return { ok: false, error: "Fantasy team not found." };

    const match = await db.collection(COLLECTIONS.MATCHES).findOne({ _id: team.matchId });
    if (!match) return { ok: false, error: "Match not found." };

    const uniqueIds = [...new Set((playerIds || []).map((id) => String(id).trim()).filter(Boolean))];
    if (uniqueIds.length !== 11) {
      return { ok: false, error: `Exactly 11 unique players must be selected (currently ${uniqueIds.length}).` };
    }

    const capStr = String(captainId || "").trim();
    const vcStr = String(viceCaptainId || "").trim();
    if (!uniqueIds.includes(capStr) || !uniqueIds.includes(vcStr) || capStr === vcStr) {
      return { ok: false, error: "Captain and Vice-Captain must be two different players inside the selected 11." };
    }

    const pObjIds = uniqueIds.map(toObjectId).filter(Boolean);
    if (pObjIds.length !== 11) return { ok: false, error: "Invalid player IDs in selection." };

    const squadPlayers = await db
      .collection(COLLECTIONS.PLAYERS)
      .find({ _id: { $in: pObjIds }, realTeamId: { $in: [match.team1Id, match.team2Id] } })
      .toArray();
    if (squadPlayers.length !== 11) {
      return { ok: false, error: "All 11 players must belong to the match's two teams." };
    }

    const creditsUsed =
      Math.round(squadPlayers.reduce((sum, p) => sum + Number(p.credits || 0), 0) * 10) / 10;

    const cleanName = String(teamName || team.teamName || "Team 1").trim().slice(0, 40) || team.teamName;
    const setPatch = {
      teamName: cleanName,
      playerIds: pObjIds,
      captainId: toObjectId(capStr),
      viceCaptainId: toObjectId(vcStr),
      creditsUsed,
      totalCredits: creditsUsed,
      updatedAt: new Date(),
    };
    const unsetPatch = {};

    if (clearScoreOverride) {
      unsetPatch.manualScoreOverride = "";
    } else if (manualScoreOverride !== "" && manualScoreOverride !== null && manualScoreOverride !== undefined) {
      const numScore = Number(manualScoreOverride);
      if (!Number.isFinite(numScore) || numScore < -500 || numScore > 10000) {
        return { ok: false, error: "Manual team score override must be between -500 and 10,000." };
      }
      setPatch.manualScoreOverride = numScore;
    }

    const updateDoc =
      Object.keys(unsetPatch).length > 0 ? { $set: setPatch, $unset: unsetPatch } : { $set: setPatch };
    await db.collection(COLLECTIONS.FANTASY_TEAMS).updateOne({ _id: tid }, updateDoc);

    const recalc = await recalculateMatchScores(team.matchId.toString());

    await logAuditEvent({
      actorId: admin._id,
      actorUsername: admin.username,
      actorRole: admin.role,
      action: "FANTASY_TEAM_ADMIN_EDITED",
      entityType: "fantasyTeam",
      entityId: tid.toString(),
      reason: auditReason,
      before: {
        teamName: team.teamName,
        captainId: team.captainId?.toString(),
        viceCaptainId: team.viceCaptainId?.toString(),
        manualScoreOverride: team.manualScoreOverride ?? null,
      },
      after: {
        teamName: cleanName,
        captainId: capStr,
        viceCaptainId: vcStr,
        manualScoreOverride: clearScoreOverride ? null : setPatch.manualScoreOverride ?? team.manualScoreOverride ?? null,
        recalc,
      },
    });

    revalidatePath("/admin/contests");
    revalidatePath("/admin/users");
    revalidatePath(`/admin/users/${team.userId.toString()}`);
    revalidatePath(`/match/${team.matchId.toString()}`);
    revalidatePath("/my-matches");
    return {
      ok: true,
      message: `Updated ${cleanName} (11 players, C/VC${
        clearScoreOverride
          ? ", cleared score override"
          : setPatch.manualScoreOverride !== undefined
          ? `, score override ${setPatch.manualScoreOverride} pts`
          : ""
      }) & recalculated ${recalc.contestsUpdated || 0} contest(s)!`,
    };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to edit user fantasy team." };
  }
}

export async function adminOverrideContestEntryRankAction({
  entryId,
  manualScoreOverride,
  pinnedRank,
  clearOverrides = false,
  reason,
}) {
  try {
    const admin = await assertServerActionAdmin(PERMISSIONS.SYSTEM_OPS);
    const auditReason = cleanReason(reason, 5);
    const eid = toObjectId(entryId);
    if (!eid) return { ok: false, error: "Invalid entry ID." };

    const db = await getDb();
    const entry = await db.collection(COLLECTIONS.CONTEST_ENTRIES).findOne({ _id: eid });
    if (!entry) return { ok: false, error: "Contest entry not found." };

    const setPatch = { updatedAt: new Date() };
    const unsetPatch = {};

    if (clearOverrides) {
      unsetPatch.manualScoreOverride = "";
      unsetPatch.pinnedRank = "";
    } else {
      if (manualScoreOverride === "" || manualScoreOverride === null || manualScoreOverride === undefined) {
        unsetPatch.manualScoreOverride = "";
      } else {
        const scoreNum = Number(manualScoreOverride);
        if (!Number.isFinite(scoreNum) || scoreNum < -500 || scoreNum > 10000) {
          return { ok: false, error: "Entry score override must be between -500 and 10,000." };
        }
        setPatch.manualScoreOverride = scoreNum;
      }

      if (pinnedRank === "" || pinnedRank === null || pinnedRank === undefined) {
        unsetPatch.pinnedRank = "";
      } else {
        const rankNum = Math.round(Number(pinnedRank));
        if (!Number.isFinite(rankNum) || rankNum < 1 || rankNum > 100000) {
          return { ok: false, error: "Pinned rank must be a positive integer (>= 1)." };
        }
        setPatch.pinnedRank = rankNum;
      }
    }

    const updateDoc =
      Object.keys(unsetPatch).length > 0 ? { $set: setPatch, $unset: unsetPatch } : { $set: setPatch };
    await db.collection(COLLECTIONS.CONTEST_ENTRIES).updateOne({ _id: eid }, updateDoc);

    const recalc = await recalculateMatchScores(entry.matchId.toString());

    await logAuditEvent({
      actorId: admin._id,
      actorUsername: admin.username,
      actorRole: admin.role,
      action: clearOverrides ? "CONTEST_ENTRY_OVERRIDE_CLEARED" : "CONTEST_ENTRY_RANK_OVERRIDE",
      entityType: "contestEntry",
      entityId: eid.toString(),
      reason: auditReason,
      before: {
        rank: entry.rank,
        totalPoints: entry.totalPoints,
        pinnedRank: entry.pinnedRank ?? null,
        manualScoreOverride: entry.manualScoreOverride ?? null,
      },
      after: {
        pinnedRank: clearOverrides ? null : setPatch.pinnedRank ?? null,
        manualScoreOverride: clearOverrides ? null : setPatch.manualScoreOverride ?? null,
        recalc,
      },
    });

    revalidatePath(`/admin/contests/${entry.contestId.toString()}`);
    revalidatePath(`/leaderboard/${entry.contestId.toString()}`);
    revalidatePath(`/match/${entry.matchId.toString()}`);
    revalidatePath("/admin/leaderboards");
    return {
      ok: true,
      message: clearOverrides
        ? "Cleared entry score & rank overrides and restored natural leaderboard!"
        : `Applied entry override${setPatch.pinnedRank ? ` (Pinned Rank #${setPatch.pinnedRank})` : ""}${
            setPatch.manualScoreOverride !== undefined ? ` (${setPatch.manualScoreOverride} pts)` : ""
          } & updated live leaderboard!`,
    };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to override contest entry rank/score." };
  }
}

export async function adminUnfinalizeMatchAction({ matchId, reversePrizes = true, reason }) {
  try {
    const admin = await assertServerActionAdmin(PERMISSIONS.SYSTEM_OPS);
    const auditReason = cleanReason(reason, 6);
    const mid = toObjectId(matchId);
    if (!mid) return { ok: false, error: "Invalid match ID." };

    const db = await getDb();
    const match = await db.collection(COLLECTIONS.MATCHES).findOne({ _id: mid });
    if (!match) return { ok: false, error: "Match not found." };
    if (!match.isFinalized) return { ok: false, error: "Match is not finalized." };

    let reversedCount = 0;
    let reversedTotal = 0;

    if (reversePrizes) {
      const wonEntries = await db
        .collection(COLLECTIONS.CONTEST_ENTRIES)
        .find({ matchId: mid, prizeWonCoins: { $gt: 0 } })
        .toArray();

      for (const e of wonEntries) {
        try {
          await debitVirtualCoins({
            userId: e.userId,
            amount: e.prizeWonCoins,
            type: "ADMIN_ADJUSTMENT",
            description: `Match Unfinalized Reversal (${match.team1Short} vs ${match.team2Short}): ${auditReason}`,
            idempotencyKey: `unfinalize_rev:${e._id.toString()}:${Date.now()}`,
            allowPromoContribution: false,
            forceBucket: "winningsBalance",
            actor: admin,
          });
          reversedCount++;
          reversedTotal += Number(e.prizeWonCoins || 0);
        } catch {
          // If user already withdrew winnings, log reversal shortfall in audit
        }
      }

      await db.collection(COLLECTIONS.CONTEST_ENTRIES).updateMany(
        { matchId: mid, status: { $in: ["SETTLED", "WON", "LOST"] } },
        { $set: { status: "ACTIVE", prizeWonCoins: 0, updatedAt: new Date() } }
      );
    }

    await db.collection(COLLECTIONS.CONTESTS).updateMany(
      { matchId: mid, status: "COMPLETED" },
      { $set: { status: "LOCKED", updatedAt: new Date() } }
    );

    await db.collection(COLLECTIONS.MATCHES).updateOne(
      { _id: mid },
      {
        $set: {
          isFinalized: false,
          status: "LIVE",
          updatedAt: new Date(),
        },
        $unset: { finalizedAt: "", finalizedBy: "" },
      }
    );

    await logAuditEvent({
      actorId: admin._id,
      actorUsername: admin.username,
      actorRole: admin.role,
      action: "MATCH_UNFINALIZED_REOPENED",
      entityType: "match",
      entityId: mid.toString(),
      reason: auditReason,
      metadata: { reversePrizes, reversedCount, reversedTotal },
    });

    revalidatePath("/admin/results");
    revalidatePath("/admin/matches");
    revalidatePath(`/match/${mid.toString()}`);
    return {
      ok: true,
      message: `Match re-opened for scoring corrections${reversePrizes ? ` (reversed ₹${reversedTotal} across ${reversedCount} winners)` : ""}.`,
    };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to unfinalize match." };
  }
}

/* ============================================================================
 * MODULE C: DEEP CONTEST, PRIZE BREAKUP, CLONE & SINGLE-ENTRY REFUND CONTROL
 * ========================================================================== */

export async function adminEditContestAction({
  contestId,
  name,
  description,
  category,
  inningsMode,
  entryCoins,
  prizePoolCoins,
  maxParticipants,
  winnerCount,
  maxEntriesPerUser,
  guaranteed,
  isFlexible,
  autoClone,
  prizeDistribution,
  reason,
}) {
  try {
    const admin = await assertServerActionAdmin(PERMISSIONS.CONTESTS_DEEP_MANAGE);
    const auditReason = cleanReason(reason);
    const cid = toObjectId(contestId);
    if (!cid) return { ok: false, error: "Invalid contest ID." };

    const db = await getDb();
    const contest = await db.collection(COLLECTIONS.CONTESTS).findOne({ _id: cid });
    if (!contest) return { ok: false, error: "Contest not found." };

    const cleanEntry = Math.max(0, Math.round(Number(entryCoins ?? contest.entryCoins)));
    const cleanPool = Math.max(0, Math.round(Number(prizePoolCoins ?? contest.prizePoolCoins)));
    const cleanMax = Math.max(contest.joinedCount || 2, Math.round(Number(maxParticipants ?? contest.maxParticipants)));
    const cleanWinners = Math.min(cleanMax, Math.max(1, Math.round(Number(winnerCount ?? contest.winnerCount))));

    let cleanBreakup = contest.prizeDistribution;
    if (Array.isArray(prizeDistribution) && prizeDistribution.length > 0) {
      cleanBreakup = prizeDistribution.map((row) => ({
        rankFrom: Math.max(1, Math.round(Number(row.rankFrom || 1))),
        rankTo: Math.max(1, Math.round(Number(row.rankTo || row.rankFrom || 1))),
        prizeCoins: Math.max(0, Math.round(Number(row.prizeCoins || 0))),
        label: String(row.label || `Rank #${row.rankFrom}`).slice(0, 40),
      }));
    } else {
      cleanBreakup = buildPrizeDistribution(cleanPool, cleanWinners);
    }

    const patch = {
      name: String(name || contest.name).trim().slice(0, 80),
      description: String(description ?? contest.description ?? "").trim().slice(0, 200),
      category: category || contest.category,
      inningsMode: inningsMode === "SECOND_INNINGS" ? "SECOND_INNINGS" : "FULL_MATCH",
      entryCoins: cleanEntry,
      prizePoolCoins: cleanPool,
      maxParticipants: cleanMax,
      winnerCount: cleanWinners,
      maxEntriesPerUser: Math.max(1, Math.min(20, Math.round(Number(maxEntriesPerUser || 1)))),
      guaranteed: Boolean(guaranteed),
      isFlexible: Boolean(isFlexible),
      autoClone: Boolean(autoClone),
      prizeDistribution: cleanBreakup,
      updatedAt: new Date(),
    };

    await db.collection(COLLECTIONS.CONTESTS).updateOne({ _id: cid }, { $set: patch });

    await logAuditEvent({
      actorId: admin._id,
      actorUsername: admin.username,
      actorRole: admin.role,
      action: "CONTEST_DEEP_EDITED",
      entityType: "contest",
      entityId: cid.toString(),
      reason: auditReason,
      before: { entryCoins: contest.entryCoins, prizePoolCoins: contest.prizePoolCoins, maxParticipants: contest.maxParticipants },
      after: { entryCoins: patch.entryCoins, prizePoolCoins: patch.prizePoolCoins, maxParticipants: patch.maxParticipants },
    });

    revalidatePath("/admin/contests");
    revalidatePath(`/admin/contests/${cid.toString()}`);
    revalidatePath(`/contest/${cid.toString()}`);
    revalidatePath(`/match/${contest.matchId.toString()}`);
    return { ok: true, message: "Contest & custom prize breakup updated!" };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to update contest." };
  }
}

export async function adminDeleteContestAction({ contestId, refundEntries = false, reason }) {
  try {
    const admin = await assertServerActionAdmin(PERMISSIONS.CONTESTS_DEEP_MANAGE);
    const auditReason = cleanReason(reason);
    const cid = toObjectId(contestId);
    if (!cid) return { ok: false, error: "Invalid contest ID." };

    const db = await getDb();
    const contest = await db.collection(COLLECTIONS.CONTESTS).findOne({ _id: cid });
    if (!contest) return { ok: false, error: "Contest not found." };

    const activeEntries = await db
      .collection(COLLECTIONS.CONTEST_ENTRIES)
      .find({ contestId: cid, status: { $nin: ["CANCELLED", "REFUNDED"] } })
      .toArray();

    if (activeEntries.length > 0 && !refundEntries) {
      return {
        ok: false,
        error: `Contest has ${activeEntries.length} entries. Enable "Auto-Refund Entries" to delete safely.`,
      };
    }

    let refunded = 0;
    for (const e of activeEntries) {
      if (Number(e.entryCoinsPaid || 0) > 0) {
        await creditVirtualCoins({
          userId: e.userId,
          amount: e.entryCoinsPaid,
          coinBucket: "depositBalance",
          type: "CONTEST_REFUND",
          description: `Refund: Contest "${contest.name}" cancelled by Admin`,
          idempotencyKey: `contest_del_refund:${e._id.toString()}`,
          referenceType: "contest",
          referenceId: cid.toString(),
          actor: admin,
        });
        refunded++;
      }
    }

    await Promise.all([
      db.collection(COLLECTIONS.CONTESTS).deleteOne({ _id: cid }),
      db.collection(COLLECTIONS.CONTEST_ENTRIES).deleteMany({ contestId: cid }),
      db.collection(COLLECTIONS.LEADERBOARDS).deleteMany({ contestId: cid }),
    ]);

    await logAuditEvent({
      actorId: admin._id,
      actorUsername: admin.username,
      actorRole: admin.role,
      action: "CONTEST_DELETED",
      entityType: "contest",
      entityId: cid.toString(),
      reason: auditReason,
      metadata: { name: contest.name, refundedEntries: refunded },
    });

    revalidatePath("/admin/contests");
    revalidatePath(`/match/${contest.matchId.toString()}`);
    return {
      ok: true,
      message: `Contest "${contest.name}" deleted${refunded ? ` (${refunded} entries refunded)` : ""}.`,
    };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to delete contest." };
  }
}

export async function adminCloneContestToMatchesAction({ contestId, targetMatchIds = [], reason }) {
  try {
    const admin = await assertServerActionAdmin(PERMISSIONS.CONTESTS_DEEP_MANAGE);
    const auditReason = cleanReason(reason);
    const cid = toObjectId(contestId);
    if (!cid) return { ok: false, error: "Invalid contest ID." };
    if (!Array.isArray(targetMatchIds) || targetMatchIds.length === 0) {
      return { ok: false, error: "Select at least one target match." };
    }

    const db = await getDb();
    const src = await db.collection(COLLECTIONS.CONTESTS).findOne({ _id: cid });
    if (!src) return { ok: false, error: "Source contest not found." };

    const now = new Date();
    const docs = targetMatchIds
      .map(toObjectId)
      .filter(Boolean)
      .map((mid) => ({
        matchId: mid,
        name: src.name,
        description: src.description,
        category: src.category,
        inningsMode: src.inningsMode || "FULL_MATCH",
        entryCoins: src.entryCoins,
        prizePoolCoins: src.prizePoolCoins,
        maxParticipants: src.maxParticipants,
        winnerCount: src.winnerCount,
        maxEntriesPerUser: src.maxEntriesPerUser,
        guaranteed: Boolean(src.guaranteed),
        isFlexible: Boolean(src.isFlexible),
        autoClone: Boolean(src.autoClone),
        prizeDistribution: src.prizeDistribution || [],
        joinedCount: 0,
        status: "OPEN",
        isPrivate: false,
        createdAt: now,
        updatedAt: now,
      }));

    if (docs.length === 0) return { ok: false, error: "No valid match IDs provided." };
    await db.collection(COLLECTIONS.CONTESTS).insertMany(docs);

    await logAuditEvent({
      actorId: admin._id,
      actorUsername: admin.username,
      actorRole: admin.role,
      action: "CONTEST_CLONED_MULTI_MATCH",
      entityType: "contest",
      entityId: cid.toString(),
      reason: auditReason,
      metadata: { clonedCount: docs.length },
    });

    revalidatePath("/admin/contests");
    return { ok: true, message: `Cloned "${src.name}" to ${docs.length} match(es)!` };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to clone contest." };
  }
}

export async function adminRefundSingleEntryAction({ entryId, reason }) {
  try {
    const admin = await assertServerActionAdmin(PERMISSIONS.CONTESTS_DEEP_MANAGE);
    const auditReason = cleanReason(reason);
    const eid = toObjectId(entryId);
    if (!eid) return { ok: false, error: "Invalid entry ID." };

    const db = await getDb();
    const entry = await db.collection(COLLECTIONS.CONTEST_ENTRIES).findOne({ _id: eid });
    if (!entry) return { ok: false, error: "Contest entry not found." };
    if (entry.status === "CANCELLED" || entry.status === "REFUNDED") {
      return { ok: false, error: "Entry is already cancelled/refunded." };
    }

    const paid = Number(entry.entryCoinsPaid || 0);
    if (paid > 0) {
      await creditVirtualCoins({
        userId: entry.userId,
        amount: paid,
        coinBucket: "depositBalance",
        type: "CONTEST_REFUND",
        description: `Admin Entry Refund: ${auditReason}`,
        idempotencyKey: `single_entry_refund:${eid.toString()}`,
        referenceType: "contestEntry",
        referenceId: eid.toString(),
        actor: admin,
      });
    }

    await Promise.all([
      db.collection(COLLECTIONS.CONTEST_ENTRIES).updateOne(
        { _id: eid },
        { $set: { status: "REFUNDED", refundedAt: new Date(), updatedAt: new Date() } }
      ),
      db.collection(COLLECTIONS.CONTESTS).updateOne(
        { _id: entry.contestId, joinedCount: { $gt: 0 } },
        { $inc: { joinedCount: -1 }, $set: { updatedAt: new Date() } }
      ),
      db.collection(COLLECTIONS.LEADERBOARDS).deleteOne({ entryId: eid }),
      db.collection(COLLECTIONS.NOTIFICATIONS).insertOne({
        userId: entry.userId,
        category: "WALLET",
        title: `Contest Entry Refunded (₹${paid})`,
        message: `Your contest entry was refunded by Admin (${auditReason}).`,
        link: "/wallet",
        isRead: false,
        createdAt: new Date(),
      }),
    ]);

    await logAuditEvent({
      actorId: admin._id,
      actorUsername: admin.username,
      actorRole: admin.role,
      action: "CONTEST_SINGLE_ENTRY_REFUNDED",
      entityType: "contestEntry",
      entityId: eid.toString(),
      reason: auditReason,
      metadata: { paid, contestId: entry.contestId.toString(), userId: entry.userId.toString() },
    });

    revalidatePath(`/admin/contests/${entry.contestId.toString()}`);
    revalidatePath(`/admin/users/${entry.userId.toString()}`);
    return { ok: true, message: `Entry cancelled & ₹${paid} refunded to user.` };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to refund entry." };
  }
}

/* ============================================================================
 * MODULE D: CMS, FEATURE FLAGS, SOCIAL MODERATION & SYSTEM OPS
 * ========================================================================== */

export async function adminSaveCmsAndFlagsAction({
  maintenanceMode,
  maintenanceMessage,
  announcementBar,
  featureFlags,
  promoBanners,
  reason,
}) {
  try {
    const admin = await assertServerActionAdmin(PERMISSIONS.CMS_MANAGE);
    const auditReason = cleanReason(reason);

    const cleanBanners = Array.isArray(promoBanners)
      ? promoBanners
          .filter((b) => b && String(b.title || "").trim())
          .slice(0, 8)
          .map((b) => ({
            badge: String(b.badge || "SPECIAL OFFER").trim().slice(0, 60),
            badgeHi: String(b.badgeHi || "").trim().slice(0, 80),
            title: String(b.title || "").trim().slice(0, 120),
            titleHi: String(b.titleHi || "").trim().slice(0, 140),
            subtitle: String(b.subtitle || "").trim().slice(0, 220),
            subtitleHi: String(b.subtitleHi || "").trim().slice(0, 240),
            cta: String(b.cta || "Explore").trim().slice(0, 40),
            ctaHi: String(b.ctaHi || "").trim().slice(0, 50),
            href: String(b.href || "/home").trim().slice(0, 120),
            grad: String(b.grad || "from-[#071B2D] via-[#0B3542] to-[#007B4B]").trim().slice(0, 100),
          }))
      : [];

    const cleanFlags = {
      enableMultiSport: featureFlags?.enableMultiSport !== false,
      enable2ndInnings: featureFlags?.enable2ndInnings !== false,
      enableGuruTeams: featureFlags?.enableGuruTeams !== false,
      enableSocialFeed: featureFlags?.enableSocialFeed !== false,
      enableGroups: featureFlags?.enableGroups !== false,
      enableRewardsShop: featureFlags?.enableRewardsShop !== false,
      enableDailyQuests: featureFlags?.enableDailyQuests !== false,
      enablePrivateContests: featureFlags?.enablePrivateContests !== false,
    };

    const db = await getDb();
    await db.collection(COLLECTIONS.APP_SETTINGS).updateOne(
      { key: "global" },
      {
        $set: {
          maintenanceMode: Boolean(maintenanceMode),
          maintenanceMessage: String(maintenanceMessage || "").trim().slice(0, 300),
          announcementBar: String(announcementBar || "").trim().slice(0, 220),
          featureFlags: cleanFlags,
          allowPrivateContests: cleanFlags.enablePrivateContests,
          promoBanners: cleanBanners,
          updatedAt: new Date(),
        },
      },
      { upsert: true }
    );

    await logAuditEvent({
      actorId: admin._id,
      actorUsername: admin.username,
      actorRole: admin.role,
      action: "CMS_AND_FEATURE_FLAGS_UPDATED",
      entityType: "appSettings",
      entityId: "global",
      reason: auditReason,
      after: {
        maintenanceMode: Boolean(maintenanceMode),
        announcementActive: Boolean(announcementBar),
        bannersCount: cleanBanners.length,
        featureFlags: cleanFlags,
      },
    });

    revalidatePath("/admin/cms");
    revalidatePath("/home");
    revalidatePath("/");
    return { ok: true, message: "CMS banners, announcement bar, maintenance mode & feature flags saved!" };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to save CMS settings." };
  }
}

export async function adminModerateSocialPostAction({ postId, action, reason }) {
  try {
    const admin = await assertServerActionAdmin(PERMISSIONS.MODERATION_MANAGE);
    const auditReason = cleanReason(reason);
    const pid = toObjectId(postId);
    if (!pid) return { ok: false, error: "Invalid post ID." };

    const db = await getDb();
    if (action === "DELETE") {
      await db.collection(COLLECTIONS.SOCIAL_POSTS).deleteOne({ _id: pid });
    } else if (action === "PIN" || action === "UNPIN") {
      await db.collection(COLLECTIONS.SOCIAL_POSTS).updateOne(
        { _id: pid },
        { $set: { isPinned: action === "PIN", updatedAt: new Date() } }
      );
    } else {
      return { ok: false, error: "Invalid moderation action." };
    }

    await logAuditEvent({
      actorId: admin._id,
      actorUsername: admin.username,
      actorRole: admin.role,
      action: `SOCIAL_POST_${action}`,
      entityType: "socialPost",
      entityId: pid.toString(),
      reason: auditReason,
    });

    revalidatePath("/admin/moderation");
    revalidatePath("/feed");
    return { ok: true, message: `Social post ${action.toLowerCase()} completed.` };
  } catch (err) {
    return { ok: false, error: err?.message || "Moderation action failed." };
  }
}

export async function adminModerateGroupAction({ groupId, action, reason }) {
  try {
    const admin = await assertServerActionAdmin(PERMISSIONS.MODERATION_MANAGE);
    const auditReason = cleanReason(reason);
    const gid = toObjectId(groupId);
    if (!gid) return { ok: false, error: "Invalid group ID." };

    const db = await getDb();
    if (action === "CLEAR_MESSAGES") {
      await db.collection(COLLECTIONS.GROUP_MESSAGES).deleteMany({ groupId: gid });
    } else if (action === "DELETE_GROUP") {
      await Promise.all([
        db.collection(COLLECTIONS.GROUPS).deleteOne({ _id: gid }),
        db.collection(COLLECTIONS.GROUP_MESSAGES).deleteMany({ groupId: gid }),
      ]);
    } else {
      return { ok: false, error: "Invalid group action." };
    }

    await logAuditEvent({
      actorId: admin._id,
      actorUsername: admin.username,
      actorRole: admin.role,
      action: `GROUP_${action}`,
      entityType: "group",
      entityId: gid.toString(),
      reason: auditReason,
    });

    revalidatePath("/admin/moderation");
    revalidatePath("/groups");
    return { ok: true, message: `Group ${action === "DELETE_GROUP" ? "deleted" : "messages cleared"}.` };
  } catch (err) {
    return { ok: false, error: err?.message || "Group moderation failed." };
  }
}

export async function adminDeleteGroupMessageAction({ messageId, reason }) {
  try {
    const admin = await assertServerActionAdmin(PERMISSIONS.MODERATION_MANAGE);
    const auditReason = cleanReason(reason);
    const mid = toObjectId(messageId);
    if (!mid) return { ok: false, error: "Invalid message ID." };

    const db = await getDb();
    await db.collection(COLLECTIONS.GROUP_MESSAGES).deleteOne({ _id: mid });

    await logAuditEvent({
      actorId: admin._id,
      actorUsername: admin.username,
      actorRole: admin.role,
      action: "GROUP_MESSAGE_DELETED",
      entityType: "groupMessage",
      entityId: mid.toString(),
      reason: auditReason,
    });

    revalidatePath("/admin/moderation");
    return { ok: true, message: "Group message deleted." };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to delete message." };
  }
}

export async function adminModerateGuruTeamAction({ teamId, unpublish = true, reason }) {
  try {
    const admin = await assertServerActionAdmin(PERMISSIONS.MODERATION_MANAGE);
    const auditReason = cleanReason(reason);
    const tid = toObjectId(teamId);
    if (!tid) return { ok: false, error: "Invalid team ID." };

    const db = await getDb();
    await db.collection(COLLECTIONS.FANTASY_TEAMS).updateOne(
      { _id: tid },
      { $set: { isGuru: !unpublish, updatedAt: new Date() } }
    );

    await logAuditEvent({
      actorId: admin._id,
      actorUsername: admin.username,
      actorRole: admin.role,
      action: unpublish ? "GURU_TEAM_UNPUBLISHED" : "GURU_TEAM_PUBLISHED",
      entityType: "fantasyTeam",
      entityId: tid.toString(),
      reason: auditReason,
    });

    revalidatePath("/admin/moderation");
    return { ok: true, message: unpublish ? "Guru team unpublished." : "Guru team restored." };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to update Guru team." };
  }
}

export async function adminForceLogoutAllUsersAction({ reason }) {
  try {
    const admin = await assertServerActionAdmin(PERMISSIONS.SYSTEM_OPS);
    const auditReason = cleanReason(reason, 6);
    const db = await getDb();
    const res = await db.collection(COLLECTIONS.USERS).updateMany(
      { role: "USER" },
      { $inc: { sessionVersion: 1 }, $set: { updatedAt: new Date() } }
    );

    await logAuditEvent({
      actorId: admin._id,
      actorUsername: admin.username,
      actorRole: admin.role,
      action: "SYSTEM_FORCE_LOGOUT_ALL_USERS",
      entityType: "system",
      entityId: "sessions",
      reason: auditReason,
      metadata: { affectedUsers: res.modifiedCount },
    });

    revalidatePath("/admin/system");
    return { ok: true, message: `Emergency logout triggered! Invalidated sessions for ${res.modifiedCount} player(s).` };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to revoke sessions." };
  }
}

export async function adminPurgeOldCompletedMatchesAction({ olderThanDays = 14, reason }) {
  try {
    const admin = await assertServerActionAdmin(PERMISSIONS.SYSTEM_OPS);
    const auditReason = cleanReason(reason, 5);
    const days = Math.max(1, Math.min(365, Math.round(Number(olderThanDays || 14))));
    const cutoff = new Date(Date.now() - days * 86400_000);

    const db = await getDb();
    const candidates = await db
      .collection(COLLECTIONS.MATCHES)
      .find({ status: "COMPLETED", startTime: { $lt: cutoff } })
      .project({ _id: 1 })
      .toArray();

    const deletableIds = [];
    for (const m of candidates) {
      const hasEntries = await db
        .collection(COLLECTIONS.CONTEST_ENTRIES)
        .countDocuments({ matchId: m._id });
      if (hasEntries === 0) deletableIds.push(m._id);
    }

    if (deletableIds.length > 0) {
      await Promise.all([
        db.collection(COLLECTIONS.MATCHES).deleteMany({ _id: { $in: deletableIds } }),
        db.collection(COLLECTIONS.CONTESTS).deleteMany({ matchId: { $in: deletableIds } }),
        db.collection(COLLECTIONS.PLAYING_XIS).deleteMany({ matchId: { $in: deletableIds } }),
      ]);
    }

    await logAuditEvent({
      actorId: admin._id,
      actorUsername: admin.username,
      actorRole: admin.role,
      action: "SYSTEM_PURGED_STALE_MATCHES",
      entityType: "system",
      entityId: "matches",
      reason: auditReason,
      metadata: { olderThanDays: days, purgedCount: deletableIds.length },
    });

    revalidatePath("/admin/system");
    revalidatePath("/admin/matches");
    return {
      ok: true,
      message: `Purged ${deletableIds.length} empty completed match(es) older than ${days} days.`,
    };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to purge stale matches." };
  }
}
