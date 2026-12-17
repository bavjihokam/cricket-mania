import { getDb, withTransaction, toObjectId, serializeDoc } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import { generateTxId, getAppSettings } from "@/lib/utils/helpers";
import { logAuditEvent } from "@/lib/utils/audit";

/**
 * Ensures a wallet document exists for a user with full Dream11 3-bucket fields:
 * - depositBalance   (Unutilized deposits — playable in contests, non-withdrawable)
 * - winningsBalance  (Contest winnings — playable AND withdrawable)
 * - promotionalCoins (Cash bonus — usable up to configured % per contest)
 * - availableCoins   (depositBalance + winningsBalance, synced for compatibility)
 * - lockedBalance    (Pending withdrawal holds)
 * - dreamCoins       (Loyalty coins redeemable in the Rewards Store)
 */
export async function ensureVirtualWallet(userId, session = undefined) {
  const db = await getDb();
  const uid = toObjectId(userId);
  if (!uid) throw new Error("Invalid userId for wallet");

  const opts = session ? { session } : {};
  let wallet = await db.collection(COLLECTIONS.VIRTUAL_WALLETS).findOne({ userId: uid }, opts);
  const now = new Date();

  if (!wallet) {
    const doc = {
      userId: uid,
      depositBalance: 0,
      winningsBalance: 0,
      availableCoins: 0,
      promotionalCoins: 0,
      lockedBalance: 0,
      totalCoins: 0,
      dreamCoins: 100,
      lifetimeEarned: 0,
      lifetimeSpent: 0,
      currency: "INR",
      createdAt: now,
      updatedAt: now,
    };
    await db.collection(COLLECTIONS.VIRTUAL_WALLETS).insertOne(doc, opts);
    wallet = doc;
  } else if (wallet.depositBalance === undefined || wallet.winningsBalance === undefined) {
    // Backfill legacy wallets cleanly without losing any funds
    const avail = Math.max(0, Number(wallet.availableCoins || 0));
    const dep = Math.floor(avail * 0.4);
    const win = avail - dep;
    const dreamCoins = wallet.dreamCoins !== undefined ? Number(wallet.dreamCoins) : 120;
    const patch = {
      depositBalance: dep,
      winningsBalance: win,
      dreamCoins,
      updatedAt: now,
    };
    await db.collection(COLLECTIONS.VIRTUAL_WALLETS).updateOne({ userId: uid }, { $set: patch }, opts);
    wallet = { ...wallet, ...patch };
  }

  return wallet;
}

export async function getWalletSummary(userId) {
  const wallet = await ensureVirtualWallet(userId);
  return serializeDoc(wallet);
}

/**
 * Credits INR balance atomically into the appropriate Dream11 bucket with idempotency.
 */
