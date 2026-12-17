"use server";

import { revalidatePath } from "next/cache";
import { getDb, toObjectId } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import { assertServerActionUser } from "@/lib/auth";
import { joinContestSchema, createPrivateContestSchema } from "@/lib/validations/schemas";
import { debitVirtualCoins, creditDreamCoins } from "@/lib/wallet/ledger";
import { checkRateLimit } from "@/lib/utils/rate-limit";
import { generateCode, getAppSettings, isMatchDeadlinePassed } from "@/lib/utils/helpers";
import { buildPrizeDistribution } from "@/models/index";
import { emitLeaderboardUpdate } from "@/lib/realtime/emitter";

export async function joinContestAction(payload) {
  try {
    const user = await assertServerActionUser();
    const parsed = joinContestSchema.safeParse(payload);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message || "Invalid contest join request." };
    }

    const rl = checkRateLimit(`join:${user._id}`, 20, 60_000);
    if (!rl.allowed) {
      return { ok: false, error: "Too many join requests. Please wait a moment." };
    }

    const db = await getDb();
    const uid = toObjectId(user._id);
    const cid = toObjectId(parsed.data.contestId);
    const tid = toObjectId(parsed.data.fantasyTeamId);
    if (!cid || !tid) return { ok: false, error: "Invalid contest or team ID." };

    const contest = await db.collection(COLLECTIONS.CONTESTS).findOne({ _id: cid });
    if (!contest) return { ok: false, error: "Contest not found." };

    if (contest.status !== "OPEN") {
      return {
        ok: false,
        error: `Contest is currently ${contest.status.toLowerCase()} and not accepting entries.`,
      };
    }

    if (contest.isPrivate && contest.inviteCode) {
      const provided = String(parsed.data.inviteCode || "").trim().toUpperCase();
      if (provided !== contest.inviteCode.toUpperCase()) {
        return { ok: false, error: "Invalid private contest invite code." };
      }
    }

    const match = await db.collection(COLLECTIONS.MATCHES).findOne({ _id: contest.matchId });
    const settings = await getAppSettings();
    const isSecondInningsOpen =
      contest.inningsMode === "SECOND_INNINGS" &&
      match &&
      match.status !== "COMPLETED" &&
      !match.isFinalized;

    if (!match || (!isSecondInningsOpen && isMatchDeadlinePassed(match, settings.deadlineMinutesBeforeStart))) {
      return { ok: false, error: "Match deadline has passed. Contest entries are locked." };
    }

    // Verify user owns this valid fantasy team for the SAME match
    const team = await db.collection(COLLECTIONS.FANTASY_TEAMS).findOne({
      _id: tid,
      userId: uid,
      matchId: contest.matchId,
    });
    if (!team || (team.playerIds || []).length !== 11) {
      return { ok: false, error: "Select a valid 11-player fantasy team created for this match." };
    }

    // Prevent duplicate entry with same team
    const duplicate = await db.collection(COLLECTIONS.CONTEST_ENTRIES).findOne({
      contestId: cid,
      fantasyTeamId: tid,
      status: { $ne: "CANCELLED" },
    });
    if (duplicate) {
      return { ok: false, error: "This fantasy team has already joined this contest." };
    }

    // Enforce max entries per user
    const userEntriesCount = await db.collection(COLLECTIONS.CONTEST_ENTRIES).countDocuments({
      contestId: cid,
      userId: uid,
      status: { $ne: "CANCELLED" },
    });
    const maxPerUser = Number(contest.maxEntriesPerUser || 1);
    if (userEntriesCount >= maxPerUser) {
      return {
        ok: false,
        error: `Maximum ${maxPerUser} ${maxPerUser === 1 ? "entry" : "entries"} allowed per user in this contest.`,
      };
    }

    // Atomic capacity reservation — prevents race-condition overfilling!
    const reserved = await db.collection(COLLECTIONS.CONTESTS).findOneAndUpdate(
      {
        _id: cid,
        status: "OPEN",
        joinedCount: { $lt: contest.maxParticipants },
      },
      {
        $inc: { joinedCount: 1 },
        $set: { updatedAt: new Date() },
      },
      { returnDocument: "after" }
    );

    if (!reserved) {
      return { ok: false, error: "Contest is full or closed." };
    }

    // Optional Discount Pass / Promo Code redemption
    const rawCoupon = String(parsed.data.couponCode || "").trim().toUpperCase();
    let discountAmount = 0;
    let appliedUserCoupon = null;
    let appliedGlobalCoupon = null;
    const baseEntry = Number(contest.entryCoins || 0);

    if (rawCoupon && baseEntry > 0) {
      // Check user's redeemed Rewards Store pass first
      const uc = await db.collection(COLLECTIONS.USER_COUPONS).findOne({
        userId: uid,
        code: rawCoupon,
        status: "ACTIVE",
        scope: { $in: ["CONTEST", "ALL"] },
      });
      if (uc && (!uc.expiresAt || new Date(uc.expiresAt) > new Date())) {
        if (baseEntry < Number(uc.minAmount || 0)) {
          await db.collection(COLLECTIONS.CONTESTS).updateOne(
            { _id: cid },
            { $inc: { joinedCount: -1 }, $set: { status: "OPEN", updatedAt: new Date() } }
          );
          return { ok: false, error: `Coupon ${rawCoupon} requires minimum ₹${uc.minAmount} entry.` };
        }
        discountAmount =
          uc.discountType === "PERCENT"
            ? Math.min(Math.floor((baseEntry * Number(uc.discountValue)) / 100), Number(uc.maxDiscount || baseEntry))
            : Math.min(Number(uc.discountValue || 0), baseEntry);
        appliedUserCoupon = uc;
      } else {
        const gc = await db.collection(COLLECTIONS.COUPONS).findOne({
          code: rawCoupon,
          isActive: true,
          scope: { $in: ["CONTEST", "ALL"] },
        });
        if (!gc || (gc.expiresAt && new Date(gc.expiresAt) < new Date())) {
          await db.collection(COLLECTIONS.CONTESTS).updateOne(
            { _id: cid },
            { $inc: { joinedCount: -1 }, $set: { status: "OPEN", updatedAt: new Date() } }
          );
          return { ok: false, error: `Promo code "${rawCoupon}" is invalid or expired.` };
        }
        if (baseEntry < Number(gc.minAmount || 0)) {
          await db.collection(COLLECTIONS.CONTESTS).updateOne(
            { _id: cid },
            { $inc: { joinedCount: -1 }, $set: { status: "OPEN", updatedAt: new Date() } }
          );
          return { ok: false, error: `Promo code ${rawCoupon} requires minimum ₹${gc.minAmount} entry.` };
        }
        discountAmount =
          gc.discountType === "PERCENT"
            ? Math.min(Math.floor((baseEntry * Number(gc.discountValue)) / 100), Number(gc.maxDiscount || baseEntry))
            : Math.min(Number(gc.discountValue || 0), baseEntry);
        appliedGlobalCoupon = gc;
      }
    }

    const netEntryPayable = Math.max(0, baseEntry - discountAmount);

    // Debit INR wallet atomically in Dream11 priority order (Bonus -> Deposit -> Winnings)
    const idempotencyKey = `contest_join:${cid.toString()}:${tid.toString()}`;
    try {
      if (netEntryPayable > 0) {
        await debitVirtualCoins({
          userId: uid,
          amount: netEntryPayable,
          type: "CONTEST_ENTRY",
          description: `Joined "${contest.name}" (${match.team1Short} vs ${match.team2Short})${
            discountAmount > 0 ? ` • Saved ₹${discountAmount} (${rawCoupon})` : ""
          }`,
          idempotencyKey,
          allowPromoContribution: true,
          referenceType: "contest",
          referenceId: cid.toString(),
          metadata: {
            matchId: match._id.toString(),
            fantasyTeamId: tid.toString(),
            couponCode: rawCoupon || null,
            discountAmount,
          },
        });
      }
    } catch (walletErr) {
      // Rollback reserved spot on wallet failure
      await db.collection(COLLECTIONS.CONTESTS).updateOne(
        { _id: cid },
        { $inc: { joinedCount: -1 }, $set: { status: "OPEN", updatedAt: new Date() } }
      );
      return { ok: false, error: walletErr?.message || "Insufficient wallet balance." };
    }

    const now = new Date();
    if (appliedUserCoupon) {
      await db.collection(COLLECTIONS.USER_COUPONS).updateOne(
        { _id: appliedUserCoupon._id },
        { $set: { status: "USED", usedAt: now, usedOnContestId: cid } }
      );
    }
    if (appliedGlobalCoupon) {
      await db.collection(COLLECTIONS.COUPONS).updateOne(
        { _id: appliedGlobalCoupon._id },
        { $inc: { usedCount: 1 }, $set: { updatedAt: now } }
      );
    }

    // Credit DreamCoins loyalty points (Dream11 Rewards)
    const dcPct = Number(settings.dreamCoinsPerEntryPercent ?? 10);
    const dreamCoinsEarned = baseEntry > 0 ? Math.max(5, Math.round((baseEntry * dcPct) / 100)) : 2;
    await creditDreamCoins({ userId: uid, amount: dreamCoinsEarned });

    const entryDoc = {
      contestId: cid,
      matchId: contest.matchId,
      userId: uid,
      fantasyTeamId: tid,
      entryCoinsPaid: netEntryPayable,
      discountApplied: discountAmount,
      couponCode: rawCoupon || null,
      status: "ACTIVE",
      totalPoints: Number(team.totalPoints || 0),
      rank: reserved.joinedCount,
      prizeWonCoins: 0,
      createdAt: now,
      updatedAt: now,
    };

    const entryIns = await db.collection(COLLECTIONS.CONTEST_ENTRIES).insertOne(entryDoc);

    // Seed initial leaderboard row
    await db.collection(COLLECTIONS.LEADERBOARDS).updateOne(
      { contestId: cid, entryId: entryIns.insertedId },
      {
        $set: {
          contestId: cid,
          matchId: contest.matchId,
          entryId: entryIns.insertedId,
          userId: uid,
          fantasyTeamId: tid,
          username: user.username,
          displayName: user.displayName,
          avatarColor: user.profile?.avatarColor || "#00B86B",
          avatarUrl: user.profile?.avatarUrl || "",
          teamName: team.teamName,
          totalPoints: Number(team.totalPoints || 0),
          rank: reserved.joinedCount,
          previousRank: reserved.joinedCount,
          rankMovement: 0,
          updatedAt: now,
        },
        $setOnInsert: { createdAt: now },
      },
      { upsert: true }
    );

    // Auto-close contest if it reached maxParticipants + Auto-Clone fresh contest (Dream11 style)
    if (reserved.joinedCount >= reserved.maxParticipants) {
      await db.collection(COLLECTIONS.CONTESTS).updateOne(
        { _id: cid, status: "OPEN" },
        { $set: { status: "FULL", updatedAt: now } }
      );

      if (!contest.isPrivate && contest.autoClone !== false) {
        const openClones = await db.collection(COLLECTIONS.CONTESTS).countDocuments({
          matchId: contest.matchId,
          name: contest.name,
          status: "OPEN",
        });
        if (openClones === 0) {
          const { _id: _omit, inviteCode: _omitCode, ...cloneBase } = contest;
          await db.collection(COLLECTIONS.CONTESTS).insertOne({
            ...cloneBase,
            joinedCount: 0,
            status: "OPEN",
            clonedFromId: cid,
            createdAt: now,
            updatedAt: now,
          });
        }
      }
    }

    await db.collection(COLLECTIONS.USER_PROFILES).updateOne(
      { userId: uid },
      { $inc: { "stats.contestsJoined": 1 }, $set: { updatedAt: now } }
    );

    await db.collection(COLLECTIONS.NOTIFICATIONS).insertOne({
      userId: uid,
      category: "CONTEST",
      title: "Contest Joined!",
      message: `Your team "${team.teamName}" entered "${contest.name}" for ₹${netEntryPayable}${
        discountAmount > 0 ? ` (Saved ₹${discountAmount})` : ""
      } + earned ${dreamCoinsEarned} DreamCoins.`,
      link: `/contest/${cid.toString()}`,
      isRead: false,
      createdAt: now,
    });

    emitLeaderboardUpdate(cid.toString(), {
      matchId: contest.matchId.toString(),
      joinedCount: reserved.joinedCount,
    });

    revalidatePath(`/contest/${cid.toString()}`);
    revalidatePath(`/contests/${contest.matchId.toString()}`);
    revalidatePath(`/match/${contest.matchId.toString()}`);
    revalidatePath("/my-contests");
    revalidatePath("/my-matches");
    revalidatePath("/wallet");
    revalidatePath("/rewards");

    return {
      ok: true,
      entryId: entryIns.insertedId.toString(),
      dreamCoinsEarned,
      discountAmount,
      message: `Joined "${contest.name}" with ${team.teamName}! (+${dreamCoinsEarned} DreamCoins)`,
    };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to join contest." };
  }
}

