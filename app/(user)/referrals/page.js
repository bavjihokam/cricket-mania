import { requireUser } from "@/lib/auth";
import { getDb, toObjectId, serializeDoc } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import { getAppSettings } from "@/lib/utils/helpers";
import ReferralsClient from "@/components/profile/ReferralsClient";

export const dynamic = "force-dynamic";

export default async function ReferralsPage() {
  const user = await requireUser();
  const db = await getDb();
  const [referrals, settings] = await Promise.all([
    db
      .collection(COLLECTIONS.REFERRALS)
      .find({ referrerId: toObjectId(user._id) })
      .sort({ createdAt: -1 })
      .toArray(),
    getAppSettings(),
  ]);

  return (
    <ReferralsClient
      referralCode={user.referralCode}
      appUrl={process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}
      referrals={serializeDoc(referrals)}
      rewardReferrer={settings.referralRewardReferrer ?? 150}
      rewardReferee={settings.referralRewardReferee ?? 100}
    />
  );
}
