"use server";

import { revalidatePath } from "next/cache";
import { getDb, toObjectId, serializeDoc } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import { assertServerActionUser, assertServerActionAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/permissions";
import { creditVirtualCoins, spendDreamCoins } from "@/lib/wallet/ledger";
import { generateCode, getAppSettings, isMatchDeadlinePassed } from "@/lib/utils/helpers";
import { checkRateLimit } from "@/lib/utils/rate-limit";
import { emitGroupMessage } from "@/lib/realtime/emitter";
import { logAuditEvent } from "@/lib/utils/audit";
import { REWARD_STORE_CATALOG } from "@/lib/rewards-catalog";

/**
 * Toggle publishing one of the user's fantasy teams as a public Dream11 Guru Team.
 */
export async function publishGuruTeamAction({ teamId, guruNote = "", publish = true }) {
  try {
    const user = await assertServerActionUser();
    const db = await getDb();
    const uid = toObjectId(user._id);
    const tid = toObjectId(teamId);
    if (!tid) return { ok: false, error: "Invalid team ID." };

    const team = await db.collection(COLLECTIONS.FANTASY_TEAMS).findOne({ _id: tid, userId: uid });
    if (!team) return { ok: false, error: "Fantasy team not found." };

    const now = new Date();
    await db.collection(COLLECTIONS.FANTASY_TEAMS).updateOne(
      { _id: tid },
      {
        $set: {
          isGuru: Boolean(publish),
          guruNote: String(guruNote || "").trim().slice(0, 180) || "Balanced XI built for pitch & form.",
          guruPublishedAt: publish ? now : null,
          updatedAt: now,
        },
      }
    );

    revalidatePath(`/match/${team.matchId.toString()}`);
    revalidatePath("/my-teams");
    return {
      ok: true,
      message: publish
        ? `"${team.teamName}" is now live in the Gurus tab for other players to pick!`
        : `"${team.teamName}" removed from the Gurus tab.`,
    };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to update Guru team status." };
  }
}

/**
 * 1-Tap Dream11 "Pick This Team": copies a Guru / Expert Team into the current user's teams.
 */
export async function pickGuruTeamAction({ guruTeamId }) {
  try {
    const user = await assertServerActionUser();
    const db = await getDb();
    const uid = toObjectId(user._id);
    const gtid = toObjectId(guruTeamId);
    if (!gtid) return { ok: false, error: "Invalid Guru team ID." };

    const guruTeam = await db.collection(COLLECTIONS.FANTASY_TEAMS).findOne({
      _id: gtid,
      isGuru: true,
    });
    if (!guruTeam) return { ok: false, error: "Guru team not found." };

    const match = await db.collection(COLLECTIONS.MATCHES).findOne({ _id: guruTeam.matchId });
    const settings = await getAppSettings();
    if (!match || isMatchDeadlinePassed(match, settings.deadlineMinutesBeforeStart)) {
      return { ok: false, error: "Match deadline has passed. You can no longer pick teams." };
    }

    const existingCount = await db.collection(COLLECTIONS.FANTASY_TEAMS).countDocuments({
      userId: uid,
      matchId: guruTeam.matchId,
    });
    const maxTeams = Number(settings.teamRules?.maxTeamsPerUserPerMatch || 11);
    if (existingCount >= maxTeams) {
      return { ok: false, error: `You already have ${maxTeams} teams for this match.` };
    }

    const now = new Date();
    const newTeam = {
      userId: uid,
      matchId: guruTeam.matchId,
      teamName: `Team ${existingCount + 1} (Guru Pick)`,
      playerIds: guruTeam.playerIds || [],
      backupIds: guruTeam.backupIds || [],
      captainId: guruTeam.captainId,
      viceCaptainId: guruTeam.viceCaptainId,
      totalCredits: guruTeam.totalCredits || 0,
      categoryCounts: guruTeam.categoryCounts || {},
      realTeamCounts: guruTeam.realTeamCounts || {},
      totalPoints: 0,
      playerScores: [],
      copiedFromGuruTeamId: gtid,
      createdAt: now,
      updatedAt: now,
    };

    const ins = await db.collection(COLLECTIONS.FANTASY_TEAMS).insertOne(newTeam);
    await db.collection(COLLECTIONS.FANTASY_TEAMS).updateOne(
      { _id: gtid },
      { $inc: { guruPicksCount: 1 } }
    );

    revalidatePath(`/match/${guruTeam.matchId.toString()}`);
    revalidatePath(`/contests/${guruTeam.matchId.toString()}`);
    revalidatePath("/my-teams");

    return {
      ok: true,
      teamId: ins.insertedId.toString(),
      matchId: guruTeam.matchId.toString(),
      message: `Picked Guru Team as "${newTeam.teamName}"! You can edit it or join contests now.`,
    };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to pick Guru team." };
  }
}

/**
 * Redeem DreamCoins in the Rewards Store for a Discount Pass or Instant Cash Bonus.
 */
export async function redeemRewardPassAction({ rewardKey }) {
  try {
    const user = await assertServerActionUser();
    const item = REWARD_STORE_CATALOG.find((r) => r.key === rewardKey);
    if (!item) return { ok: false, error: "Reward item not found." };

    const rl = checkRateLimit(`reward:${user._id}`, 10, 60_000);
    if (!rl.allowed) return { ok: false, error: "Please wait a moment before redeeming again." };

    const db = await getDb();
    const uid = toObjectId(user._id);

    // Spend DreamCoins atomically first
    await spendDreamCoins({ userId: uid, amount: item.costDreamCoins });

    const now = new Date();
    if (item.type === "CASH_BONUS") {
      await creditVirtualCoins({
        userId: uid,
        amount: item.bonusAmount,
        coinBucket: "promotionalCoins",
        type: "REWARD_STORE_BONUS",
        description: `Redeemed ${item.costDreamCoins} DreamCoins for ₹${item.bonusAmount} Cash Bonus`,
        idempotencyKey: `dc_bonus:${user._id}:${Date.now()}:${Math.random().toString(36).slice(2, 7)}`,
      });

      revalidatePath("/rewards");
      revalidatePath("/wallet");
      return {
        ok: true,
        message: `Redeemed! ₹${item.bonusAmount} Cash Bonus credited to your wallet.`,
      };
    }

    const code = generateCode("PASS", 5);
    const expiresAt = new Date(now.getTime() + (item.validDays || 14) * 24 * 60 * 60 * 1000);

    await db.collection(COLLECTIONS.USER_COUPONS).insertOne({
      userId: uid,
      rewardKey: item.key,
      title: item.title,
      code,
      scope: item.scope || "CONTEST",
      discountType: item.discountType,
      discountValue: item.discountValue,
      maxDiscount: item.maxDiscount,
      minAmount: item.minAmount || 0,
      status: "ACTIVE",
      expiresAt,
      createdAt: now,
    });

    revalidatePath("/rewards");
    revalidatePath("/wallet");
    return {
      ok: true,
      code,
      message: `Redeemed "${item.title}"! Use code ${code} when joining any contest.`,
    };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to redeem reward." };
  }
}

/**
 * Validates a Contest or Deposit Promo Code / User Pass for live UI preview.
 */
export async function validateCouponAction({ code, scope = "CONTEST", amount = 0 }) {
  try {
    const user = await assertServerActionUser();
    const clean = String(code || "").trim().toUpperCase();
    if (!clean) return { ok: false, error: "Enter a promo code." };

    const db = await getDb();
    const uid = toObjectId(user._id);
    const numAmt = Number(amount || 0);
    const now = new Date();

    const uc = await db.collection(COLLECTIONS.USER_COUPONS).findOne({
      userId: uid,
      code: clean,
      status: "ACTIVE",
      scope: { $in: [scope, "ALL"] },
    });
    const coupon =
      uc ||
      (await db.collection(COLLECTIONS.COUPONS).findOne({
        code: clean,
        isActive: true,
        scope: { $in: [scope, "ALL"] },
      }));

    if (!coupon || (coupon.expiresAt && new Date(coupon.expiresAt) < now)) {
      return { ok: false, error: `Code "${clean}" is invalid or expired.` };
    }
    if (numAmt > 0 && numAmt < Number(coupon.minAmount || 0)) {
      return { ok: false, error: `Requires minimum ₹${coupon.minAmount}.` };
    }

    const discount =
      coupon.discountType === "PERCENT"
        ? Math.min(
            Math.floor((numAmt * Number(coupon.discountValue)) / 100),
            Number(coupon.maxDiscount || numAmt || 500)
          )
        : Math.min(Number(coupon.discountValue || 0), numAmt > 0 && scope === "CONTEST" ? numAmt : Number(coupon.maxDiscount || 500));

    return {
      ok: true,
      code: clean,
      title: coupon.title || clean,
      discount,
      message:
        scope === "DEPOSIT"
          ? `Applied! You'll get +₹${discount} Cash Bonus on approval.`
          : `Applied! Instant ₹${discount} OFF on this contest entry.`,
    };
  } catch (err) {
    return { ok: false, error: err?.message || "Coupon check failed." };
  }
}

/**
 * Admin: Create a new Promo Code / Coupon.
 */
export async function adminCreateCouponAction(payload) {
  try {
    const admin = await assertServerActionAdmin(PERMISSIONS.CONTESTS_MANAGE);
    const code = String(payload?.code || "").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
    if (code.length < 3 || code.length > 24) {
      return { ok: false, error: "Coupon code must be 3–24 alphanumeric characters." };
    }
    const db = await getDb();
    const now = new Date();
    const doc = {
      code,
      title: String(payload.title || code).trim().slice(0, 80),
      scope: ["CONTEST", "DEPOSIT", "ALL"].includes(payload.scope) ? payload.scope : "CONTEST",
      discountType: payload.discountType === "PERCENT" ? "PERCENT" : "FLAT",
      discountValue: Math.max(1, Math.round(Number(payload.discountValue || 10))),
      maxDiscount: Math.max(1, Math.round(Number(payload.maxDiscount || 100))),
      minAmount: Math.max(0, Math.round(Number(payload.minAmount || 0))),
      isActive: true,
      usedCount: 0,
      expiresAt: payload.expiresAt ? new Date(payload.expiresAt) : new Date(now.getTime() + 90 * 86400_000),
      createdBy: admin.username,
      createdAt: now,
      updatedAt: now,
    };

    try {
      await db.collection(COLLECTIONS.COUPONS).insertOne(doc);
    } catch (e) {
      if (e?.code === 11000) return { ok: false, error: `Coupon code "${code}" already exists.` };
      throw e;
    }

    await logAuditEvent({
      actorId: admin._id,
      actorUsername: admin.username,
      actorRole: admin.role,
      action: "COUPON_CREATED",
      entityType: "coupon",
      entityId: code,
      reason: `Created ${doc.scope} coupon ${code}`,
      after: doc,
    });

    revalidatePath("/admin/coupons");
    revalidatePath("/rewards");
    return { ok: true, message: `Promo code ${code} created!` };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to create coupon." };
  }
}

export async function adminToggleCouponAction({ couponId, isActive }) {
  try {
    await assertServerActionAdmin(PERMISSIONS.CONTESTS_MANAGE);
    const db = await getDb();
    const cid = toObjectId(couponId);
    if (!cid) return { ok: false, error: "Invalid coupon ID." };
    await db.collection(COLLECTIONS.COUPONS).updateOne(
      { _id: cid },
      { $set: { isActive: Boolean(isActive), updatedAt: new Date() } }
    );
    revalidatePath("/admin/coupons");
    return { ok: true, message: isActive ? "Coupon activated." : "Coupon paused." };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to update coupon." };
  }
}

/**
 * Follow / Unfollow another player (Dream11 Friends & Following network).
 */
export async function toggleFollowUserAction({ targetUserId }) {
  try {
    const user = await assertServerActionUser();
    const db = await getDb();
    const followerId = toObjectId(user._id);
    const followingId = toObjectId(targetUserId);
    if (!followingId) return { ok: false, error: "Invalid user ID." };
    if (followerId.equals(followingId)) return { ok: false, error: "You cannot follow yourself." };

    const existing = await db.collection(COLLECTIONS.USER_FOLLOWS).findOne({
      followerId,
      followingId,
    });
    if (existing) {
      await db.collection(COLLECTIONS.USER_FOLLOWS).deleteOne({ _id: existing._id });
      revalidatePath("/groups");
      return { ok: true, following: false, message: "Unfollowed player." };
    }

    await db.collection(COLLECTIONS.USER_FOLLOWS).insertOne({
      followerId,
      followingId,
      createdAt: new Date(),
    });
    revalidatePath("/groups");
    return { ok: true, following: true, message: "Following player!" };
  } catch (err) {
    return { ok: false, error: err?.message || "Follow action failed." };
  }
}

/**
 * Create a Dream11 Private Group with unique invite code & real-time chat.
 */
export async function createGroupAction({ name, description = "" }) {
  try {
    const user = await assertServerActionUser();
    const cleanName = String(name || "").trim();
    if (cleanName.length < 3 || cleanName.length > 50) {
      return { ok: false, error: "Group name must be 3–50 characters." };
    }

    const db = await getDb();
    const uid = toObjectId(user._id);
    const inviteCode = generateCode("GRP", 5);
    const now = new Date();

    const ins = await db.collection(COLLECTIONS.GROUPS).insertOne({
      name: cleanName,
      description: String(description || "").trim().slice(0, 160),
      inviteCode,
      createdBy: uid,
      memberIds: [uid],
      createdAt: now,
      updatedAt: now,
    });

    await db.collection(COLLECTIONS.GROUP_MESSAGES).insertOne({
      groupId: ins.insertedId,
      userId: uid,
      username: user.username,
      displayName: user.displayName,
      avatarColor: user.profile?.avatarColor || "#00B86B",
      text: `Created "${cleanName}"! Share invite code ${inviteCode} to add friends.`,
      isSystem: true,
      createdAt: now,
    });

    revalidatePath("/groups");
    return {
      ok: true,
      groupId: ins.insertedId.toString(),
      inviteCode,
      message: `Group "${cleanName}" created! Invite code: ${inviteCode}`,
    };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to create group." };
  }
}

/**
 * Join a Dream11 Private Group using invite code.
 */
export async function joinGroupByCodeAction({ inviteCode }) {
  try {
    const user = await assertServerActionUser();
    const clean = String(inviteCode || "").trim().toUpperCase();
    if (!clean) return { ok: false, error: "Enter a group invite code." };

    const db = await getDb();
    const uid = toObjectId(user._id);
    const group = await db.collection(COLLECTIONS.GROUPS).findOne({ inviteCode: clean });
    if (!group) return { ok: false, error: "No group found for that invite code." };

    const alreadyIn = (group.memberIds || []).some((m) => String(m) === user._id);
    if (!alreadyIn) {
      const now = new Date();
      await db.collection(COLLECTIONS.GROUPS).updateOne(
        { _id: group._id },
        { $addToSet: { memberIds: uid }, $set: { updatedAt: now } }
      );
      const sysMsg = {
        groupId: group._id,
        userId: uid,
        username: user.username,
        displayName: user.displayName,
        avatarColor: user.profile?.avatarColor || "#00B86B",
        text: `${user.displayName} (@${user.username}) joined the group!`,
        isSystem: true,
        createdAt: now,
      };
      const mIns = await db.collection(COLLECTIONS.GROUP_MESSAGES).insertOne(sysMsg);
      emitGroupMessage(group._id.toString(), serializeDoc({ _id: mIns.insertedId, ...sysMsg }));
    }

    revalidatePath("/groups");
    revalidatePath(`/groups/${group._id.toString()}`);
    return {
      ok: true,
      groupId: group._id.toString(),
      message: `Joined "${group.name}"!`,
    };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to join group." };
  }
}

/**
 * Send a real-time chat message in a Private Group (Socket.IO broadcast).
 */
export async function sendGroupMessageAction({ groupId, text }) {
  try {
    const user = await assertServerActionUser();
    const cleanText = String(text || "").trim();
    if (!cleanText || cleanText.length > 500) {
      return { ok: false, error: "Message must be 1–500 characters." };
    }

    const rl = checkRateLimit(`grpmsg:${user._id}`, 30, 60_000);
    if (!rl.allowed) return { ok: false, error: "Slow down a bit before sending more messages." };

    const db = await getDb();
    const uid = toObjectId(user._id);
    const gid = toObjectId(groupId);
    if (!gid) return { ok: false, error: "Invalid group ID." };

    const group = await db.collection(COLLECTIONS.GROUPS).findOne({
      _id: gid,
      memberIds: uid,
    });
    if (!group) return { ok: false, error: "You are not a member of this group." };

    const now = new Date();
    const msg = {
      groupId: gid,
      userId: uid,
      username: user.username,
      displayName: user.displayName,
      avatarColor: user.profile?.avatarColor || "#00B86B",
      text: cleanText,
      isSystem: false,
      createdAt: now,
    };
    const ins = await db.collection(COLLECTIONS.GROUP_MESSAGES).insertOne(msg);
    const serialized = serializeDoc({ _id: ins.insertedId, ...msg });

    emitGroupMessage(gid.toString(), serialized);
    return { ok: true, messageDoc: serialized };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to send message." };
  }
}

/**
 * Toggle Upcoming Match Reminder Bell (notified on toss / LINEUPS OUT).
 */
export async function toggleMatchReminderAction({ matchId }) {
  try {
    const user = await assertServerActionUser();
    const db = await getDb();
    const uid = toObjectId(user._id);
    const mid = toObjectId(matchId);
    if (!mid) return { ok: false, error: "Invalid match ID." };

    const existing = await db.collection(COLLECTIONS.MATCH_REMINDERS).findOne({
      userId: uid,
      matchId: mid,
    });
    if (existing) {
      await db.collection(COLLECTIONS.MATCH_REMINDERS).deleteOne({ _id: existing._id });
      revalidatePath("/home");
      revalidatePath("/matches");
      return { ok: true, reminded: false, message: "Match reminder removed." };
    }

    await db.collection(COLLECTIONS.MATCH_REMINDERS).insertOne({
      userId: uid,
      matchId: mid,
      createdAt: new Date(),
    });
    revalidatePath("/home");
    revalidatePath("/matches");
    return { ok: true, reminded: true, message: "Reminder set! You'll be alerted when Lineups are Out." };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to toggle reminder." };
  }
}