export async function createPrivateContestAction(payload) {
  try {
    const user = await assertServerActionUser();
    const settings = await getAppSettings();
    if (settings.allowPrivateContests === false) {
      return { ok: false, error: "Private contests are currently disabled." };
    }

    const parsed = createPrivateContestSchema.safeParse(payload);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message || "Invalid private contest details." };
    }

    const db = await getDb();
    const mid = toObjectId(parsed.data.matchId);
    if (!mid) return { ok: false, error: "Invalid match ID." };

    const match = await db.collection(COLLECTIONS.MATCHES).findOne({ _id: mid });
    if (!match || isMatchDeadlinePassed(match, settings.deadlineMinutesBeforeStart)) {
      return { ok: false, error: "Cannot create a private contest after match deadline." };
    }

    if (parsed.data.winnerCount > parsed.data.maxParticipants) {
      return { ok: false, error: "Winner count cannot exceed max participants." };
    }

    const prizePoolCoins = parsed.data.entryCoins * parsed.data.maxParticipants;
    const inviteCode = generateCode("PVT", 5);
    const now = new Date();

    const doc = {
      matchId: mid,
      name: parsed.data.name,
      description: `Private contest hosted by @${user.username}`,
      category: "PRIVATE",
      entryCoins: parsed.data.entryCoins,
      prizePoolCoins,
      maxParticipants: parsed.data.maxParticipants,
      winnerCount: parsed.data.winnerCount,
      maxEntriesPerUser: parsed.data.maxEntriesPerUser,
      guaranteed: false,
      isFlexible: parsed.data.isFlexible !== false,
      autoClone: false,
      prizeDistribution: buildPrizeDistribution(prizePoolCoins, parsed.data.winnerCount),
      joinedCount: 0,
      status: "OPEN",
      isPrivate: true,
      inviteCode,
      createdBy: toObjectId(user._id),
      createdAt: now,
      updatedAt: now,
    };

    const ins = await db.collection(COLLECTIONS.CONTESTS).insertOne(doc);
    revalidatePath(`/contests/${mid.toString()}`);

    return {
      ok: true,
      contestId: ins.insertedId.toString(),
      inviteCode,
      message: `Private contest created! Share invite code: ${inviteCode}`,
    };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to create private contest." };
  }
}

