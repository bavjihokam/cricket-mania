import { requireUser } from "@/lib/auth";
import { getDb, toObjectId, serializeDoc } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import { ensureVirtualWallet } from "@/lib/wallet/ledger";
import { getAppSettings } from "@/lib/utils/helpers";
import WithdrawClient from "@/components/wallet/WithdrawClient";

export const dynamic = "force-dynamic";

export default async function WithdrawPage() {
  const user = await requireUser();
  const db = await getDb();
  const uid = toObjectId(user._id);

  const [wallet, settings, history] = await Promise.all([
    ensureVirtualWallet(uid),
    getAppSettings(),
    db
      .collection(COLLECTIONS.WITHDRAWAL_REQUESTS)
      .find({ userId: uid })
      .sort({ createdAt: -1 })
      .limit(30)
      .toArray(),
  ]);

  return (
    <WithdrawClient
      wallet={serializeDoc(wallet)}
      settings={settings}
      history={serializeDoc(history)}
    />
  );
}