export async function creditVirtualCoins({
  userId,
  amount,
  coinBucket = "availableCoins",
  type,
  description,
  idempotencyKey,
  referenceType = null,
  referenceId = null,
  metadata = {},
  actor = null,
}) {
  const numAmount = Math.round(Number(amount));
  if (!Number.isFinite(numAmount) || numAmount <= 0) {
    throw new Error("Credit amount must be a positive integer");
  }
  if (!["availableCoins", "depositBalance", "winningsBalance", "promotionalCoins"].includes(coinBucket)) {
    throw new Error("Invalid wallet bucket");
  }
  if (!idempotencyKey) {
    throw new Error("idempotencyKey is required for wallet mutations");
  }

  // Resolve exact sub-bucket when legacy "availableCoins" is passed
  let resolvedBucket = coinBucket;
  if (coinBucket === "availableCoins") {
    if (["DEPOSIT_UPI", "WELCOME_BONUS"].includes(type)) {
      resolvedBucket = "depositBalance";
    } else {
      resolvedBucket = "winningsBalance";
    }
  }

  return await withTransaction(async (db, session) => {
    const opts = session ? { session } : {};
    const uid = toObjectId(userId);
    if (!uid) throw new Error("Invalid userId");

    const existing = await db
      .collection(COLLECTIONS.VIRTUAL_TRANSACTIONS)
      .findOne({ idempotencyKey }, opts);
    if (existing) {
      const wallet = await ensureVirtualWallet(uid, session);
      return {
        duplicated: true,
        transaction: serializeDoc(existing),
        wallet: serializeDoc(wallet),
      };
    }

    await ensureVirtualWallet(uid, session);

    const incObj = {
      totalCoins: numAmount,
      lifetimeEarned: numAmount,
    };
    if (resolvedBucket === "promotionalCoins") {
      incObj.promotionalCoins = numAmount;
    } else if (resolvedBucket === "depositBalance") {
      incObj.depositBalance = numAmount;
      incObj.availableCoins = numAmount;
    } else {
      incObj.winningsBalance = numAmount;
      incObj.availableCoins = numAmount;
    }

    const updated = await db.collection(COLLECTIONS.VIRTUAL_WALLETS).findOneAndUpdate(
      { userId: uid },
      { $inc: incObj, $set: { updatedAt: new Date() } },
      { ...opts, returnDocument: "after" }
    );

    const txDoc = {
      txId: generateTxId("CR"),
      idempotencyKey,
      userId: uid,
      direction: "CREDIT",
      type,
      coinBucket: resolvedBucket,
      amount: numAmount,
      balanceAfter: {
        depositBalance: updated.depositBalance || 0,
        winningsBalance: updated.winningsBalance || 0,
        availableCoins: updated.availableCoins || 0,
        promotionalCoins: updated.promotionalCoins || 0,
        lockedBalance: updated.lockedBalance || 0,
        totalCoins: updated.totalCoins || 0,
      },
      description: String(description || type),
      referenceType,
      referenceId: referenceId ? String(referenceId) : null,
      metadata,
      immutable: true,
      createdAt: new Date(),
    };

    await db.collection(COLLECTIONS.VIRTUAL_TRANSACTIONS).insertOne(txDoc, opts);

    if (actor) {
      await logAuditEvent({
        actorId: actor._id,
        actorUsername: actor.username,
        actorRole: actor.role,
        action: `WALLET_CREDIT_${type}`,
        entityType: "virtualWallet",
        entityId: uid.toString(),
        reason: description,
        after: txDoc.balanceAfter,
        metadata: { txId: txDoc.txId, amount: numAmount, coinBucket: resolvedBucket },
      });
    }

    return {
      duplicated: false,
      transaction: serializeDoc(txDoc),
      wallet: serializeDoc(updated),
    };
  });
}

/**
 * Debits INR balance atomically in Dream11 priority order:
 * 1. Cash Bonus (`promotionalCoins`) up to configured %
 * 2. Amount Added / Unutilized (`depositBalance`) first
 * 3. Winnings (`winningsBalance`) remainder
 */
