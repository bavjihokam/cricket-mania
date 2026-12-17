import QRCode from "qrcode";
import { requireUser } from "@/lib/auth";
import { getDb, toObjectId, serializeDoc } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import { getAppSettings } from "@/lib/utils/helpers";
import DepositClient from "@/components/wallet/DepositClient";

export const dynamic = "force-dynamic";

export default async function DepositPage() {
  const user = await requireUser();
  const db = await getDb();
  const [settings, history] = await Promise.all([
    getAppSettings(),
    db
      .collection(COLLECTIONS.DEPOSIT_REQUESTS)
      .find({ userId: toObjectId(user._id) })
      .sort({ createdAt: -1 })
      .limit(30)
      .toArray(),
  ]);

  const upiId = (settings.upiId || "cricketmania@upi").trim();
  const merchantName = (settings.upiMerchantName || "Cricket Mania").trim();
  const defaultAmount = 500;
  const upiUri = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(
    merchantName
  )}&am=${defaultAmount}&cu=INR&tn=${encodeURIComponent(`CricketMania-${user.username}`)}`;
  const qrDataUrl = await QRCode.toDataURL(upiUri, {
    width: 280,
    margin: 2,
    color: { dark: "#071B2D", light: "#FFFFFF" },
  });

  return (
    <DepositClient
      settings={settings}
      initialQr={{ amount: defaultAmount, upiId, merchantName, upiUri, qrDataUrl }}
      history={serializeDoc(history)}
    />
  );
}
