import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getDb, toObjectId, serializeDoc } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import { getServerLang } from "@/lib/i18n/server";
import { Download, ArrowLeft, Receipt, ShieldCheck } from "lucide-react";

export const dynamic = "force-dynamic";

const FILTER_GROUPS = [
  { key: "ALL", label: "All Activity", labelHi: "सभी लेन-देन" },
  { key: "DEPOSITS", label: "Deposits", labelHi: "डिपॉज़िट" },
  { key: "WITHDRAWALS", label: "Withdrawals", labelHi: "निकासी" },
  { key: "WINNINGS", label: "Winnings", labelHi: "जीत की राशि" },
  { key: "ENTRIES", label: "Contest Entries", labelHi: "कॉन्टेस्ट एंट्री" },
  { key: "BONUS", label: "Bonus & Rewards", labelHi: "बोनस और रिवॉर्ड्स" },
];

const TX_TYPE_HI = {
  UPI_DEPOSIT: "UPI डिपॉज़िट",
  DEPOSIT_UPI: "UPI डिपॉज़िट",
  DEPOSIT_PROMO_BONUS: "डिपॉज़िट बोनस",
  WITHDRAWAL_LOCK: "निकासी लॉक",
  WITHDRAWAL_PAID: "निकासी भुगतान",
  WITHDRAWAL_REFUND: "निकासी रिफ़ंड",
  CONTEST_REWARD: "कॉन्टेस्ट जीत",
  CONTEST_ENTRY: "कॉन्टेस्ट एंट्री",
  CONTEST_REFUND: "कॉन्टेस्ट रिफ़ंड",
  WELCOME_BONUS: "वेलकम बोनस",
  PRACTICE_REWARD: "डेली बोनस",
  REFERRAL_BONUS: "रेफ़रल बोनस",
  REWARD_STORE_BONUS: "रिवॉर्ड बोनस",
};

const BUCKET_HI = {
  DEPOSIT: "जमा राशि",
  WINNINGS: "जीत की राशि",
  BONUS: "कैश बोनस",
  PROMOTIONAL: "कैश बोनस",
  AVAILABLE: "उपलब्ध बैलेंस",
  MIXED: "मिश्रित",
};

function buildGroupFilter(group) {
  if (group === "DEPOSITS") return { type: { $in: ["UPI_DEPOSIT", "DEPOSIT_UPI", "DEPOSIT_PROMO_BONUS"] } };
  if (group === "WITHDRAWALS") return { type: { $in: ["WITHDRAWAL_LOCK", "WITHDRAWAL_PAID", "WITHDRAWAL_REFUND"] } };
  if (group === "WINNINGS") return { type: "CONTEST_REWARD" };
  if (group === "ENTRIES") return { type: { $in: ["CONTEST_ENTRY", "CONTEST_REFUND"] } };
  if (group === "BONUS") {
    return {
      type: { $in: ["WELCOME_BONUS", "PRACTICE_REWARD", "REFERRAL_BONUS", "REWARD_STORE_BONUS", "DEPOSIT_PROMO_BONUS"] },
    };
  }
  return {};
}