export async function debitVirtualCoins({
  userId,
  amount,
  type,
  description,
  idempotencyKey,
  allowPromoContribution = true,
  forceBucket = null,
  referenceType = null,
  referenceId = null,
  metadata = {},
  actor = null,
}) {
  const numAmount = Math.round(Number(amount));
  if (!Number.isFinite(numAmount) || numAmount < 0) {
    throw new Error("Debit amount must be non-negative");
  }
  if (!idempotencyKey) {
    throw new Error("idempotencyKey is required for wallet mutations");
  }

  if (numAmount === 0) {
    const wallet = await ensureVirtualWallet(userId);
    return { duplicated: false, transaction: null, wallet: serializeDoc(wallet) };
  }

  const settings = await getAppSettings();
  const maxPromoPct = Number(settings.promoCoinMaxUsagePercent ?? 25);

  return await withTransaction(async (db, session) => {
    const opts = session ? { session } : {};
    const uid = toObjectId(userId);
    if (!uid) throw new Error("Invalid userId");

    const existing = await db
      .collection(COLLECTIONS.VIRTUAL_TRANSACTIONS)
      .findOne({ idempotencyKey }, opts);
    if (existing) {
      const wallet = await ensureVirtualWallet(uid, session);
      return {
        duplicated: true,
        transaction: serializeDoc(existing),
        wallet: serializeDoc(wallet),
      };
    }

    const wallet = await ensureVirtualWallet(uid, session);
    const curPromo = Number(wallet.promotionalCoins || 0);
    const curDeposit = Number(wallet.depositBalance || 0);
    const curWinnings = Number(wallet.winningsBalance || 0);

    let promoDebit = 0;
    let depositDebit = 0;
    let winningsDebit = 0;

    if (forceBucket === "promotionalCoins") {
      if (curPromo < numAmount) throw new Error("Insufficient Cash Bonus balance.");
      promoDebit = numAmount;
    } else if (forceBucket === "depositBalance") {
      if (curDeposit < numAmount) throw new Error("Insufficient Unutilized Deposit balance.");
      depositDebit = numAmount;
    } else if (forceBucket === "winningsBalance") {
      if (curWinnings < numAmount) throw new Error("Insufficient Winnings balance.");
      winningsDebit = numAmount;
    } else {
      if (allowPromoContribution && forceBucket !== "availableCoins") {
        const maxPromoAllowed = Math.floor((numAmount * maxPromoPct) / 100);
        promoDebit = Math.min(curPromo, maxPromoAllowed);
      }
      let remaining = numAmount - promoDebit;
      depositDebit = Math.min(curDeposit, remaining);
      remaining -= depositDebit;
      winningsDebit = remaining;

      if (curWinnings < winningsDebit) {
        throw new Error(
          `Insufficient balance. Needed ₹${numAmount - promoDebit} playable cash (plus ₹${promoDebit} bonus), have ₹${curDeposit + curWinnings}. Add Cash via UPI to continue.`
        );
      }
    }

    const availableDebit = depositDebit + winningsDebit;

    const updated = await db.collection(COLLECTIONS.VIRTUAL_WALLETS).findOneAndUpdate(
      {
        userId: uid,
        depositBalance: { $gte: depositDebit },
        winningsBalance: { $gte: winningsDebit },
        promotionalCoins: { $gte: promoDebit },
      },
      {
        $inc: {
          depositBalance: -depositDebit,
          winningsBalance: -winningsDebit,
          availableCoins: -availableDebit,
          promotionalCoins: -promoDebit,
          totalCoins: -numAmount,
          lifetimeSpent: numAmount,
        },
        $set: { updatedAt: new Date() },
      },
      { ...opts, returnDocument: "after" }
    );

    if (!updated) {
      throw new Error("Insufficient balance (concurrent update detected). Please retry.");
    }

    const bucketsUsed = [
      promoDebit > 0 ? "promotionalCoins" : null,
      depositDebit > 0 ? "depositBalance" : null,
      winningsDebit > 0 ? "winningsBalance" : null,
    ].filter(Boolean);

    const txDoc = {
      txId: generateTxId("DB"),
      idempotencyKey,
      userId: uid,
      direction: "DEBIT",
      type,
      coinBucket: bucketsUsed.length > 1 ? "MIXED" : bucketsUsed[0] || "depositBalance",
      amount: numAmount,
      breakdown: { depositDebit, winningsDebit, availableDebit, promoDebit },
      balanceAfter: {
        depositBalance: updated.depositBalance || 0,
        winningsBalance: updated.winningsBalance || 0,
        availableCoins: updated.availableCoins || 0,
        promotionalCoins: updated.promotionalCoins || 0,
        lockedBalance: updated.lockedBalance || 0,
        totalCoins: updated.totalCoins || 0,
      },
      description: String(description || type),
      referenceType,
      referenceId: referenceId ? String(referenceId) : null,
      metadata,
      immutable: true,
      createdAt: new Date(),
    };

    await db.collection(COLLECTIONS.VIRTUAL_TRANSACTIONS).insertOne(txDoc, opts);

    if (actor) {
      await logAuditEvent({
        actorId: actor._id,
        actorUsername: actor.username,
        actorRole: actor.role,
        action: `WALLET_DEBIT_${type}`,
        entityType: "virtualWallet",
        entityId: uid.toString(),
        reason: description,
        after: txDoc.balanceAfter,
        metadata: { txId: txDoc.txId, amount: numAmount, depositDebit, winningsDebit, promoDebit },
      });
    }

    return {
      duplicated: false,
      transaction: serializeDoc(txDoc),
      wallet: serializeDoc(updated),
    };
  });
}

/**
 * Dream11-strict withdrawal lock: ONLY `winningsBalance` can be withdrawn!
 * Unutilized Deposits and Cash Bonus are non-withdrawable.
 */
