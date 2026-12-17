"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { submitDepositRequestAction } from "@/app/actions/payments";
import { validateCouponAction } from "@/app/actions/dream11";
import { useLang } from "@/components/common/LangProvider";
import { useUIStore } from "@/stores/useUIStore";
import {
  QrCode,
  Copy,
  Check,
  ExternalLink,
  Loader2,
  ArrowLeft,
  CheckCircle2,
  Clock,
  XCircle,
  IndianRupee,
  Tag,
} from "lucide-react";

const PRESETS = [100, 250, 500, 1000, 2000, 5000];

export default function DepositClient({ settings, initialQr, history }) {
  const router = useRouter();
  const addToast = useUIStore((s) => s.addToast);
  const { tx, isHi, translateStatus } = useLang();

  const minDep = Number(settings.minDepositInr ?? 50);
  const maxDep = Number(settings.maxDepositInr ?? 50000);

  const [amount, setAmount] = useState(500);
  const [qrState, setQrState] = useState(initialQr);
  const [qrLoading, setQrLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const [utrNumber, setUtrNumber] = useState("");
  const [payerUpiId, setPayerUpiId] = useState("");
  const [promoCode, setPromoCode] = useState("");
  const [promoPreview, setPromoPreview] = useState(null);
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleCheckPromo() {
    if (!promoCode.trim()) return;
    const res = await validateCouponAction({
      code: promoCode,
      scope: "DEPOSIT",
      amount: Number(amount || 0),
    });
    if (res.ok) {
      setPromoPreview(res);
      addToast(res.message, "success");
    } else {
      setPromoPreview(null);
      addToast(res.error || tx("Invalid promo code", "अमान्य प्रोमो कोड"), "error");
    }
  }

  useEffect(() => {
    const num = Math.round(Number(amount || 0));
    if (num < minDep || num > maxDep) return;
    const timer = setTimeout(async () => {
      setQrLoading(true);
      try {
        const res = await fetch(`/api/payments/upi-qr?amount=${num}`, { cache: "no-store" });
        const data = await res.json();
        if (data.ok) setQrState(data);
      } finally {
        setQrLoading(false);
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [amount, minDep, maxDep]);

  function copyUpi() {
    navigator.clipboard?.writeText(qrState?.upiId || settings.upiId || "");
    setCopied(true);
    addToast(tx("Merchant UPI ID copied!", "मर्चेंट UPI ID कॉपी हो गई!"), "success");
    setTimeout(() => setCopied(false), 1800);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await submitDepositRequestAction({
        amount: Number(amount),
        utrNumber,
        payerUpiId,
        promoCode,
        note,
      });
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) {
        setUtrNumber("");
        setPayerUpiId("");
        setPromoCode("");
        setPromoPreview(null);
        setNote("");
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
            {tx("Add Cash via UPI (INR ₹)", "UPI से पैसे जोड़ें (INR ₹)")}
          </h1>
          <p className="text-xs text-slate-500">
            {tx(
              "Scan QR or pay via GPay / PhonePe / Paytm, then enter your 12-digit UTR for verification.",
              "QR स्कैन करें या GPay / PhonePe / Paytm से भुगतान करें, फिर सत्यापन के लिए 12-अंकीय UTR नंबर दर्ज करें।"
            )}
          </p>
        </div>
        <Link href="/withdraw" className="cm-btn-outline text-xs">
          {tx("Withdraw Winnings →", "जीत की राशि निकालें →")}
        </Link>
      </div>

      <div className="grid lg:grid-cols-12 gap-5">
        {/* Step 1: Amount + Dynamic UPI QR */}
        <div className="lg:col-span-6 cm-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-[#071B2D] flex items-center gap-1.5">
              <QrCode className="h-4 w-4 text-[#00B86B]" />{" "}
              {tx("Step 1: Pay via UPI QR", "चरण 1: UPI QR से भुगतान करें")}
            </h2>
            <span className="text-[11px] font-bold text-slate-500">
              {tx(
                `Min ₹${minDep} • Max ₹${maxDep.toLocaleString("en-IN")}`,
                `न्यूनतम ₹${minDep} • अधिकतम ₹${maxDep.toLocaleString("en-IN")}`
              )}
            </span>
          </div>

          {/* Preset Amounts */}
          <div className="grid grid-cols-3 gap-2">
            {PRESETS.map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setAmount(v)}
                className={`py-2 rounded-xl text-xs font-black border transition ${
                  Number(amount) === v
                    ? "bg-[#071B2D] text-white border-[#071B2D] shadow-sm"
                    : "bg-slate-50 text-[#071B2D] border-slate-200 hover:border-emerald-300"
                }`}
              >
                ₹{v.toLocaleString("en-IN")}
              </button>
            ))}
          </div>

          <div>
            <label className="cm-label">
              {tx("Custom Deposit Amount (₹)", "कस्टम जमा राशि (₹)")}
            </label>
            <div className="relative">
              <IndianRupee className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="number"
                min={minDep}
                max={maxDep}
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="cm-input pl-9 font-black text-base"
              />
            </div>
          </div>

          {/* Dynamic QR Box */}
          <div className="rounded-2xl bg-gradient-to-br from-[#071B2D] to-[#0D2E4A] text-white p-5 flex flex-col items-center gap-3 text-center">
            <p className="text-xs font-bold text-[#00D97E]">
              {tx(
                `Pay ₹${Number(amount || 0).toLocaleString("en-IN")} to ${qrState?.merchantName || settings.upiMerchantName}`,
                `${qrState?.merchantName || settings.upiMerchantName} को ₹${Number(amount || 0).toLocaleString("en-IN")} भुगतान करें`
              )}
            </p>
            <div className="bg-white p-3 rounded-2xl shadow-xl relative">
              {qrState?.qrDataUrl ? (
                <img
                  src={qrState.qrDataUrl}
                  alt={tx("Dynamic UPI QR Code", "डायनेमिक UPI QR कोड")}
                  className={`h-52 w-52 ${qrLoading ? "opacity-50" : ""}`}
                />
              ) : (
                <div className="h-52 w-52 flex items-center justify-center text-xs text-slate-400">
                  {tx("Generating QR...", "QR कोड बन रहा है...")}
                </div>
              )}
            </div>

            <div className="w-full rounded-xl bg-white/10 border border-white/15 px-3 py-2 flex items-center justify-between gap-2 text-xs">
              <span className="font-mono font-bold truncate">
                {qrState?.upiId || settings.upiId}
              </span>
              <button
                type="button"
                onClick={copyUpi}
                className="rounded-lg bg-[#00B86B] hover:bg-[#009656] px-2.5 py-1 text-[11px] font-bold inline-flex items-center gap-1 shrink-0"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? tx("Copied", "कॉपी हो गया") : tx("Copy UPI", "UPI कॉपी करें")}
              </button>
            </div>

            {qrState?.upiUri && (
              <a
                href={qrState.upiUri}
                className="w-full cm-btn-primary text-xs py-2.5"
              >
                <ExternalLink className="h-4 w-4" />
                {tx("Open UPI App (GPay / PhonePe / Paytm)", "UPI ऐप खोलें (GPay / PhonePe / Paytm)")}
              </a>
            )}
          </div>
        </div>

        {/* Step 2: Submit UTR Form */}
        <form onSubmit={handleSubmit} className="lg:col-span-6 cm-card p-5 space-y-4 h-fit">
          <h2 className="text-sm font-black text-[#071B2D]">
            {tx(
              "Step 2: Submit UTR / Transaction Reference",
              "चरण 2: UTR / ट्रांज़ैक्शन रेफ़रेंस सबमिट करें"
            )}
          </h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            {isHi ? (
              <>
                ₹{Number(amount || 0).toLocaleString("en-IN")} का UPI भुगतान पूरा करने के बाद, अपनी पेमेंट रसीद से{" "}
                <strong>12-अंकीय UTR / UPI रेफ़रेंस नंबर</strong> कॉपी करें और नीचे सबमिट करें।
              </>
            ) : (
              <>
                After completing the ₹{Number(amount || 0).toLocaleString("en-IN")} UPI payment, copy the{" "}
                <strong>12-digit UTR / UPI Ref No.</strong> from your payment receipt and submit below.
              </>
            )}
          </p>

          <div>
            <label className="cm-label">{tx("Amount Paid (₹)", "भुगतान की गई राशि (₹)")}</label>
            <input
              type="number"
              required
              min={minDep}
              max={maxDep}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="cm-input font-black"
            />
          </div>

          <div>
            <label className="cm-label">
              {tx(
                "UTR / UPI Reference Number (Unique)",
                "UTR / UPI रेफ़रेंस नंबर (यूनिक)"
              )}
            </label>
            <input
              type="text"
              required
              minLength={8}
              maxLength={32}
              value={utrNumber}
              onChange={(e) => setUtrNumber(e.target.value.toUpperCase())}
              placeholder={tx("e.g., 435129874512", "उदा., 435129874512")}
              className="cm-input font-mono uppercase tracking-wider"
            />
          </div>

          <div>
            <label className="cm-label">
              {tx("Your UPI ID (Optional)", "आपकी UPI ID (वैकल्पिक)")}
            </label>
            <input
              type="text"
              value={payerUpiId}
              onChange={(e) => setPayerUpiId(e.target.value)}
              placeholder="yourname@okaxis"
              className="cm-input"
            />
          </div>

          <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200 p-3 space-y-2">
            <label className="text-[11px] font-black text-emerald-900 flex items-center justify-between">
              <span className="inline-flex items-center gap-1">
                <Tag className="h-3.5 w-3.5 text-[#00B86B]" />{" "}
                {tx("Deposit Promo Code (Optional)", "डिपॉज़िट प्रोमो कोड (वैकल्पिक)")}
              </span>
              <span className="text-[10px] font-mono text-emerald-700">WELCOME50 • DEPOSIT20</span>
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={promoCode}
                onChange={(e) => {
                  setPromoCode(e.target.value.toUpperCase());
                  if (promoPreview) setPromoPreview(null);
                }}
                placeholder={tx("e.g., WELCOME50", "उदा., WELCOME50")}
                className="cm-input text-xs font-mono uppercase py-1.5 flex-1 bg-white"
              />
              <button
                type="button"
                onClick={handleCheckPromo}
                className="cm-btn-secondary py-1.5 px-3 text-xs shrink-0"
              >
                {tx("Apply", "लागू करें")}
              </button>
            </div>
            {promoPreview && (
              <p className="text-[11px] font-bold text-[#009656]">✓ {promoPreview.message}</p>
            )}
          </div>

          <div>
            <label className="cm-label">{tx("Note (Optional)", "नोट (वैकल्पिक)")}</label>
            <input
              type="text"
              maxLength={150}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={tx("Paid via PhonePe", "PhonePe से भुगतान किया")}
              className="cm-input"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || settings.depositsEnabled === false}
            className="cm-btn-primary w-full py-3 text-sm"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {tx(
              `Submit ₹${Number(amount || 0).toLocaleString("en-IN")} Deposit for Approval`,
              `₹${Number(amount || 0).toLocaleString("en-IN")} डिपॉज़िट मंज़ूरी के लिए सबमिट करें`
            )}
          </button>
        </form>
      </div>

      {/* User Deposit Request History */}
      <div className="cm-card overflow-hidden">
        <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 text-sm font-black text-[#071B2D]">
          {tx(`Your Deposit Requests (${history.length})`, `आपके डिपॉज़िट अनुरोध (${history.length})`)}
        </div>
        <div className="divide-y divide-slate-100">
          {history.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              {tx(
                "No deposit requests submitted yet.",
                "अभी तक कोई डिपॉज़िट अनुरोध सबमिट नहीं किया गया है।"
              )}
            </div>
          ) : (
            history.map((d) => (
              <div key={d._id} className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <p className="font-black text-[#071B2D]">
                    ₹{Number(d.amount).toLocaleString("en-IN")}{" "}
                    <span className="font-mono text-[11px] font-semibold text-slate-500">
                      • UTR: {d.utrNumber}
                    </span>
                  </p>
                  <p className="text-[10px] text-slate-500">
                    {new Date(d.createdAt).toLocaleString("en-IN")}
                    {d.adminNote ? tx(` • Note: ${d.adminNote}`, ` • नोट: ${d.adminNote}`) : ""}
                  </p>
                </div>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-black ${
                    d.status === "APPROVED"
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      : d.status === "REJECTED"
                      ? "bg-rose-50 text-rose-600 border border-rose-200"
                      : "bg-amber-50 text-amber-800 border border-amber-200"
                  }`}
                >
                  {d.status === "APPROVED" ? (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  ) : d.status === "REJECTED" ? (
                    <XCircle className="h-3.5 w-3.5" />
                  ) : (
                    <Clock className="h-3.5 w-3.5" />
                  )}
                  {translateStatus(d.status)}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