export default async function TransactionsPage({ searchParams }) {
  const user = await requireUser();
  const { tx, isHi } = await getServerLang();
  const sp = await searchParams;
  const group = FILTER_GROUPS.some((g) => g.key === sp?.group) ? sp.group : "ALL";
  const page = Math.max(1, parseInt(sp?.page || "1", 10));
  const limit = 25;

  const db = await getDb();
  const uid = toObjectId(user._id);
  const query = { userId: uid, ...buildGroupFilter(group) };

  const [txs, total, summaryAgg] = await Promise.all([
    db
      .collection(COLLECTIONS.VIRTUAL_TRANSACTIONS)
      .find(query)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray(),
    db.collection(COLLECTIONS.VIRTUAL_TRANSACTIONS).countDocuments(query),
    db
      .collection(COLLECTIONS.VIRTUAL_TRANSACTIONS)
      .aggregate([
        { $match: { userId: uid } },
        {
          $group: {
            _id: "$type",
            totalAmt: { $sum: "$amount" },
          },
        },
      ])
      .toArray(),
  ]);

  const byType = new Map(summaryAgg.map((a) => [a._id, Number(a.totalAmt || 0)]));
  const totalDeposits = (byType.get("UPI_DEPOSIT") || 0) + (byType.get("DEPOSIT_UPI") || 0);
  const totalWithdrawals = byType.get("WITHDRAWAL_PAID") || 0;
  const grossWinnings = byType.get("CONTEST_REWARD") || 0;
  const netWinnings = Math.max(0, grossWinnings - totalDeposits);
  const estTds = Math.round(netWinnings * 0.3);

  const rows = serializeDoc(txs);
  const totalPages = Math.max(1, Math.ceil(total / limit));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/wallet" className="text-xs font-bold text-[#00B86B] hover:underline inline-flex items-center gap-1">
            <ArrowLeft className="h-3.5 w-3.5" /> {tx("Back to Wallet", "वॉलेट पर वापस")}
          </Link>
          <h1 className="text-2xl font-black text-[#071B2D] mt-0.5 flex items-center gap-2">
            <Receipt className="h-6 w-6 text-[#00B86B]" />{" "}
            {tx("INR Passbook & Tax Summary", "INR पासबुक और टैक्स विवरण")}
          </h1>
          <p className="text-xs text-slate-500">
            {tx(
              "Immutable server-audited passbook with category filters, TDS summary, and 1-tap CSV statement export.",
              "कैटेगरी फ़िल्टर, TDS विवरण और 1-टैप CSV स्टेटमेंट एक्सपोर्ट के साथ सुरक्षित पासबुक।"
            )}
          </p>
        </div>

        <a
          href={`/api/wallet/statement?group=${group}`}
          className="cm-btn-primary text-xs"
        >
          <Download className="h-4 w-4" />{" "}
          {tx("Download CSV Statement", "CSV स्टेटमेंट डाउनलोड करें")}
        </a>
      </div>

      {/* Dream11 Financial Year Tax / TDS Summary Card */}
      <div className="rounded-3xl bg-gradient-to-br from-[#071321] via-[#071B2D] to-[#0D2E4A] text-white p-5 shadow-lg space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-black text-[#00D97E] inline-flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4" />{" "}
            {tx(
              "NET WINNINGS & TDS PASSBOOK SUMMARY (FY)",
              "नेट जीत और TDS पासबुक सारांश (वित्तीय वर्ष)"
            )}
          </span>
          <span className="text-[10px] text-slate-400">
            {tx(
              "Section 194BA Informational Estimate (30% on Net Winnings)",
              "धारा 194BA अनुमानित विवरण (नेट जीत पर 30%)"
            )}
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-2xl bg-white/5 border border-white/10 p-3">
            <p className="text-[10px] font-bold uppercase text-slate-400">
              {tx("Total Deposits", "कुल डिपॉज़िट")}
            </p>
            <p className="text-lg font-black tabular-nums mt-0.5">₹{totalDeposits.toLocaleString("en-IN")}</p>
          </div>
          <div className="rounded-2xl bg-white/5 border border-white/10 p-3">
            <p className="text-[10px] font-bold uppercase text-slate-400">
              {tx("Gross Winnings", "कुल जीत")}
            </p>
            <p className="text-lg font-black text-[#00D97E] tabular-nums mt-0.5">₹{grossWinnings.toLocaleString("en-IN")}</p>
          </div>
          <div className="rounded-2xl bg-white/5 border border-white/10 p-3">
            <p className="text-[10px] font-bold uppercase text-slate-400">
              {tx("Withdrawals Paid", "कुल निकासी")}
            </p>
            <p className="text-lg font-black tabular-nums mt-0.5">₹{totalWithdrawals.toLocaleString("en-IN")}</p>
          </div>
          <div className="rounded-2xl bg-amber-400/10 border border-amber-400/30 p-3">
            <p className="text-[10px] font-bold uppercase text-amber-200">
              {tx("Est. TDS (30% Net)", "अनुमानित TDS (30% नेट)")}
            </p>
            <p className="text-lg font-black text-[#FFB020] tabular-nums mt-0.5">₹{estTds.toLocaleString("en-IN")}</p>
          </div>
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {FILTER_GROUPS.map((g) => (
          <Link
            key={g.key}
            href={`/transactions?group=${g.key}`}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition ${
              group === g.key
                ? "bg-[#071B2D] text-white border-[#071B2D] shadow-sm"
                : "bg-white text-slate-600 border-slate-200 hover:border-emerald-300"
            }`}
          >
            {tx(g.label, g.labelHi)}
          </Link>
        ))}
      </div>

      {/* Transactions Table */}
      <div className="cm-card overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-[10px] font-extrabold uppercase tracking-wider text-slate-500 border-b border-slate-200">
            <tr>
              <th className="px-4 py-3">{tx("Tx ID", "लेन-देन ID")}</th>
              <th className="px-3 py-3">{tx("Type / Bucket", "प्रकार / बकेट")}</th>
              <th className="px-3 py-3">{tx("Description", "विवरण")}</th>
              <th className="px-3 py-3 text-right">{tx("Amount", "राशि")}</th>
              <th className="px-3 py-3 text-right">{tx("Balance After", "शेष बैलेंस")}</th>
              <th className="px-4 py-3 text-right">{tx("Timestamp", "दिनांक व समय")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                  {tx(
                    "No transactions in this category yet.",
                    "इस कैटेगरी में अभी कोई लेन-देन नहीं है।"
                  )}
                </td>
              </tr>
            ) : (
              rows.map((txn) => {
                const isCredit = txn.direction === "CREDIT";
                const typeLabel = isHi ? TX_TYPE_HI[txn.type] || txn.type : txn.type;
                const bucketLabel = txn.coinBucket
                  ? isHi
                    ? BUCKET_HI[String(txn.coinBucket).toUpperCase()] || txn.coinBucket
                    : txn.coinBucket
                  : null;
                return (
                  <tr key={txn._id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-[11px] font-bold text-slate-600">
                      {txn.txId}
                    </td>
                    <td className="px-3 py-3">
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold">
                        {typeLabel}
                      </span>
                      {bucketLabel && (
                        <p className="text-[9px] text-slate-400 mt-0.5">{bucketLabel}</p>
                      )}
                    </td>
                    <td className="px-3 py-3 font-semibold text-[#071B2D]">{txn.description}</td>
                    <td
                      className={`px-3 py-3 text-right font-black tabular-nums ${
                        isCredit ? "text-[#009656]" : "text-rose-600"
                      }`}
                    >
                      {isCredit ? "+" : "-"}₹{Number(txn.amount).toLocaleString("en-IN")}
                    </td>
                    <td className="px-3 py-3 text-right font-bold tabular-nums text-slate-700">
                      ₹{Number(txn.balanceAfter?.totalCoins || 0).toLocaleString("en-IN")}
                    </td>
                    <td className="px-4 py-3 text-right text-[11px] text-slate-500 whitespace-nowrap">
                      {new Date(txn.createdAt).toLocaleString("en-IN")}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>

        {totalPages > 1 && (
          <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs">
            <span className="text-slate-500">
              {tx(
                `Page ${page} of ${totalPages} (${total} total)`,
                `पेज ${page} / ${totalPages} (कुल ${total})`
              )}
            </span>
            <div className="flex gap-2">
              {page > 1 && (
                <Link href={`/transactions?group=${group}&page=${page - 1}`} className="cm-btn-outline py-1 px-3 text-xs">
                  {tx("Prev", "पिछला")}
                </Link>
              )}
              {page < totalPages && (
                <Link href={`/transactions?group=${group}&page=${page + 1}`} className="cm-btn-outline py-1 px-3 text-xs">
                  {tx("Next", "अगला")}
                </Link>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
