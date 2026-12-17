"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { claimDailyPracticeRewardAction } from "@/app/actions/wallet";
import { useLang } from "@/components/common/LangProvider";
import { useUIStore } from "@/stores/useUIStore";
import {
  Gift,
  History,
  ArrowUpRight,
  ArrowDownLeft,
  Loader2,
  Sparkles,
  CheckCircle2,
  PlusCircle,
  Banknote,
  Lock,
  ShieldCheck,
  Trophy,
  Wallet,
} from "lucide-react";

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

export default function WalletClient({
  wallet,
  recentTx,
  kycStatus = "NOT_SUBMITTED",
  dailyRewardCoins,
  claimedToday,
}) {
  const router = useRouter();
  const addToast = useUIStore((s) => s.addToast);
  const { tx, isHi, translateStatus } = useLang();
  const [claiming, setClaiming] = useState(false);
  const [claimed, setClaimed] = useState(claimedToday);

  async function handleClaimDaily() {
    setClaiming(true);
    try {
      const res = await claimDailyPracticeRewardAction();
      if (!res.ok) {
        addToast(res.error || tx("Already claimed today", "आज का बोनस पहले ही क्लेम किया जा चुका है"), "error");
        return;
      }
      setClaimed(true);
      addToast(res.message, "success");
      router.refresh();
    } finally {
      setClaiming(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Main INR Wallet Card */}
      <div className="rounded-3xl bg-gradient-to-br from-[#071321] via-[#071B2D] to-[#0B334E] text-white p-6 shadow-xl space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#00D97E]">
              {tx("Cricket Mania Wallet (INR ₹)", "क्रिकेट मेनिया वॉलेट (INR ₹)")}
            </p>
            <div className="flex items-baseline gap-1 mt-1">
              <span className="text-4xl font-black tabular-nums">
                ₹{Number(wallet?.totalCoins || 0).toLocaleString("en-IN")}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              {tx(
                "Instant UPI Deposits & Atomic Audited Payouts",
                "इंस्टेंट UPI डिपॉज़िट और सुरक्षित ऑडिटेड निकासी"
              )}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link href="/deposit" className="cm-btn-primary text-xs px-5 shadow-glow">
              <PlusCircle className="h-4 w-4" /> {tx("Add Cash (UPI)", "पैसे जोड़ें (UPI)")}
            </Link>
            <Link
              href="/withdraw"
              className="rounded-xl bg-white text-[#071B2D] hover:bg-slate-100 px-4 py-2.5 text-xs font-black inline-flex items-center gap-1.5 transition"
            >
              <Banknote className="h-4 w-4 text-[#00B86B]" /> {tx("Withdraw", "निकासी")}
            </Link>
            <button
              onClick={handleClaimDaily}
              disabled={claiming || claimed}
              className="rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 px-3.5 py-2.5 text-xs font-bold inline-flex items-center gap-1.5 transition disabled:opacity-50"
            >
              {claiming ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : claimed ? (
                <CheckCircle2 className="h-4 w-4 text-[#00D97E]" />
              ) : (
                <Sparkles className="h-4 w-4 text-[#FFB020]" />
              )}
              {claimed
                ? tx("Daily Bonus Claimed", "डेली बोनस क्लेम हो गया")
                : tx(`Daily +₹${dailyRewardCoins}`, `डेली बोनस +₹${dailyRewardCoins}`)}
            </button>
          </div>
        </div>

        {/* Dream11 3-Bucket Wallet Breakdown + Locked + DreamCoins */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="rounded-2xl bg-white/5 border border-white/10 p-3.5">
            <p className="text-[10px] uppercase font-bold text-slate-400 flex items-center gap-1">
              <Wallet className="h-3 w-3 text-sky-400" /> {tx("Amount Added", "जमा राशि")}
            </p>
            <p className="text-xl font-black text-white mt-0.5 tabular-nums">
              ₹{Number(wallet?.depositBalance ?? 0).toLocaleString("en-IN")}
            </p>
            <p className="text-[10px] text-slate-400 mt-0.5">
              {tx("Unutilized • Play contests", "अप्रयुक्त • कॉन्टेस्ट खेलें")}
            </p>
          </div>
          <div className="rounded-2xl bg-emerald-500/15 border border-emerald-400/30 p-3.5">
            <p className="text-[10px] uppercase font-bold text-emerald-200 flex items-center gap-1">
              <Trophy className="h-3 w-3 text-[#00D97E]" /> {tx("Winnings", "जीत की राशि")}
            </p>
            <p className="text-xl font-black text-[#00D97E] mt-0.5 tabular-nums">
              ₹{Number(wallet?.winningsBalance ?? wallet?.availableCoins ?? 0).toLocaleString("en-IN")}
            </p>
            <p className="text-[10px] text-emerald-200/80 mt-0.5">
              {tx("Withdrawable anytime", "कभी भी निकालें")}
            </p>
          </div>
          <div className="rounded-2xl bg-white/5 border border-white/10 p-3.5">
            <p className="text-[10px] uppercase font-bold text-slate-400">
              {tx("Cash Bonus", "कैश बोनस")}
            </p>
            <p className="text-xl font-black text-[#FFB020] mt-0.5 tabular-nums">
              ₹{Number(wallet?.promotionalCoins || 0).toLocaleString("en-IN")}
            </p>
            <p className="text-[10px] text-slate-400 mt-0.5">
              {tx("Up to 25% per contest", "प्रति कॉन्टेस्ट 25% तक")}
            </p>
          </div>
          <div className="rounded-2xl bg-white/5 border border-white/10 p-3.5">
            <p className="text-[10px] uppercase font-bold text-slate-400 flex items-center gap-1">
              <Lock className="h-3 w-3 text-amber-400" /> {tx("Locked Payout", "लॉक की गई राशि")}
            </p>
            <p className="text-xl font-black text-white mt-0.5 tabular-nums">
              ₹{Number(wallet?.lockedBalance || 0).toLocaleString("en-IN")}
            </p>
            <p className="text-[10px] text-slate-400 mt-0.5">
              {tx("Pending approval", "मंज़ूरी लंबित")}
            </p>
          </div>
          <Link
            href="/rewards"
            className="col-span-2 lg:col-span-1 rounded-2xl bg-amber-400/15 border border-amber-400/30 hover:bg-amber-400/20 p-3.5 transition"
          >
            <p className="text-[10px] uppercase font-bold text-amber-200 flex items-center gap-1">
              <Sparkles className="h-3 w-3 text-[#FFB020]" /> {tx("DreamCoins", "ड्रीमकॉइन्स")}
            </p>
            <p className="text-xl font-black text-[#FFB020] mt-0.5 tabular-nums">
              {Number(wallet?.dreamCoins || 0).toLocaleString("en-IN")} DC
            </p>
            <p className="text-[10px] text-amber-200/80 mt-0.5">
              {tx("Redeem Passes →", "पास रिडीम करें →")}
            </p>
          </Link>
        </div>

        {/* KYC & Tax Summary Strip */}
        <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <ShieldCheck className={`h-4 w-4 ${kycStatus === "APPROVED" ? "text-[#00D97E]" : "text-[#FFB020]"}`} />
            <span className="text-slate-300">
              {tx("KYC Status:", "KYC स्थिति:")}{" "}
              <strong className="text-white">{translateStatus(kycStatus)}</strong>
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/kyc" className="text-[#00D97E] font-black hover:underline">
              {kycStatus === "APPROVED"
                ? tx("View Verified KYC →", "सत्यापित KYC देखें →")
                : tx("Verify PAN & Bank KYC →", "PAN और बैंक KYC सत्यापित करें →")}
            </Link>
            <Link href="/referrals" className="text-[#FFB020] font-black hover:underline inline-flex items-center gap-1">
              <Gift className="h-3.5 w-3.5" /> {tx("Refer & Earn", "रेफ़र और कमाएं")}
            </Link>
          </div>
        </div>
      </div>

      {/* Recent Transactions Preview */}
      <div className="cm-card overflow-hidden">
        <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-sm font-black text-[#071B2D] flex items-center gap-2">
            <History className="h-4 w-4 text-[#00B86B]" />{" "}
            {tx("Recent Wallet Passbook", "हालिया वॉलेट पासबुक")}
          </h2>
          <Link href="/transactions" className="text-xs font-bold text-[#00B86B] hover:underline">
            {tx("View Full History →", "पूरा इतिहास देखें →")}
          </Link>
        </div>

        <div className="divide-y divide-slate-100">
          {recentTx.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              {tx("No wallet transactions yet.", "अभी तक कोई वॉलेट लेन-देन नहीं हुआ है।")}
            </div>
          ) : (
            recentTx.map((txn) => {
              const isCredit = txn.direction === "CREDIT";
              const typeLabel = isHi ? TX_TYPE_HI[txn.type] || txn.type : txn.type;
              return (
                <div key={txn._id} className="px-4 py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${
                        isCredit ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-600"
                      }`}
                    >
                      {isCredit ? (
                        <ArrowDownLeft className="h-4 w-4" />
                      ) : (
                        <ArrowUpRight className="h-4 w-4" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-[#071B2D] truncate">
                        {txn.description}
                      </p>
                      <p className="text-[10px] text-slate-500">
                        {typeLabel} • {txn.txId} • {new Date(txn.createdAt).toLocaleString("en-IN")}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p
                      className={`text-sm font-black tabular-nums ${
                        isCredit ? "text-[#009656]" : "text-rose-600"
                      }`}
                    >
                      {isCredit ? "+" : "-"}₹{Number(txn.amount).toLocaleString("en-IN")}
                    </p>
                    <p className="text-[10px] text-slate-400">
                      {tx("Bal:", "शेष:")} ₹
                      {Number(txn.balanceAfter?.totalCoins || 0).toLocaleString("en-IN")}
                    </p>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
