import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDb, toObjectId } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";

export const dynamic = "force-dynamic";

function csvEscape(v) {
  const str = String(v ?? "");
  if (/[",\n\r]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
  return str;
}

export async function GET(request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const group = searchParams.get("group") || "ALL";
  const db = await getDb();
  const uid = toObjectId(user._id);

  const query = { userId: uid };
  if (group === "DEPOSITS") query.type = { $in: ["UPI_DEPOSIT", "DEPOSIT_UPI", "DEPOSIT_PROMO_BONUS"] };
  else if (group === "WITHDRAWALS") query.type = { $in: ["WITHDRAWAL_LOCK", "WITHDRAWAL_PAID", "WITHDRAWAL_REFUND"] };
  else if (group === "WINNINGS") query.type = "CONTEST_REWARD";
  else if (group === "ENTRIES") query.type = { $in: ["CONTEST_ENTRY", "CONTEST_REFUND"] };
  else if (group === "BONUS") query.type = { $in: ["WELCOME_BONUS", "PRACTICE_REWARD", "REFERRAL_BONUS", "REWARD_STORE_BONUS", "DEPOSIT_PROMO_BONUS"] };

  const txs = await db
    .collection(COLLECTIONS.VIRTUAL_TRANSACTIONS)
    .find(query)
    .sort({ createdAt: -1 })
    .limit(500)
    .toArray();

  const header = ["Date (IST)", "Tx ID", "Type", "Direction", "Bucket", "Amount (INR)", "Balance After (INR)", "Description"];
  const lines = [header.join(",")];

  for (const tx of txs) {
    lines.push(
      [
        new Date(tx.createdAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }),
        tx.txId,
        tx.type,
        tx.direction,
        tx.coinBucket || "",
        `${tx.direction === "CREDIT" ? "+" : "-"}${tx.amount}`,
        tx.balanceAfter?.totalCoins ?? 0,
        tx.description || "",
      ]
        .map(csvEscape)
        .join(",")
    );
  }

  const csv = lines.join("\n");
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="cricket-mania-passbook-${user.username}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
