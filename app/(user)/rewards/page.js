import { requireUser } from "@/lib/auth";
import { getDb, toObjectId, serializeDoc } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import { getWalletSummary } from "@/lib/wallet/ledger";
import { REWARD_STORE_CATALOG } from "@/lib/rewards-catalog";
import { computeChampionsClubTier } from "@/models/index";
import RewardsClient from "@/components/rewards/RewardsClient";
import ChampionsClubCard from "@/components/rewards/ChampionsClubCard";

export const dynamic = "force-dynamic";

export default async function RewardsPage() {
  const user = await requireUser();
  const db = await getDb();
  const uid = toObjectId(user._id);
  const now = new Date();

  const [wallet, myCoupons, activePromos, entriesCount] = await Promise.all([
    getWalletSummary(user._id),
    db
      .collection(COLLECTIONS.USER_COUPONS)
      .find({ userId: uid })
      .sort({ createdAt: -1 })
      .limit(30)
      .toArray(),
    db
      .collection(COLLECTIONS.COUPONS)
      .find({ isActive: true, $or: [{ expiresAt: { $gt: now } }, { expiresAt: null }] })
      .sort({ createdAt: -1 })
      .limit(12)
      .toArray(),
    db.collection(COLLECTIONS.CONTEST_ENTRIES).countDocuments({ userId: uid, status: { $ne: "CANCELLED" } }),
  ]);

  const club = computeChampionsClubTier({
    entriesCount,
    lifetimeSpent: wallet?.lifetimeSpent || 0,
    dreamCoins: wallet?.dreamCoins || 0,
  });

  return (
    <div className="space-y-6">
      <ChampionsClubCard club={club} />
      <RewardsClient
        dreamCoins={Number(wallet?.dreamCoins || 0)}
        catalog={REWARD_STORE_CATALOG}
        myCoupons={serializeDoc(myCoupons)}
        activePromos={serializeDoc(activePromos)}
      />
    </div>
  );
}
