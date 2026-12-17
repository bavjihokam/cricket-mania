"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { submitWithdrawalRequestAction } from "@/app/actions/payments";
import { useLang } from "@/components/common/LangProvider";
import { useUIStore } from "@/stores/useUIStore";
import {
  ArrowLeft,
  Loader2,
  IndianRupee,
  Landmark,
  Smartphone,
  CheckCircle2,
  Clock,
  XCircle,
  Lock,
} from "lucide-react";

export default function WithdrawClient({ wallet, settings, history }) {
  const router = useRouter();
  const addToast = useUIStore((s) => s.addToast);
  const { tx, translateStatus } = useLang();

  const minW = Number(settings.minWithdrawInr ?? 100);
  const maxW = Number(settings.maxWithdrawInr ?? 25000);
  const winnings = Number(wallet?.winningsBalance ?? wallet?.availableCoins ?? 0);
  const unutilizedDeposit = Number(wallet?.depositBalance ?? 0);
  const locked = Number(wallet?.lockedBalance || 0);

  const [payoutMethod, setPayoutMethod] = useState("UPI");
  const [amount, setAmount] = useState(Math.min(winnings || minW, 500));
  const [upiId, setUpiId] = useState("");
  const [accountHolder, setAccountHolder] = useState("");
  const [bankName, setBankName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [ifscCode, setIfscCode] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await submitWithdrawalRequestAction({
        amount: Number(amount),
        payoutMethod,
        upiId,
        accountHolder,
        bankName,
        accountNumber,
        ifscCode,
      });
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) {
        setUpiId("");
        setAccountNumber("");
        router.refresh();
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <Link href="/wallet" className="text-xs font-bold text-[#00B86B] hover:underline inline-flex items-center gap-1">
            <ArrowLeft className="h-3.5 w-3.5" /> {tx("Back to Wallet", "वॉलेट पर वापस")}
          </Link>
          <h1 className="text-2xl font-black text-[#071B2D] mt-0.5">
            {tx("Withdraw Winnings (INR ₹)", "जीत की राशि निकालें (INR ₹)")}
          </h1>
          <p className="text-xs text-slate-500">
            {tx(
              "Request UPI or Bank payout. Requested funds lock atomically and refund instantly if rejected.",
              "UPI या बैंक खाते में निकासी का अनुरोध करें। अनुरोधित राशि सुरक्षित रूप से लॉक होती है और अस्वीकृत होने पर तुरंत रिफ़ंड हो जाती है।"
            )}
          </p>
        </div>
        <Link href="/deposit" className="cm-btn-primary text-xs">
          {tx("+ Add Cash via UPI", "+ UPI से पैसे जोड़ें")}
        </Link>
      </div>

      {/* Dream11 4-Bucket Withdrawal Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="cm-card p-4 border-emerald-200 bg-emerald-50/40">
          <p className="text-[10px] font-bold uppercase text-emerald-800">
            {tx("Withdrawable Winnings", "निकासी योग्य जीत")}
          </p>
          <p className="text-2xl font-black text-[#009656] mt-1 tabular-nums">
            ₹{winnings.toLocaleString("en-IN")}
          </p>
          <p className="text-[10px] text-emerald-700 mt-0.5">
            {tx("Eligible for instant payout", "तुरंत निकासी के लिए उपलब्ध")}
          </p>
        </div>
        <div className="cm-card p-4">
          <p className="text-[10px] font-bold uppercase text-slate-500">
            {tx("Unutilized Deposit", "अप्रयुक्त जमा राशि")}
          </p>
          <p className="text-2xl font-black text-[#071B2D] mt-1 tabular-nums">
            ₹{unutilizedDeposit.toLocaleString("en-IN")}
          </p>
          <p className="text-[10px] text-slate-400 mt-0.5">
            {tx("Play contests only", "केवल कॉन्टेस्ट खेलने के लिए")}
          </p>
        </div>
        <div className="cm-card p-4">
          <p className="text-[10px] font-bold uppercase text-slate-500 flex items-center gap-1">
            <Lock className="h-3 w-3 text-amber-500" /> {tx("Locked Payouts", "लॉक की गई निकासी")}
          </p>
          <p className="text-2xl font-black text-[#071B2D] mt-1 tabular-nums">
            ₹{locked.toLocaleString("en-IN")}
          </p>
        </div>
        <div className="cm-card p-4 flex flex-col justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase text-slate-500">
              {tx("KYC Verification", "KYC सत्यापन")}
            </p>
            <p className="text-xs font-black text-[#071B2D] mt-1">
              {tx("PAN & Bank/UPI", "PAN और बैंक/UPI")}
            </p>
          </div>
          <Link href="/kyc" className="text-[11px] font-black text-[#00B86B] hover:underline mt-1">
            {tx("Manage KYC →", "KYC मैनेज करें →")}
          </Link>
        </div>
      </div>

      {/* Withdrawal Request Form */}
      <form onSubmit={handleSubmit} className="cm-card p-5 space-y-4 max-w-2xl">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setPayoutMethod("UPI")}
            className={`py-2.5 rounded-xl text-xs font-black border flex items-center justify-center gap-2 transition ${
              payoutMethod === "UPI"
                ? "bg-[#071B2D] text-white border-[#071B2D]"
                : "bg-slate-50 text-slate-600 border-slate-200"
            }`}
          >
            <Smartphone className="h-4 w-4" /> {tx("Instant UPI Payout", "इंस्टेंट UPI निकासी")}
          </button>
          <button
            type="button"
            onClick={() => setPayoutMethod("BANK")}
            className={`py-2.5 rounded-xl text-xs font-black border flex items-center justify-center gap-2 transition ${
              payoutMethod === "BANK"
                ? "bg-[#071B2D] text-white border-[#071B2D]"
                : "bg-slate-50 text-slate-600 border-slate-200"
            }`}
          >
            <Landmark className="h-4 w-4" /> {tx("Bank Transfer (IMPS)", "बैंक ट्रांसफ़र (IMPS)")}
          </button>
        </div>

        <div>
          <div className="flex justify-between mb-1">
            <label className="cm-label mb-0">{tx("Withdrawal Amount (₹)", "निकासी राशि (₹)")}</label>
            <span className="text-[11px] font-bold text-slate-500">
              {tx(
                `Min ₹${minW} • Max ₹${maxW.toLocaleString("en-IN")}`,
                `न्यूनतम ₹${minW} • अधिकतम ₹${maxW.toLocaleString("en-IN")}`
              )}
            </span>
          </div>
          <div className="relative">
            <IndianRupee className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="number"
              required
              min={minW}
              max={Math.min(maxW, Math.max(minW, winnings))}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="cm-input pl-9 font-black text-base"
            />
          </div>
        </div>

        {payoutMethod === "UPI" ? (
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="cm-label">{tx("Your UPI ID", "आपकी UPI ID")}</label>
              <input
                required
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                placeholder="yourname@okaxis / 9876543210@ybl"
                className="cm-input"
              />
            </div>
            <div>
              <label className="cm-label">{tx("Account Holder Name", "खाताधारक का नाम")}</label>
              <input
                value={accountHolder}
                onChange={(e) => setAccountHolder(e.target.value)}
                placeholder={tx("Aarav Sharma", "आरव शर्मा")}
                className="cm-input"
              />
            </div>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="cm-label">{tx("Account Holder Name", "खाताधारक का नाम")}</label>
              <input
                required
                value={accountHolder}
                onChange={(e) => setAccountHolder(e.target.value)}
                className="cm-input"
              />
            </div>
            <div>
              <label className="cm-label">{tx("Bank Name", "बैंक का नाम")}</label>
              <input
                required
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                placeholder="HDFC Bank / SBI"
                className="cm-input"
              />
            </div>
            <div>
              <label className="cm-label">{tx("Account Number", "खाता संख्या")}</label>
              <input
                required
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                className="cm-input font-mono"
              />
            </div>
            <div>
              <label className="cm-label">{tx("IFSC Code", "IFSC कोड")}</label>
              <input
                required
                value={ifscCode}
                onChange={(e) => setIfscCode(e.target.value.toUpperCase())}
                placeholder="HDFC0001234"
                className="cm-input font-mono uppercase"
              />
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={submitting || winnings < minW || settings.withdrawalsEnabled === false}
          className="cm-btn-primary w-full py-3 text-sm"
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          {tx(
            `Request ₹${Number(amount || 0).toLocaleString("en-IN")} Withdrawal`,
            `₹${Number(amount || 0).toLocaleString("en-IN")} निकासी का अनुरोध करें`
          )}
        </button>
      </form>

      {/* Withdrawal History */}
      <div className="cm-card overflow-hidden">
        <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 text-sm font-black text-[#071B2D]">
          {tx(
            `Your Withdrawal Requests (${history.length})`,
            `आपके निकासी अनुरोध (${history.length})`
          )}
        </div>
        <div className="divide-y divide-slate-100">
          {history.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              {tx("No withdrawal requests yet.", "अभी तक कोई निकासी अनुरोध नहीं है।")}
            </div>
          ) : (
            history.map((w) => (
              <div key={w._id} className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <p className="font-black text-[#071B2D]">
                    ₹{Number(w.amount).toLocaleString("en-IN")} {tx("via", "माध्यम:")}{" "}
                    {w.payoutMethod === "BANK" ? tx("BANK", "बैंक") : w.payoutMethod}{" "}
                    <span className="font-semibold text-slate-500">
                      ({w.payoutMethod === "UPI" ? w.upiId : `${w.bankName} ••••${String(w.accountNumber).slice(-4)}`})
                    </span>
                  </p>
                  <p className="text-[10px] text-slate-500">
                    {new Date(w.createdAt).toLocaleString("en-IN")}
                    {w.payoutUtr ? tx(` • Payout UTR: ${w.payoutUtr}`, ` • पेआउट UTR: ${w.payoutUtr}`) : ""}
                    {w.adminNote ? tx(` • Note: ${w.adminNote}`, ` • नोट: ${w.adminNote}`) : ""}
                  </p>
                </div>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-black ${
                    w.status === "APPROVED"
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      : w.status === "REJECTED"
                      ? "bg-rose-50 text-rose-600 border border-rose-200"
                      : "bg-amber-50 text-amber-800 border border-amber-200"
                  }`}
                >
                  {w.status === "APPROVED" ? (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  ) : w.status === "REJECTED" ? (
                    <XCircle className="h-3.5 w-3.5" />
                  ) : (
                    <Clock className="h-3.5 w-3.5" />
                  )}
                  {w.status === "REJECTED"
                    ? tx("REJECTED (REFUNDED)", "अस्वीकृत (रिफ़ंड हो गया)")
                    : translateStatus(w.status)}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
