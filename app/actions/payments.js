"use server";

import { revalidatePath } from "next/cache";
import { ObjectId } from "mongodb";
import { getDb, toObjectId } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import { assertServerActionUser, assertServerActionAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/permissions";
import { getAppSettings } from "@/lib/utils/helpers";
import { checkRateLimit } from "@/lib/utils/rate-limit";
import {
  creditVirtualCoins,
  lockBalanceForWithdrawal,
  finalizeApprovedWithdrawal,
  refundRejectedWithdrawal,
} from "@/lib/wallet/ledger";
import { logAuditEvent } from "@/lib/utils/audit";
import { emitUserNotification } from "@/lib/realtime/emitter";

/**
 * User submits a Manual UPI Deposit Request with 12-digit UTR / Reference Number.
 * Unique index on `depositRequests.utrNumber` prevents duplicate UTR replay.
 */
export async function submitDepositRequestAction({
  amount,
  utrNumber,
  payerUpiId = "",
  note = "",
  promoCode = "",
}) {
  try {
    const user = await assertServerActionUser();
    const rl = checkRateLimit(`deposit:${user._id}`, 10, 10 * 60_000);
    if (!rl.allowed) {
      return { ok: false, error: `Too many deposit requests. Wait ${rl.retryAfterSec}s.` };
    }

    const settings = await getAppSettings();
    if (settings.depositsEnabled === false) {
      return { ok: false, error: "Deposits are temporarily paused by administrators." };
    }

    const numAmount = Math.round(Number(amount));
    const minDep = Number(settings.minDepositInr ?? 50);
    const maxDep = Number(settings.maxDepositInr ?? 50000);
    if (!Number.isFinite(numAmount) || numAmount < minDep || numAmount > maxDep) {
      return {
        ok: false,
        error: `Deposit amount must be between ₹${minDep.toLocaleString("en-IN")} and ₹${maxDep.toLocaleString("en-IN")}.`,
      };
    }

    const cleanUtr = String(utrNumber || "").trim().toUpperCase().replace(/\s+/g, "");
    if (!/^[A-Z0-9]{8,32}$/.test(cleanUtr)) {
      return {
        ok: false,
        error: "Enter a valid 8–32 character alphanumeric UTR / UPI Reference Number.",
      };
    }

    const db = await getDb();
    const uid = toObjectId(user._id);
    const now = new Date();

    const cleanPromo = String(promoCode || "").trim().toUpperCase();
    let bonusAmount = 0;
    if (cleanPromo) {
      const coupon = await db.collection(COLLECTIONS.COUPONS).findOne({
        code: cleanPromo,
        isActive: true,
        scope: { $in: ["DEPOSIT", "ALL"] },
      });
      if (!coupon || (coupon.expiresAt && new Date(coupon.expiresAt) < now)) {
        return { ok: false, error: `Deposit promo code "${cleanPromo}" is invalid or expired.` };
      }
      if (numAmount < Number(coupon.minAmount || 0)) {
        return { ok: false, error: `Promo ${cleanPromo} requires minimum ₹${coupon.minAmount} deposit.` };
      }
      bonusAmount =
        coupon.discountType === "PERCENT"
          ? Math.min(Math.floor((numAmount * Number(coupon.discountValue)) / 100), Number(coupon.maxDiscount || 500))
          : Math.min(Number(coupon.discountValue || 0), Number(coupon.maxDiscount || 500));
    }

    const doc = {
      userId: uid,
      username: user.username,
      displayName: user.displayName,
      amount: numAmount,
      promoCode: cleanPromo || "",
      bonusAmount,
      upiIdUsed: settings.upiId || "cricketmania@upi",
      merchantName: settings.upiMerchantName || "Cricket Mania",
      utrNumber: cleanUtr,
      payerUpiId: String(payerUpiId || "").trim().slice(0, 80),
      note: String(note || "").trim().slice(0, 200),
      status: "PENDING",
      adminNote: "",
      reviewedBy: null,
      reviewedAt: null,
      createdAt: now,
      updatedAt: now,
    };

    try {
      await db.collection(COLLECTIONS.DEPOSIT_REQUESTS).insertOne(doc);
    } catch (err) {
      if (err?.code === 11000) {
        return {
          ok: false,
          error: "This UTR / Transaction Reference has already been submitted.",
        };
      }
      throw err;
    }

    await db.collection(COLLECTIONS.NOTIFICATIONS).insertOne({
      userId: uid,
      category: "WALLET",
      title: `Deposit Request Received (₹${numAmount.toLocaleString("en-IN")})`,
      message: `UTR ${cleanUtr} is pending admin verification. Your balance will be credited once approved.`,
      link: "/deposit",
      isRead: false,
      createdAt: now,
    });

    revalidatePath("/deposit");
    revalidatePath("/wallet");
    revalidatePath("/admin/deposits");
    return {
      ok: true,
      message: `Deposit request of ₹${numAmount.toLocaleString("en-IN")} submitted! UTR ${cleanUtr} is under verification.`,
    };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to submit deposit request." };
  }
}

/**
 * User submits a Withdrawal Request (UPI or Bank Transfer).
 * Atomically locks withdrawable balance (`availableCoins` -> `lockedBalance`).
 */
export async function submitWithdrawalRequestAction({
  amount,
  payoutMethod = "UPI",
  upiId = "",
  accountHolder = "",
  bankName = "",
  accountNumber = "",
  ifscCode = "",
}) {
  try {
    const user = await assertServerActionUser();
    const rl = checkRateLimit(`withdraw:${user._id}`, 8, 10 * 60_000);
    if (!rl.allowed) {
      return { ok: false, error: `Too many withdrawal requests. Wait ${rl.retryAfterSec}s.` };
    }

    const settings = await getAppSettings();
    if (settings.withdrawalsEnabled === false) {
      return { ok: false, error: "Withdrawals are temporarily paused by administrators." };
    }
    if (user.withdrawalsFrozen) {
      return {
        ok: false,
        error: "Withdrawals are temporarily frozen on your account for compliance review. Please contact support.",
      };
    }

    const numAmount = Math.round(Number(amount));
    const minW = Number(settings.minWithdrawInr ?? 100);
    const maxW = Number(settings.maxWithdrawInr ?? 25000);
    if (!Number.isFinite(numAmount) || numAmount < minW || numAmount > maxW) {
      return {
        ok: false,
        error: `Withdrawal amount must be between ₹${minW.toLocaleString("en-IN")} and ₹${maxW.toLocaleString("en-IN")}.`,
      };
    }

    const method = payoutMethod === "BANK" ? "BANK" : "UPI";
    const cleanUpi = String(upiId || "").trim();
    const cleanHolder = String(accountHolder || "").trim();
    const cleanBank = String(bankName || "").trim();
    const cleanAcc = String(accountNumber || "").trim();
    const cleanIfsc = String(ifscCode || "").trim().toUpperCase();

    if (method === "UPI") {
      if (!/^[\w.-]{2,}@[\w.-]{2,}$/.test(cleanUpi)) {
        return { ok: false, error: "Enter a valid UPI ID (e.g., name@okaxis or 9876543210@ybl)." };
      }
    } else {
      if (cleanHolder.length < 2 || cleanBank.length < 2 || !/^\d{8,20}$/.test(cleanAcc) || !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(cleanIfsc)) {
        return {
          ok: false,
          error: "Enter valid Account Holder, Bank Name, 8–20 digit Account Number, and 11-char IFSC code.",
        };
      }
    }

    const db = await getDb();
    const uid = toObjectId(user._id);

    if (settings.requireKycForWithdrawal) {
      const kyc = await db.collection(COLLECTIONS.KYC_REQUESTS).findOne({ userId: uid });
      if (!kyc || kyc.status !== "APPROVED") {
        return {
          ok: false,
          error: "Complete & get your PAN / Bank KYC verified (/kyc) before withdrawing winnings.",
        };
      }
    }

    const reqId = new ObjectId();
    const now = new Date();

    // Atomically lock withdrawable funds first
    await lockBalanceForWithdrawal({
      userId: uid,
      amount: numAmount,
      requestId: reqId.toString(),
      description: `Withdrawal requested via ${method} (₹${numAmount})`,
    });

    await db.collection(COLLECTIONS.WITHDRAWAL_REQUESTS).insertOne({
      _id: reqId,
      userId: uid,
      username: user.username,
      displayName: user.displayName,
      amount: numAmount,
      payoutMethod: method,
      upiId: method === "UPI" ? cleanUpi : "",
      accountHolder: cleanHolder || user.displayName,
      bankName: method === "BANK" ? cleanBank : "",
      accountNumber: method === "BANK" ? cleanAcc : "",
      ifscCode: method === "BANK" ? cleanIfsc : "",
      status: "PENDING",
      payoutUtr: "",
      adminNote: "",
      reviewedBy: null,
      reviewedAt: null,
      createdAt: now,
      updatedAt: now,
    });

    await db.collection(COLLECTIONS.NOTIFICATIONS).insertOne({
      userId: uid,
      category: "WALLET",
      title: `Withdrawal Request Locked (₹${numAmount.toLocaleString("en-IN")})`,
      message: `Your ₹${numAmount.toLocaleString("en-IN")} ${method} withdrawal is pending payout approval.`,
      link: "/withdraw",
      isRead: false,
      createdAt: now,
    });

    revalidatePath("/withdraw");
    revalidatePath("/wallet");
    revalidatePath("/transactions");
    revalidatePath("/admin/withdrawals");
    return {
      ok: true,
      message: `Withdrawal request of ₹${numAmount.toLocaleString("en-IN")} submitted! Amount locked until payout.`,
    };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to submit withdrawal request." };
  }
}

/**
 * Admin approves or rejects a pending Manual UPI Deposit Request.
 * Uses atomic PENDING guard to prevent double-crediting.
 */
export async function adminReviewDepositAction({ requestId, decision, adminNote = "" }) {
  try {
    const admin = await assertServerActionAdmin(PERMISSIONS.WALLET_ADJUST);
    if (!["APPROVED", "REJECTED"].includes(decision)) {
      return { ok: false, error: "Invalid decision." };
    }
    if (decision === "REJECTED" && String(adminNote || "").trim().length < 4) {
      return { ok: false, error: "Provide a rejection reason (min 4 characters)." };
    }

    const db = await getDb();
    const rid = toObjectId(requestId);
    if (!rid) return { ok: false, error: "Invalid request ID." };

    const now = new Date();
    const updated = await db.collection(COLLECTIONS.DEPOSIT_REQUESTS).findOneAndUpdate(
      { _id: rid, status: "PENDING" },
      {
        $set: {
          status: decision,
          adminNote: String(adminNote || "").trim(),
          reviewedBy: admin.username,
          reviewedAt: now,
          updatedAt: now,
        },
      },
      { returnDocument: "after" }
    );

    if (!updated) {
      return { ok: false, error: "Deposit request not found or already processed." };
    }

    if (decision === "APPROVED") {
      await creditVirtualCoins({
        userId: updated.userId,
        amount: updated.amount,
        coinBucket: "depositBalance",
        type: "UPI_DEPOSIT",
        description: `UPI Deposit Approved (UTR: ${updated.utrNumber})`,
        idempotencyKey: `deposit_approve:${rid.toString()}`,
        referenceType: "depositRequest",
        referenceId: rid.toString(),
        metadata: { utrNumber: updated.utrNumber },
        actor: admin,
      });

      if (Number(updated.bonusAmount || 0) > 0) {
        await creditVirtualCoins({
          userId: updated.userId,
          amount: Number(updated.bonusAmount),
          coinBucket: "promotionalCoins",
          type: "DEPOSIT_PROMO_BONUS",
          description: `Deposit Promo Bonus (${updated.promoCode})`,
          idempotencyKey: `deposit_promo:${rid.toString()}`,
          referenceType: "depositRequest",
          referenceId: rid.toString(),
          metadata: { promoCode: updated.promoCode },
          actor: admin,
        });
      }

      const notif = {
        userId: updated.userId,
        category: "WALLET",
        title: `₹${updated.amount.toLocaleString("en-IN")} Deposit Approved!`,
        message: `UTR ${updated.utrNumber} verified. ₹${updated.amount.toLocaleString("en-IN")} added to Unutilized Deposit${
          updated.bonusAmount > 0 ? ` + ₹${updated.bonusAmount} Cash Bonus (${updated.promoCode})` : ""
        }.`,
        link: "/wallet",
        isRead: false,
        createdAt: now,
      };
      await db.collection(COLLECTIONS.NOTIFICATIONS).insertOne(notif);
      emitUserNotification(updated.userId.toString(), notif);
    } else {
      await logAuditEvent({
        actorId: admin._id,
        actorUsername: admin.username,
        actorRole: admin.role,
        action: "DEPOSIT_REJECTED",
        entityType: "depositRequest",
        entityId: rid.toString(),
        reason: adminNote,
        after: { amount: updated.amount, utrNumber: updated.utrNumber },
      });

      const notif = {
        userId: updated.userId,
        category: "WALLET",
        title: `Deposit Request Rejected (₹${updated.amount.toLocaleString("en-IN")})`,
        message: `UTR ${updated.utrNumber} was rejected: ${adminNote}`,
        link: "/deposit",
        isRead: false,
        createdAt: now,
      };
      await db.collection(COLLECTIONS.NOTIFICATIONS).insertOne(notif);
      emitUserNotification(updated.userId.toString(), notif);
    }

    revalidatePath("/admin/deposits");
    revalidatePath("/admin/wallet");
    revalidatePath("/admin/transactions");
    revalidatePath("/deposit");
    revalidatePath("/wallet");
    return {
      ok: true,
      message:
        decision === "APPROVED"
          ? `Approved ₹${updated.amount.toLocaleString("en-IN")} for @${updated.username} (UTR: ${updated.utrNumber}).`
          : `Rejected deposit request for @${updated.username}.`,
    };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to process deposit review." };
  }
}

/**
 * Admin approves (with Payout UTR) or rejects (instant atomic refund) a pending Withdrawal Request.
 */
export async function adminReviewWithdrawalAction({
  requestId,
  decision,
  payoutUtr = "",
  adminNote = "",
}) {
  try {
    const admin = await assertServerActionAdmin(PERMISSIONS.WALLET_ADJUST);
    if (!["APPROVED", "REJECTED"].includes(decision)) {
      return { ok: false, error: "Invalid decision." };
    }

    const cleanPayoutUtr = String(payoutUtr || "").trim().toUpperCase();
    const cleanNote = String(adminNote || "").trim();

    if (decision === "APPROVED" && cleanPayoutUtr.length < 6) {
      return { ok: false, error: "Enter Payout UTR / Reference Number (min 6 characters) to approve." };
    }
    if (decision === "REJECTED" && cleanNote.length < 4) {
      return { ok: false, error: "Provide a rejection reason (min 4 characters)." };
    }

    const db = await getDb();
    const rid = toObjectId(requestId);
    if (!rid) return { ok: false, error: "Invalid request ID." };

    const now = new Date();
    const updated = await db.collection(COLLECTIONS.WITHDRAWAL_REQUESTS).findOneAndUpdate(
      { _id: rid, status: "PENDING" },
      {
        $set: {
          status: decision,
          payoutUtr: decision === "APPROVED" ? cleanPayoutUtr : "",
          adminNote: cleanNote,
          reviewedBy: admin.username,
          reviewedAt: now,
          updatedAt: now,
        },
      },
      { returnDocument: "after" }
    );

    if (!updated) {
      return { ok: false, error: "Withdrawal request not found or already processed." };
    }

    if (decision === "APPROVED") {
      await finalizeApprovedWithdrawal({
        userId: updated.userId,
        amount: updated.amount,
        requestId: rid.toString(),
        payoutUtr: cleanPayoutUtr,
        actor: admin,
      });

      const notif = {
        userId: updated.userId,
        category: "WALLET",
        title: `₹${updated.amount.toLocaleString("en-IN")} Withdrawal Paid!`,
        message: `Your ${updated.payoutMethod} payout of ₹${updated.amount.toLocaleString("en-IN")} succeeded. Payout UTR: ${cleanPayoutUtr}`,
        link: "/withdraw",
        isRead: false,
        createdAt: now,
      };
      await db.collection(COLLECTIONS.NOTIFICATIONS).insertOne(notif);
      emitUserNotification(updated.userId.toString(), notif);
    } else {
      await refundRejectedWithdrawal({
        userId: updated.userId,
        amount: updated.amount,
        requestId: rid.toString(),
        reason: cleanNote,
        actor: admin,
      });

      const notif = {
        userId: updated.userId,
        category: "WALLET",
        title: `Withdrawal Rejected — ₹${updated.amount.toLocaleString("en-IN")} Refunded`,
        message: `Reason: ${cleanNote}. Full amount has been refunded to your withdrawable balance.`,
        link: "/wallet",
        isRead: false,
        createdAt: now,
      };
      await db.collection(COLLECTIONS.NOTIFICATIONS).insertOne(notif);
      emitUserNotification(updated.userId.toString(), notif);
    }

    revalidatePath("/admin/withdrawals");
    revalidatePath("/admin/wallet");
    revalidatePath("/admin/transactions");
    revalidatePath("/withdraw");
    revalidatePath("/wallet");
    return {
      ok: true,
      message:
        decision === "APPROVED"
          ? `Marked ₹${updated.amount.toLocaleString("en-IN")} paid to @${updated.username} (UTR: ${cleanPayoutUtr}).`
          : `Rejected withdrawal and refunded ₹${updated.amount.toLocaleString("en-IN")} to @${updated.username}.`,
    };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to review withdrawal." };
  }
}

/**
 * User submits Dream11-style KYC (Mobile, Email, PAN Card, Bank/UPI details).
 */
export async function submitKycAction({
  fullName,
  panNumber,
  dob,
  mobile = "",
  upiId = "",
  bankName = "",
  accountNumber = "",
  ifscCode = "",
}) {
  try {
    const user = await assertServerActionUser();
    const cleanName = String(fullName || "").trim();
    const cleanPan = String(panNumber || "").trim().toUpperCase();
    const cleanDob = String(dob || "").trim();
    const cleanMobile = String(mobile || user.mobile || "").trim();
    const cleanUpi = String(upiId || "").trim();
    const cleanBank = String(bankName || "").trim();
    const cleanAcc = String(accountNumber || "").trim();
    const cleanIfsc = String(ifscCode || "").trim().toUpperCase();

    if (cleanName.length < 3) return { ok: false, error: "Enter your full name as printed on PAN Card." };
    if (!/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(cleanPan)) {
      return { ok: false, error: "Enter a valid 10-character PAN number (e.g., ABCDE1234F)." };
    }
    if (!cleanDob) return { ok: false, error: "Enter your Date of Birth." };
    if (!cleanUpi && (!cleanAcc || !cleanIfsc)) {
      return { ok: false, error: "Provide either a verified UPI ID or Bank Account + IFSC details." };
    }
    if (cleanIfsc && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(cleanIfsc)) {
      return { ok: false, error: "Enter a valid 11-character IFSC code (e.g., SBIN0001234)." };
    }

    const db = await getDb();
    const uid = toObjectId(user._id);
    const existing = await db.collection(COLLECTIONS.KYC_REQUESTS).findOne({ userId: uid });
    if (existing?.status === "APPROVED") {
      return { ok: false, error: "Your KYC is already verified and locked." };
    }

    const now = new Date();
    await db.collection(COLLECTIONS.KYC_REQUESTS).updateOne(
      { userId: uid },
      {
        $set: {
          userId: uid,
          username: user.username,
          email: user.email,
          mobile: cleanMobile,
          fullName: cleanName,
          panNumber: cleanPan,
          dob: cleanDob,
          upiId: cleanUpi,
          bankName: cleanBank,
          accountNumber: cleanAcc,
          ifscCode: cleanIfsc,
          status: "PENDING",
          adminNote: "",
          reviewedBy: null,
          reviewedAt: null,
          updatedAt: now,
        },
        $setOnInsert: { createdAt: now },
      },
      { upsert: true }
    );

    if (cleanMobile && cleanMobile !== user.mobile) {
      await db.collection(COLLECTIONS.USERS).updateOne(
        { _id: uid },
        { $set: { mobile: cleanMobile, updatedAt: now } }
      );
    }

    revalidatePath("/kyc");
    revalidatePath("/withdraw");
    revalidatePath("/wallet");
    revalidatePath("/admin/kyc");
    return {
      ok: true,
      message: "KYC submitted successfully! Verification is pending admin review.",
    };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to submit KYC." };
  }
}

/**
 * Admin approves or rejects a user's KYC verification request.
 */
export async function adminReviewKycAction({ kycId, decision, adminNote = "" }) {
  try {
    const admin = await assertServerActionAdmin(PERMISSIONS.USERS_MANAGE);
    if (!["APPROVED", "REJECTED"].includes(decision)) {
      return { ok: false, error: "Invalid KYC decision." };
    }
    if (decision === "REJECTED" && String(adminNote || "").trim().length < 4) {
      return { ok: false, error: "Enter a rejection reason (min 4 characters)." };
    }

    const db = await getDb();
    const kid = toObjectId(kycId);
    if (!kid) return { ok: false, error: "Invalid KYC ID." };

    const now = new Date();
    const updated = await db.collection(COLLECTIONS.KYC_REQUESTS).findOneAndUpdate(
      { _id: kid },
      {
        $set: {
          status: decision,
          adminNote: String(adminNote || "").trim(),
          reviewedBy: admin.username,
          reviewedAt: now,
          updatedAt: now,
        },
      },
      { returnDocument: "after" }
    );
    if (!updated) return { ok: false, error: "KYC request not found." };

    await db.collection(COLLECTIONS.USERS).updateOne(
      { _id: updated.userId },
      { $set: { kycStatus: decision, updatedAt: now } }
    );

    await logAuditEvent({
      actorId: admin._id,
      actorUsername: admin.username,
      actorRole: admin.role,
      action: `KYC_${decision}`,
      entityType: "kycRequest",
      entityId: kid.toString(),
      reason: adminNote || `KYC ${decision}`,
      after: { username: updated.username, panNumber: updated.panNumber, status: decision },
    });

    const notif = {
      userId: updated.userId,
      category: "ACCOUNT",
      title: decision === "APPROVED" ? "KYC Verified!" : "KYC Rejected",
      message:
        decision === "APPROVED"
          ? "Your PAN & Bank/UPI KYC is now verified. Instant winnings withdrawals are unlocked!"
          : `Your KYC was rejected: ${adminNote}. Please update and resubmit.`,
      link: "/kyc",
      isRead: false,
      createdAt: now,
    };
    await db.collection(COLLECTIONS.NOTIFICATIONS).insertOne(notif);
    emitUserNotification(updated.userId.toString(), notif);

    revalidatePath("/admin/kyc");
    revalidatePath("/kyc");
    revalidatePath("/withdraw");
    revalidatePath("/wallet");
    return {
      ok: true,
      message: `KYC ${decision.toLowerCase()} for @${updated.username}.`,
    };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to review KYC." };
  }
}