export async function lookupPrivateContestAction(inviteCode) {
  try {
    await assertServerActionUser();
    const clean = String(inviteCode || "").trim().toUpperCase();
    if (!clean) return { ok: false, error: "Enter an invite code." };
    const db = await getDb();
    const contest = await db.collection(COLLECTIONS.CONTESTS).findOne({
      inviteCode: clean,
      isPrivate: true,
    });
    if (!contest) return { ok: false, error: "No private contest found for that invite code." };
    return {
      ok: true,
      contestId: contest._id.toString(),
      matchId: contest.matchId.toString(),
      name: contest.name,
    };
  } catch (err) {
    return { ok: false, error: err?.message || "Lookup failed." };
  }
}

/**
 * Joins a multi-entry contest with multiple Fantasy Teams in one action.
 */
export async function joinContestMultipleAction({
  contestId,
  fantasyTeamIds = [],
  inviteCode = "",
  couponCode = "",
}) {
  try {
    await assertServerActionUser();
    const ids = [...new Set((fantasyTeamIds || []).filter(Boolean))];
    if (ids.length === 0) {
      return { ok: false, error: "Select at least one fantasy team." };
    }
    const results = [];
    for (let i = 0; i < ids.length; i++) {
      const tid = ids[i];
      const res = await joinContestAction({
        contestId,
        fantasyTeamId: tid,
        inviteCode,
        couponCode: i === 0 ? couponCode : "",
      });
      results.push({ teamId: tid, ...res });
      if (!res.ok) {
        const joinedCount = results.filter((r) => r.ok).length;
        return {
          ok: joinedCount > 0,
          joinedCount,
          error:
            joinedCount > 0
              ? `Joined ${joinedCount}/${ids.length} teams. Stopped: ${res.error}`
              : res.error,
          message: joinedCount > 0 ? `Joined ${joinedCount} team(s)!` : undefined,
        };
      }
    }
    return {
      ok: true,
      joinedCount: results.length,
      message: `Successfully joined contest with ${results.length} team${results.length > 1 ? "s" : ""}!`,
    };
  } catch (err) {
    return { ok: false, error: err?.message || "Multi-team join failed." };
  }
}

