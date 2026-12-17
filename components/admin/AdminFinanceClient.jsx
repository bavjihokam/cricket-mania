"use client";

import Link from "next/link";
import { Download, TrendingUp, Wallet, ArrowDownCircle, ArrowUpCircle, FileSpreadsheet } from "lucide-react";

export default function AdminFinanceClient({ finance, tdsRows = [] }) {
  const netCashInflow = finance.depositsApproved - finance.withdrawalsPaid;
  const marginPct =
    finance.totalEntryFees > 0
      ? ((finance.ggr / finance.totalEntryFees) * 100).toFixed(1)
      : "0.0";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-[#071B2D]">Finance, Profit (GGR), TDS &amp; Exports</h1>
          <p className="text-xs text-slate-500">
            Real-time INR cashflow, platform commission/GGR analytics, 30% net winnings TDS ledger &amp; 1-click CSV exports.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/deposits" className="cm-btn-outline py-1.5 px-3 text-xs">
            Pending Deposits ({finance.depositsPendingCount})
          </Link>
          <Link href="/admin/withdrawals" className="cm-btn-outline py-1.5 px-3 text-xs">
            Pending Withdrawals ({finance.withdrawalsPendingCount})
          </Link>
        </div>
      </div>

      {/* Top Financial KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="cm-card p-5">
          <p className="text-[10px] font-bold uppercase text-slate-400 flex items-center gap-1">
            <TrendingUp className="h-3.5 w-3.5 text-[#00B86B]" /> Platform Profit (GGR)
          </p>
          <p className={`text-2xl font-black mt-1 tabular-nums ${finance.ggr >= 0 ? "text-[#009656]" : "text-rose-600"}`}>
            ₹{Number(finance.ggr).toLocaleString("en-IN")}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            Entry Fees ₹{finance.totalEntryFees.toLocaleString("en-IN")} − Prizes ₹{finance.totalPrizesWon.toLocaleString("en-IN")} ({marginPct}% margin)
          </p>
        </div>

        <div className="cm-card p-5">
          <p className="text-[10px] font-bold uppercase text-slate-400 flex items-center gap-1">
            <ArrowDownCircle className="h-3.5 w-3.5 text-emerald-600" /> Approved UPI Deposits
          </p>
          <p className="text-2xl font-black text-[#071B2D] mt-1 tabular-nums">
            ₹{Number(finance.depositsApproved).toLocaleString("en-IN")}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            {finance.depositsApprovedCount} approved • ₹{finance.depositsPending.toLocaleString("en-IN")} pending
          </p>
        </div>

        <div className="cm-card p-5">
          <p className="text-[10px] font-bold uppercase text-slate-400 flex items-center gap-1">
            <ArrowUpCircle className="h-3.5 w-3.5 text-rose-500" /> Paid Withdrawals
          </p>
          <p className="text-2xl font-black text-rose-600 mt-1 tabular-nums">
            ₹{Number(finance.withdrawalsPaid).toLocaleString("en-IN")}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            {finance.withdrawalsPaidCount} paid • ₹{finance.withdrawalsPending.toLocaleString("en-IN")} pending
          </p>
        </div>

        <div className="cm-card p-5">
          <p className="text-[10px] font-bold uppercase text-slate-400 flex items-center gap-1">
            <Wallet className="h-3.5 w-3.5 text-indigo-600" /> Net Cash Inflow
          </p>
          <p className={`text-2xl font-black mt-1 tabular-nums ${netCashInflow >= 0 ? "text-[#009656]" : "text-rose-600"}`}>
            ₹{Number(netCashInflow).toLocaleString("en-IN")}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            Deposits − Paid Withdrawals
          </p>
        </div>
      </div>

      {/* Liability Breakdown across 5 Buckets */}
      <div className="cm-card p-5 space-y-3">
        <h2 className="text-sm font-black text-[#071B2D]">Platform Wallet Liability Breakdown</h2>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
          {[
            ["Unutilized Deposits", `₹${Number(finance.wallets?.depositBalance || 0).toLocaleString("en-IN")}`],
            ["Withdrawable Winnings", `₹${Number(finance.wallets?.winningsBalance || 0).toLocaleString("en-IN")}`],
            ["Cash Bonus Outstanding", `₹${Number(finance.wallets?.promotionalCoins || 0).toLocaleString("en-IN")}`],
            ["Locked Withdrawal Holds", `₹${Number(finance.wallets?.lockedBalance || 0).toLocaleString("en-IN")}`],
            ["DreamCoins Loyalty", `${Number(finance.wallets?.dreamCoins || 0).toLocaleString("en-IN")} DC`],
          ].map(([lbl, val]) => (
            <div key={lbl} className="rounded-xl bg-slate-50 border border-slate-200 p-3">
              <p className="text-[10px] font-bold uppercase text-slate-400">{lbl}</p>
              <p className="text-base font-black text-[#071B2D] mt-0.5 tabular-nums">{val}</p>
            </div>
          ))}
        </div>
      </div>

      {/* 1-Click CSV Exports */}
      <div className="cm-card p-5 space-y-3">
        <h2 className="text-sm font-black text-[#071B2D] flex items-center gap-2">
          <FileSpreadsheet className="h-4 w-4 text-[#00B86B]" /> 1-Click Accounting &amp; Compliance CSV Exports
        </h2>
        <div className="flex flex-wrap gap-2">
          {[
            ["users", "Export Users & Wallets CSV"],
            ["transactions", "Export Ledger Transactions CSV"],
            ["deposits", "Export UPI Deposits CSV"],
            ["withdrawals", "Export Withdrawals CSV"],
            ["audit-logs", "Export Admin Audit Logs CSV"],
          ].map(([type, label]) => (
            <a
              key={type}
              href={`/api/admin/export?type=${type}`}
              className="cm-btn-outline py-2 px-3.5 text-xs"
            >
              <Download className="h-3.5 w-3.5 text-[#00B86B]" /> {label}
            </a>
          ))}
        </div>
      </div>

      {/* 30% Net Winnings TDS Ledger (Section 194BA) */}
      <div className="cm-card overflow-x-auto">
        <div className="px-4 py-3 bg-slate-50 border-b text-sm font-black text-[#071B2D]">
          Net Winnings &amp; 30% TDS Estimate Ledger (Section 194BA)
        </div>
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-[10px] font-extrabold uppercase text-slate-500 border-b">
            <tr>
              <th className="px-4 py-3">Player</th>
              <th className="px-3 py-3 text-right">Total Entry Fees</th>
              <th className="px-3 py-3 text-right">Total Winnings</th>
              <th className="px-3 py-3 text-right">Net Winnings</th>
              <th className="px-4 py-3 text-right">Est. TDS (30%)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {tdsRows.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                  No taxable net winning balances recorded yet.
                </td>
              </tr>
            ) : (
              tdsRows.map((r) => (
                <tr key={r.userId}>
                  <td className="px-4 py-2.5">
                    <Link href={`/admin/users/${r.userId}`} className="font-extrabold text-[#071B2D] hover:text-[#00B86B]">
                      @{r.username}
                    </Link>
                    <p className="text-[10px] text-slate-400">{r.email}</p>
                  </td>
                  <td className="px-3 py-2.5 text-right">₹{r.totalSpent.toLocaleString("en-IN")}</td>
                  <td className="px-3 py-2.5 text-right font-bold">₹{r.totalWon.toLocaleString("en-IN")}</td>
                  <td className="px-3 py-2.5 text-right font-black text-[#009656]">₹{r.netWinnings.toLocaleString("en-IN")}</td>
                  <td className="px-4 py-2.5 text-right font-black text-amber-700">₹{r.estimatedTds.toLocaleString("en-IN")}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