export async function lockBalanceForWithdrawal({ userId, amount, requestId, description }) {
  const numAmount = Math.round(Number(amount));
  if (!Number.isFinite(numAmount) || numAmount <= 0) {
    throw new Error("Withdrawal amount must be positive");
  }

  return await withTransaction(async (db, session) => {
    const opts = session ? { session } : {};
    const uid = toObjectId(userId);
    await ensureVirtualWallet(uid, session);

    const updated = await db.collection(COLLECTIONS.VIRTUAL_WALLETS).findOneAndUpdate(
      { userId: uid, winningsBalance: { $gte: numAmount } },
      {
        $inc: {
          winningsBalance: -numAmount,
          availableCoins: -numAmount,
          lockedBalance: numAmount,
        },
        $set: { updatedAt: new Date() },
      },
      { ...opts, returnDocument: "after" }
    );

    if (!updated) {
      throw new Error(
        "Insufficient Withdrawable Winnings. Only contest Winnings can be withdrawn — Unutilized Deposits & Cash Bonus are for playing contests."
      );
    }

    const txDoc = {
      txId: generateTxId("WL"),
      idempotencyKey: `withdraw_lock:${String(requestId)}`,
      userId: uid,
      direction: "DEBIT",
      type: "WITHDRAWAL_LOCK",
      coinBucket: "winningsBalance",
      amount: numAmount,
      balanceAfter: {
        depositBalance: updated.depositBalance || 0,
        winningsBalance: updated.winningsBalance || 0,
        availableCoins: updated.availableCoins || 0,
        promotionalCoins: updated.promotionalCoins || 0,
        lockedBalance: updated.lockedBalance || 0,
        totalCoins: updated.totalCoins || 0,
      },
      description: description || `Withdrawal request locked (₹${numAmount})`,
      referenceType: "withdrawalRequest",
      referenceId: String(requestId),
      immutable: true,
      createdAt: new Date(),
    };
    await db.collection(COLLECTIONS.VIRTUAL_TRANSACTIONS).insertOne(txDoc, opts);
    return { wallet: serializeDoc(updated), transaction: serializeDoc(txDoc) };
  });
}

export async function finalizeApprovedWithdrawal({
  userId,
  amount,
  requestId,
  payoutUtr,
  actor = null,
}) {
  const numAmount = Math.round(Number(amount));
  return await withTransaction(async (db, session) => {
    const opts = session ? { session } : {};
    const uid = toObjectId(userId);
    const idempotencyKey = `withdraw_paid:${String(requestId)}`;
    const existing = await db
      .collection(COLLECTIONS.VIRTUAL_TRANSACTIONS)
      .findOne({ idempotencyKey }, opts);
    if (existing) {
      const w = await ensureVirtualWallet(uid, session);
      return { duplicated: true, wallet: serializeDoc(w), transaction: serializeDoc(existing) };
    }

    const updated = await db.collection(COLLECTIONS.VIRTUAL_WALLETS).findOneAndUpdate(
      { userId: uid, lockedBalance: { $gte: numAmount } },
      {
        $inc: {
          lockedBalance: -numAmount,
          totalCoins: -numAmount,
          lifetimeSpent: numAmount,
        },
        $set: { updatedAt: new Date() },
      },
      { ...opts, returnDocument: "after" }
    );

    if (!updated) {
      throw new Error("Locked balance mismatch during withdrawal approval.");
    }

    const txDoc = {
      txId: generateTxId("WP"),
      idempotencyKey,
      userId: uid,
      direction: "DEBIT",
      type: "WITHDRAWAL_PAID",
      coinBucket: "winningsBalance",
      amount: numAmount,
      balanceAfter: {
        depositBalance: updated.depositBalance || 0,
        winningsBalance: updated.winningsBalance || 0,
        availableCoins: updated.availableCoins || 0,
        promotionalCoins: updated.promotionalCoins || 0,
        lockedBalance: updated.lockedBalance || 0,
        totalCoins: updated.totalCoins || 0,
      },
      description: `Withdrawal Paid via UPI/Bank (Payout UTR: ${payoutUtr})`,
      referenceType: "withdrawalRequest",
      referenceId: String(requestId),
      metadata: { payoutUtr },
      immutable: true,
      createdAt: new Date(),
    };
    await db.collection(COLLECTIONS.VIRTUAL_TRANSACTIONS).insertOne(txDoc, opts);

    if (actor) {
      await logAuditEvent({
        actorId: actor._id,
        actorUsername: actor.username,
        actorRole: actor.role,
        action: "WITHDRAWAL_APPROVED",
        entityType: "withdrawalRequest",
        entityId: String(requestId),
        reason: `Paid ₹${numAmount} (UTR: ${payoutUtr})`,
        after: txDoc.balanceAfter,
      });
    }

    return { duplicated: false, wallet: serializeDoc(updated), transaction: serializeDoc(txDoc) };
  });
}

