import { requireAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/permissions";
import { getDb, serializeDoc } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";

export const dynamic = "force-dynamic";

export default async function AdminTransactionsPage() {
  await requireAdmin(PERMISSIONS.WALLET_VIEW);
  const db = await getDb();
  const [txs, users] = await Promise.all([
    db.collection(COLLECTIONS.VIRTUAL_TRANSACTIONS).find().sort({ createdAt: -1 }).limit(100).toArray(),
    db.collection(COLLECTIONS.USERS).find({}, { projection: { username: 1 } }).toArray(),
  ]);
  const uMap = new Map(users.map((u) => [u._id.toString(), u.username]));
  const rows = serializeDoc(txs);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-black text-[#071B2D]">Global INR Wallet Transactions</h1>
        <p className="text-xs text-slate-500">
          Immutable idempotent ledger of all UPI deposits, withdrawals, contest entries, winnings, and adjustments.
        </p>
      </div>
      <div className="cm-card overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-[10px] font-extrabold uppercase text-slate-500 border-b border-slate-200">
            <tr>
              <th className="px-4 py-3">Tx ID</th>
              <th className="px-3 py-3">User</th>
              <th className="px-3 py-3">Type</th>
              <th className="px-3 py-3">Description</th>
              <th className="px-3 py-3 text-right">Amount</th>
              <th className="px-4 py-3 text-right">Time</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((tx) => (
              <tr key={tx._id} className="hover:bg-slate-50">
                <td className="px-4 py-2.5 font-mono text-[11px]">{tx.txId}</td>
                <td className="px-3 py-2.5 font-bold">@{uMap.get(tx.userId) || "user"}</td>
                <td className="px-3 py-2.5">
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold">{tx.type}</span>
                </td>
                <td className="px-3 py-2.5">{tx.description}</td>
                <td
                  className={`px-3 py-2.5 text-right font-black tabular-nums ${
                    tx.direction === "CREDIT" ? "text-[#009656]" : "text-rose-600"
                  }`}
                >
                  {tx.direction === "CREDIT" ? "+" : "-"}₹{Number(tx.amount || 0).toLocaleString("en-IN")}
                </td>
                <td className="px-4 py-2.5 text-right text-slate-500 whitespace-nowrap">
                  {new Date(tx.createdAt).toLocaleString("en-IN")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
