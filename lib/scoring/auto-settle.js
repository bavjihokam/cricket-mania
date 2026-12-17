import { getDb } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import { creditVirtualCoins } from "@/lib/wallet/ledger";
import { recalculateMatchScores } from "@/lib/scoring/recalculator";
import { buildPrizeDistribution, getPrizeForRank } from "@/models/index";
import { emitMatchUpdate, emitUserNotification } from "@/lib/realtime/emitter";
import { logAuditEvent } from "@/lib/utils/audit";

/**
 * Automatically cancels & refunds unfilled non-guaranteed, non-flexible contests
 * (e.g., unfilled 1v1 Head-to-Head) once the match starts or passes deadline.
 */
export async function autoRefundUnfilledContests() {
  const db = await getDb();
  const now = new Date();

  const startedMatches = await db
    .collection(COLLECTIONS.MATCHES)
    .find({
      $or: [{ status: "LIVE" }, { status: "UPCOMING", deadlineAt: { $lte: now } }],
    })
    .toArray();

  let cancelledContests = 0;
  let refundedEntries = 0;

  for (const match of startedMatches) {
    const openContests = await db
      .collection(COLLECTIONS.CONTESTS)
      .find({
        matchId: match._id,
        status: "OPEN",
        inningsMode: { $ne: "SECOND_INNINGS" },
        guaranteed: { $ne: true },
        isFlexible: { $ne: true },
      })
      .toArray();

    for (const contest of openContests) {
      const joined = Number(contest.joinedCount || 0);
      const maxP = Number(contest.maxParticipants || 2);
      if (joined >= maxP) continue;

      await db.collection(COLLECTIONS.CONTESTS).updateOne(
        { _id: contest._id, status: "OPEN" },
        { $set: { status: "CANCELLED", cancelReason: "Unfilled at match deadline", updatedAt: now } }
      );
      cancelledContests++;

      const entries = await db
        .collection(COLLECTIONS.CONTEST_ENTRIES)
        .find({ contestId: contest._id, status: { $ne: "CANCELLED" } })
        .toArray();

      for (const entry of entries) {
        if (Number(entry.entryCoinsPaid || 0) > 0) {
          await creditVirtualCoins({
            userId: entry.userId,
            amount: entry.entryCoinsPaid,
            coinBucket: "depositBalance",
            type: "CONTEST_REFUND",
            description: `Auto-refund for unfilled contest "${contest.name}"`,
            idempotencyKey: `autorefund:${contest._id.toString()}:${entry._id.toString()}`,
            referenceType: "contest",
            referenceId: contest._id.toString(),
          });
          refundedEntries++;

          const notif = {
            userId: entry.userId,
            category: "WALLET",
            title: `Unfilled Contest Refunded (₹${entry.entryCoinsPaid})`,
            message: `"${contest.name}" did not fill before deadline. ₹${entry.entryCoinsPaid} has been refunded.`,
            link: "/wallet",
            isRead: false,
            createdAt: now,
          };
          await db.collection(COLLECTIONS.NOTIFICATIONS).insertOne(notif);
          emitUserNotification(entry.userId.toString(), notif);
        }

        await db.collection(COLLECTIONS.CONTEST_ENTRIES).updateOne(
          { _id: entry._id },
          { $set: { status: "CANCELLED", updatedAt: now } }
        );
      }
    }
  }

  return { cancelledContests, refundedEntries };
}

/**
 * Automatically finalizes & settles COMPLETED official API matches that have
 * scored playerPoints and active contests (supports Flexible proportional prize scaling).
 */
export async function autoFinalizeCompletedMatches() {
  const db = await getDb();
  const now = new Date();

  const pendingCompleted = await db
    .collection(COLLECTIONS.MATCHES)
    .find({
      dataSource: "SPORTS_API",
      status: "COMPLETED",
      isFinalized: { $ne: true },
      manualSyncLocked: { $ne: true },
    })
    .limit(5)
    .toArray();

  let finalizedMatches = 0;
  let totalWinners = 0;
  let totalPaid = 0;

  for (const match of pendingCompleted) {
    const scoredCount = await db
      .collection(COLLECTIONS.PLAYER_POINTS)
      .countDocuments({ matchId: match._id });
    if (scoredCount === 0) continue; // Only auto-settle if verified player points exist

    await recalculateMatchScores(match._id.toString());

    const contests = await db
      .collection(COLLECTIONS.CONTESTS)
      .find({ matchId: match._id, status: { $nin: ["CANCELLED", "COMPLETED"] } })
      .toArray();

    for (const contest of contests) {
      const lbRows = await db
        .collection(COLLECTIONS.LEADERBOARDS)
        .find({ contestId: contest._id })
        .sort({ rank: 1 })
        .toArray();

      let effectiveDist = contest.prizeDistribution;
      if (contest.isFlexible && lbRows.length > 0 && lbRows.length < Number(contest.maxParticipants || 1)) {
        const ratio = lbRows.length / Number(contest.maxParticipants || 1);
        const scaledPool = Math.round(Number(contest.prizePoolCoins || 0) * ratio);
        const scaledWinners = Math.max(1, Math.min(lbRows.length, Math.round(Number(contest.winnerCount || 1) * ratio)));
        effectiveDist = buildPrizeDistribution(scaledPool, scaledWinners);
      }

      for (const row of lbRows) {
        const prize = getPrizeForRank(effectiveDist, row.rank);
        if (prize > 0) {
          const res = await creditVirtualCoins({
            userId: row.userId,
            amount: prize,
            coinBucket: "winningsBalance",
            type: "CONTEST_REWARD",
            description: `Auto-settled Rank #${row.rank} winnings in "${contest.name}"`,
            idempotencyKey: `prize:${contest._id.toString()}:${row.entryId.toString()}`,
            referenceType: "contest",
            referenceId: contest._id.toString(),
          });
          if (!res.duplicated) {
            totalWinners++;
            totalPaid += prize;
          }
        }
        await db.collection(COLLECTIONS.CONTEST_ENTRIES).updateOne(
          { _id: row.entryId },
          { $set: { status: "SETTLED", prizeWonCoins: prize, updatedAt: now } }
        );
      }

      await db.collection(COLLECTIONS.CONTESTS).updateOne(
        { _id: contest._id },
        { $set: { status: "COMPLETED", finalizedAt: now, updatedAt: now } }
      );
    }

    await db.collection(COLLECTIONS.MATCHES).updateOne(
      { _id: match._id },
      { $set: { isFinalized: true, finalizedAt: now, finalizedBy: "auto-settle", updatedAt: now } }
    );
    emitMatchUpdate(match._id.toString(), { status: "COMPLETED", isFinalized: true });
    await logAuditEvent({
      actorId: "system",
      actorUsername: "auto-settle",
      actorRole: "SYSTEM",
      action: "MATCH_AUTO_FINALIZED",
      entityType: "match",
      entityId: match._id.toString(),
      reason: "Automatic settlement of completed official match",
    });
    finalizedMatches++;
  }

  return { finalizedMatches, totalWinners, totalPaid };
}

export async function runAutoLifecycleTasks() {
  const [refunds, settlements] = await Promise.all([
    autoRefundUnfilledContests(),
    autoFinalizeCompletedMatches(),
  ]);
  return { refunds, settlements };
}
