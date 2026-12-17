import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { getDb } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";

export const dynamic = "force-dynamic";

function csvCell(val) {
  const s = String(val ?? "").replace(/"/g, '""');
  return `"${s}"`;
}

function toCsv(headers, rows) {
  return [headers.map(csvCell).join(","), ...rows.map((r) => r.map(csvCell).join(","))].join("\n");
}

export async function GET(request) {
  const user = await getCurrentUser();
  if (!user || !hasPermission(user.role, PERMISSIONS.REPORTS_VIEW)) {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }

  const type = new URL(request.url).searchParams.get("type") || "users";
  const db = await getDb();
  let csv = "";
  let filename = `cricket-mania-${type}-${new Date().toISOString().slice(0, 10)}.csv`;

  if (type === "users") {
    const [users, wallets] = await Promise.all([
      db.collection(COLLECTIONS.USERS).find({}, { projection: { passwordHash: 0 } }).sort({ createdAt: -1 }).limit(2000).toArray(),
      db.collection(COLLECTIONS.VIRTUAL_WALLETS).find().toArray(),
    ]);
    const wMap = new Map(wallets.map((w) => [w.userId.toString(), w]));
    csv = toCsv(
      ["ID", "Username", "DisplayName", "Email", "Mobile", "Role", "Status", "WithdrawalsFrozen", "DepositINR", "WinningsINR", "CashBonusINR", "LockedINR", "DreamCoins", "CreatedAt"],
      users.map((u) => {
        const w = wMap.get(u._id.toString()) || {};
        return [
          u._id.toString(),
          u.username,
          u.displayName,
          u.email,
          u.mobile || "",
          u.role,
          u.status,
          u.withdrawalsFrozen ? "YES" : "NO",
          w.depositBalance || 0,
          w.winningsBalance || 0,
          w.promotionalCoins || 0,
          w.lockedBalance || 0,
          w.dreamCoins || 0,
          u.createdAt ? new Date(u.createdAt).toISOString() : "",
        ];
      })
    );
  } else if (type === "transactions") {
    const txs = await db.collection(COLLECTIONS.VIRTUAL_TRANSACTIONS).find().sort({ createdAt: -1 }).limit(3000).toArray();
    csv = toCsv(
      ["TxID", "UserID", "Direction", "Type", "Bucket", "AmountINR", "Description", "CreatedAt"],
      txs.map((t) => [
        t.txId,
        t.userId?.toString?.() || "",
        t.direction,
        t.type,
        t.coinBucket,
        t.amount,
        t.description,
        t.createdAt ? new Date(t.createdAt).toISOString() : "",
      ])
    );
  } else if (type === "deposits") {
    const deps = await db.collection(COLLECTIONS.DEPOSIT_REQUESTS).find().sort({ createdAt: -1 }).limit(2000).toArray();
    csv = toCsv(
      ["ID", "Username", "AmountINR", "BonusINR", "UTR", "PayerUPI", "Status", "ReviewedBy", "CreatedAt"],
      deps.map((d) => [
        d._id.toString(),
        d.username,
        d.amount,
        d.bonusAmount || 0,
        d.utrNumber,
        d.payerUpiId || "",
        d.status,
        d.reviewedBy || "",
        d.createdAt ? new Date(d.createdAt).toISOString() : "",
      ])
    );
  } else if (type === "withdrawals") {
    const wds = await db.collection(COLLECTIONS.WITHDRAWAL_REQUESTS).find().sort({ createdAt: -1 }).limit(2000).toArray();
    csv = toCsv(
      ["ID", "Username", "AmountINR", "Method", "UPI", "Account", "IFSC", "Status", "PayoutUTR", "ReviewedBy", "CreatedAt"],
      wds.map((w) => [
        w._id.toString(),
        w.username,
        w.amount,
        w.payoutMethod,
        w.upiId || "",
        w.accountNumber || "",
        w.ifscCode || "",
        w.status,
        w.payoutUtr || "",
        w.reviewedBy || "",
        w.createdAt ? new Date(w.createdAt).toISOString() : "",
      ])
    );
  } else if (type === "audit-logs") {
    const logs = await db.collection(COLLECTIONS.AUDIT_LOGS).find().sort({ createdAt: -1 }).limit(2000).toArray();
    csv = toCsv(
      ["Timestamp", "Actor", "Role", "Action", "EntityType", "EntityID", "Reason"],
      logs.map((l) => [
        l.createdAt ? new Date(l.createdAt).toISOString() : "",
        l.actorUsername,
        l.actorRole,
        l.action,
        l.entityType,
        l.entityId || "",
        l.reason || "",
      ])
    );
  } else {
    return NextResponse.json({ ok: false, error: "Invalid export type" }, { status: 400 });
  }

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
