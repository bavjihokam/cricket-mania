"use server";

import { revalidatePath } from "next/cache";
import { getDb, toObjectId } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import { assertServerActionUser } from "@/lib/auth";
import { creditVirtualCoins } from "@/lib/wallet/ledger";
import { getAppSettings } from "@/lib/utils/helpers";
import { DAILY_QUESTS } from "@/models/index";

export async function claimDailyPracticeRewardAction() {
  try {
    const user = await assertServerActionUser();
    const settings = await getAppSettings();
    const reward = Number(settings.dailyPracticeRewardCoins ?? 50);
    const today = new Date().toISOString().slice(0, 10);
    const key = `daily_practice:${user._id}:${today}`;

    const res = await creditVirtualCoins({
      userId: user._id,
      amount: reward,
      coinBucket: "promotionalCoins",
      type: "PRACTICE_REWARD",
      description: `Daily Check-In Cash Bonus (${today})`,
      idempotencyKey: key,
    });

    if (res.duplicated) {
      return {
        ok: false,
        error: "You have already claimed today's daily check-in Cash Bonus. Come back tomorrow!",
      };
    }

    const db = await getDb();
    await db.collection(COLLECTIONS.NOTIFICATIONS).insertOne({
      userId: toObjectId(user._id),
      category: "REWARD",
      title: `+₹${reward} Cash Bonus Claimed!`,
      message: "Your daily check-in Cash Bonus has been credited to your wallet.",
      link: "/wallet",
      isRead: false,
      createdAt: new Date(),
    });

    revalidatePath("/wallet");
    revalidatePath("/transactions");
    revalidatePath("/home");
    return {
      ok: true,
      amount: reward,
      message: `Credited +₹${reward} Cash Bonus to your wallet!`,
    };
  } catch (err) {
    return { ok: false, error: err?.message || "Unable to claim daily reward." };
  }
}

export async function markNotificationReadAction(notificationId) {
  try {
    const user = await assertServerActionUser();
    const db = await getDb();
    const nid = toObjectId(notificationId);
    if (!nid) return { ok: false, error: "Invalid notification ID." };
    await db.collection(COLLECTIONS.NOTIFICATIONS).updateOne(
      { _id: nid, userId: toObjectId(user._id) },
      { $set: { isRead: true, readAt: new Date() } }
    );
    revalidatePath("/notifications");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err?.message || "Update failed." };
  }
}

export async function markAllNotificationsReadAction() {
  try {
    const user = await assertServerActionUser();
    const db = await getDb();
    await db.collection(COLLECTIONS.NOTIFICATIONS).updateMany(
      { userId: toObjectId(user._id), isRead: false },
      { $set: { isRead: true, readAt: new Date() } }
    );
    revalidatePath("/notifications");
    revalidatePath("/home");
    return { ok: true, message: "All notifications marked as read." };
  } catch (err) {
    return { ok: false, error: err?.message || "Update failed." };
  }
}

/**
 * Verifies & claims a Daily Virtual Coin Quest idempotently on the server.
 */
export async function claimDailyQuestAction(questKey) {
  try {
    const user = await assertServerActionUser();
    const quest = DAILY_QUESTS.find((q) => q.key === questKey);
    if (!quest) return { ok: false, error: "Invalid quest." };

    const db = await getDb();
    const uid = toObjectId(user._id);
    const today = new Date().toISOString().slice(0, 10);
    const startOfToday = new Date(`${today}T00:00:00.000Z`);

    // Server-side verification of quest completion
    if (questKey === "create_team") {
      const n = await db.collection(COLLECTIONS.FANTASY_TEAMS).countDocuments({
        userId: uid,
        updatedAt: { $gte: startOfToday },
      });
      if (n < 1) return { ok: false, error: "Create or update at least 1 Fantasy Team today first!" };
    } else if (questKey === "join_contest") {
      const n = await db.collection(COLLECTIONS.CONTEST_ENTRIES).countDocuments({
        userId: uid,
        createdAt: { $gte: startOfToday },
        status: { $ne: "CANCELLED" },
      });
      if (n < 1) return { ok: false, error: "Join at least 1 contest today first!" };
    } else if (questKey === "multi_team") {
      const n = await db.collection(COLLECTIONS.FANTASY_TEAMS).countDocuments({ userId: uid });
      if (n < 2) return { ok: false, error: "Build at least 2 Fantasy Teams on your account first!" };
    }

    const idemKey = `daily_quest:${questKey}:${user._id}:${today}`;
    const res = await creditVirtualCoins({
      userId: uid,
      amount: quest.rewardCoins,
      coinBucket: "promotionalCoins",
      type: "PRACTICE_REWARD",
      description: `Quest Cash Bonus: ${quest.title} (${today})`,
      idempotencyKey: idemKey,
    });

    if (res.duplicated) {
      return { ok: false, error: "You already claimed this quest today!" };
    }

    await db.collection(COLLECTIONS.NOTIFICATIONS).insertOne({
      userId: uid,
      category: "REWARD",
      title: `Quest Complete: +₹${quest.rewardCoins} Bonus!`,
      message: `Completed "${quest.title}" and earned ₹${quest.rewardCoins} Cash Bonus.`,
      link: "/wallet",
      isRead: false,
      createdAt: new Date(),
    });

    revalidatePath("/wallet");
    revalidatePath("/profile");
    revalidatePath("/home");
    return { ok: true, message: `+₹${quest.rewardCoins} Cash Bonus credited for "${quest.title}"!` };
  } catch (err) {
    return { ok: false, error: err?.message || "Unable to claim quest reward." };
  }
}