/**
 * Dream11-style "Switch Team": swaps the Fantasy XI entered in a contest
 * before the match deadline without leaving or charging entry coins again.
 */
export async function switchContestTeamAction({ entryId, newFantasyTeamId }) {
  try {
    const user = await assertServerActionUser();
    const db = await getDb();
    const uid = toObjectId(user._id);
    const eid = toObjectId(entryId);
    const newTid = toObjectId(newFantasyTeamId);
    if (!eid || !newTid) return { ok: false, error: "Invalid entry or team ID." };

    const entry = await db.collection(COLLECTIONS.CONTEST_ENTRIES).findOne({
      _id: eid,
      userId: uid,
      status: "ACTIVE",
    });
    if (!entry) return { ok: false, error: "Contest entry not found." };

    const match = await db.collection(COLLECTIONS.MATCHES).findOne({ _id: entry.matchId });
    const settings = await getAppSettings();
    if (!match || isMatchDeadlinePassed(match, settings.deadlineMinutesBeforeStart)) {
      return { ok: false, error: "Match deadline has passed. Teams can no longer be switched." };
    }

    const newTeam = await db.collection(COLLECTIONS.FANTASY_TEAMS).findOne({
      _id: newTid,
      userId: uid,
      matchId: entry.matchId,
    });
    if (!newTeam || (newTeam.playerIds || []).length !== 11) {
      return { ok: false, error: "Select a valid 11-player team created for this match." };
    }

    // Prevent switching to a team already entered in the same contest
    const duplicate = await db.collection(COLLECTIONS.CONTEST_ENTRIES).findOne({
      contestId: entry.contestId,
      fantasyTeamId: newTid,
      status: { $ne: "CANCELLED" },
    });
    if (duplicate) {
      return { ok: false, error: "That team is already entered in this contest." };
    }

    const now = new Date();
    await db.collection(COLLECTIONS.CONTEST_ENTRIES).updateOne(
      { _id: eid },
      { $set: { fantasyTeamId: newTid, updatedAt: now } }
    );
    await db.collection(COLLECTIONS.LEADERBOARDS).updateOne(
      { contestId: entry.contestId, entryId: eid },
      { $set: { fantasyTeamId: newTid, teamName: newTeam.teamName, updatedAt: now } }
    );

    revalidatePath(`/match/${entry.matchId.toString()}`);
    revalidatePath(`/contests/${entry.matchId.toString()}`);
    revalidatePath(`/contest/${entry.contestId.toString()}`);
    revalidatePath("/my-contests");
    return { ok: true, message: `Switched contest entry to "${newTeam.teamName}"!` };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to switch team." };
  }
}

