import { NextResponse } from "next/server";
import QRCode from "qrcode";
import { getCurrentUser } from "@/lib/auth";
import { getAppSettings } from "@/lib/utils/helpers";

export async function GET(request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const settings = await getAppSettings();
    const minDep = Number(settings.minDepositInr ?? 50);
    const maxDep = Number(settings.maxDepositInr ?? 50000);

    const rawAmount = Number(searchParams.get("amount") || minDep);
    const amount = Math.min(maxDep, Math.max(minDep, Math.round(rawAmount || minDep)));
    const upiId = (settings.upiId || "cricketmania@upi").trim();
    const merchantName = (settings.upiMerchantName || "Cricket Mania").trim();

    const upiUri = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(
      merchantName
    )}&am=${amount}&cu=INR&tn=${encodeURIComponent(`CricketMania-${user.username}`)}`;

    const qrDataUrl = await QRCode.toDataURL(upiUri, {
      width: 280,
      margin: 2,
      color: { dark: "#071B2D", light: "#FFFFFF" },
    });

    return NextResponse.json({
      ok: true,
      amount,
      upiId,
      merchantName,
      upiUri,
      qrDataUrl,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Failed to generate UPI QR." },
      { status: 500 }
    );
  }
}
