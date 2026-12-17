import { requireUser } from "@/lib/auth";
import { getDb, toObjectId, serializeDoc } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import KycClient from "@/components/wallet/KycClient";

export const dynamic = "force-dynamic";

export default async function KycPage() {
  const user = await requireUser();
  const db = await getDb();
  const kyc = await db
    .collection(COLLECTIONS.KYC_REQUESTS)
    .findOne({ userId: toObjectId(user._id) });

  return <KycClient user={user} kyc={serializeDoc(kyc)} />;
}