export async function refundRejectedWithdrawal({
  userId,
  amount,
  requestId,
  reason,
  actor = null,
}) {
  const numAmount = Math.round(Number(amount));
  return await withTransaction(async (db, session) => {
    const opts = session ? { session } : {};
    const uid = toObjectId(userId);
    const idempotencyKey = `withdraw_refund:${String(requestId)}`;
    const existing = await db
      .collection(COLLECTIONS.VIRTUAL_TRANSACTIONS)
      .findOne({ idempotencyKey }, opts);
    if (existing) {
      const w = await ensureVirtualWallet(uid, session);
      return { duplicated: true, wallet: serializeDoc(w), transaction: serializeDoc(existing) };
    }

    const updated = await db.collection(COLLECTIONS.VIRTUAL_WALLETS).findOneAndUpdate(
      { userId: uid, lockedBalance: { $gte: numAmount } },
      {
        $inc: {
          lockedBalance: -numAmount,
          winningsBalance: numAmount,
          availableCoins: numAmount,
        },
        $set: { updatedAt: new Date() },
      },
      { ...opts, returnDocument: "after" }
    );

    if (!updated) {
      throw new Error("Locked balance mismatch during withdrawal rejection refund.");
    }

    const txDoc = {
      txId: generateTxId("WR"),
      idempotencyKey,
      userId: uid,
      direction: "CREDIT",
      type: "WITHDRAWAL_REFUND",
      coinBucket: "winningsBalance",
      amount: numAmount,
      balanceAfter: {
        depositBalance: updated.depositBalance || 0,
        winningsBalance: updated.winningsBalance || 0,
        availableCoins: updated.availableCoins || 0,
        promotionalCoins: updated.promotionalCoins || 0,
        lockedBalance: updated.lockedBalance || 0,
        totalCoins: updated.totalCoins || 0,
      },
      description: `Withdrawal Rejected & Refunded to Winnings: ${reason}`,
      referenceType: "withdrawalRequest",
      referenceId: String(requestId),
      immutable: true,
      createdAt: new Date(),
    };
    await db.collection(COLLECTIONS.VIRTUAL_TRANSACTIONS).insertOne(txDoc, opts);

    if (actor) {
      await logAuditEvent({
        actorId: actor._id,
        actorUsername: actor.username,
        actorRole: actor.role,
        action: "WITHDRAWAL_REJECTED_REFUNDED",
        entityType: "withdrawalRequest",
        entityId: String(requestId),
        reason,
        after: txDoc.balanceAfter,
      });
    }

    return { duplicated: false, wallet: serializeDoc(updated), transaction: serializeDoc(txDoc) };
  });
}

/**
 * Credits DreamCoins loyalty points (earned from contest entries & quests).
 */
export async function creditDreamCoins({ userId, amount }) {
  const pts = Math.max(0, Math.round(Number(amount || 0)));
  if (pts <= 0) return null;
  const db = await getDb();
  const uid = toObjectId(userId);
  await ensureVirtualWallet(uid);
  const updated = await db.collection(COLLECTIONS.VIRTUAL_WALLETS).findOneAndUpdate(
    { userId: uid },
    { $inc: { dreamCoins: pts }, $set: { updatedAt: new Date() } },
    { returnDocument: "after" }
  );
  return serializeDoc(updated);
}

/**
 * Atomically deducts DreamCoins when redeeming Rewards Store passes.
 */
export async function spendDreamCoins({ userId, amount }) {
  const pts = Math.round(Number(amount || 0));
  if (!Number.isFinite(pts) || pts <= 0) {
    throw new Error("DreamCoins cost must be positive.");
  }
  const db = await getDb();
  const uid = toObjectId(userId);
  await ensureVirtualWallet(uid);
  const updated = await db.collection(COLLECTIONS.VIRTUAL_WALLETS).findOneAndUpdate(
    { userId: uid, dreamCoins: { $gte: pts } },
    { $inc: { dreamCoins: -pts }, $set: { updatedAt: new Date() } },
    { returnDocument: "after" }
  );
  if (!updated) {
    throw new Error("Insufficient DreamCoins balance to redeem this reward.");
  }
  return serializeDoc(updated);
}
