import { requireUser } from "@/lib/auth";
import { getDb, toObjectId, serializeDoc } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import { ensureVirtualWallet } from "@/lib/wallet/ledger";
import { getAppSettings } from "@/lib/utils/helpers";
import { DAILY_QUESTS } from "@/models/index";
import WalletClient from "@/components/wallet/WalletClient";
import DailyQuestsCard from "@/components/profile/DailyQuestsCard";

export const dynamic = "force-dynamic";

export default async function WalletPage() {
  const user = await requireUser();
  const db = await getDb();
  const uid = toObjectId(user._id);
  const today = new Date().toISOString().slice(0, 10);
  const startOfToday = new Date(`${today}T00:00:00.000Z`);

  const [wallet, recentTx, settings, todayClaim, kycDoc, teamsToday, entriesToday, teamsTotal, claimedTxs] =
    await Promise.all([
      ensureVirtualWallet(uid),
      db
        .collection(COLLECTIONS.VIRTUAL_TRANSACTIONS)
        .find({ userId: uid })
        .sort({ createdAt: -1 })
        .limit(10)
        .toArray(),
      getAppSettings(),
      db.collection(COLLECTIONS.VIRTUAL_TRANSACTIONS).findOne({
        idempotencyKey: `daily_practice:${user._id}:${today}`,
      }),
      db.collection(COLLECTIONS.KYC_REQUESTS).findOne({ userId: uid }),
      db.collection(COLLECTIONS.FANTASY_TEAMS).countDocuments({ userId: uid, updatedAt: { $gte: startOfToday } }),
      db.collection(COLLECTIONS.CONTEST_ENTRIES).countDocuments({ userId: uid, createdAt: { $gte: startOfToday }, status: { $ne: "CANCELLED" } }),
      db.collection(COLLECTIONS.FANTASY_TEAMS).countDocuments({ userId: uid }),
      db.collection(COLLECTIONS.VIRTUAL_TRANSACTIONS).find({
        userId: uid,
        idempotencyKey: { $in: DAILY_QUESTS.map((q) => `daily_quest:${q.key}:${user._id}:${today}`) },
      }).toArray(),
    ]);

  const claimedKeys = new Set(claimedTxs.map((t) => t.idempotencyKey));
  const quests = DAILY_QUESTS.map((q) => {
    let eligible = true;
    if (q.key === "create_team") eligible = teamsToday >= 1;
    if (q.key === "join_contest") eligible = entriesToday >= 1;
    if (q.key === "multi_team") eligible = teamsTotal >= 2;
    return {
      ...q,
      eligible,
      claimed: claimedKeys.has(`daily_quest:${q.key}:${user._id}:${today}`),
    };
  });

  return (
    <div className="space-y-5">
      <WalletClient
        wallet={serializeDoc(wallet)}
        recentTx={serializeDoc(recentTx)}
        kycStatus={kycDoc?.status || "NOT_SUBMITTED"}
        dailyRewardCoins={settings.dailyPracticeRewardCoins ?? 50}
        claimedToday={Boolean(todayClaim)}
      />
      <DailyQuestsCard quests={quests} />
    </div>
  );
}
