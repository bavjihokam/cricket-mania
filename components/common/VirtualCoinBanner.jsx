"use client";

import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { useLang } from "@/components/common/LangProvider";

export default function VirtualCoinBanner({ compact = false }) {
  const { tx } = useLang();

  if (compact) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-emerald-50 border border-emerald-200/80 px-3.5 py-2.5 text-xs text-emerald-900">
        <span className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-[#00B86B] shrink-0" />
          <span>
            <strong>{tx("Audited INR (₹) Wallet:", "सुरक्षित INR (₹) वॉलेट:")}</strong>{" "}
            {tx(
              "Manual UPI Deposits with Unique UTR verification & Atomic Locked Withdrawals.",
              "यूनिक UTR वेरिफिकेशन के साथ मैनुअल UPI डिपॉज़िट और सुरक्षित बैंक/UPI निकासी।"
            )}
          </span>
        </span>
        <Link href="/deposit" className="font-black text-[#009656] hover:underline">
          {tx("Add Cash via UPI →", "UPI से पैसे जोड़ें →")}
        </Link>
      </div>
    );
  }
  return (
    <div className="rounded-2xl bg-[#071B2D] text-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border border-slate-800">
      <div className="flex items-start gap-3">
        <div className="h-9 w-9 rounded-xl bg-[#00B86B]/20 text-[#00D97E] flex items-center justify-center shrink-0">
          <ShieldCheck className="h-5 w-5" />
        </div>
        <div>
          <p className="text-xs font-extrabold uppercase tracking-wider text-[#00D97E]">
            {tx("100% Fair Play & Server-Verified INR Wallet", "100% फ़ेयर प्ले और सर्वर-वेरिफ़ाइड INR वॉलेट")}
          </p>
          <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
            {tx(
              "Every UPI deposit UTR, contest entry, fantasy score, and withdrawal payout is tracked on our immutable server-side ledger.",
              "हर UPI डिपॉज़िट UTR, कॉन्टेस्ट एंट्री, फ़ैंटेसी पॉइंट्स और निकासी हमारे सुरक्षित सर्वर लेजर में रिकॉर्ड होती है।"
            )}
          </p>
        </div>
      </div>
      <Link href="/deposit" className="cm-btn-primary text-xs shrink-0">
        {tx("+ Add Cash (UPI)", "+ पैसे जोड़ें (UPI)")}
      </Link>
    </div>
  );
}
