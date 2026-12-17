"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { submitKycAction } from "@/app/actions/payments";
import { useLang } from "@/components/common/LangProvider";
import { useUIStore } from "@/stores/useUIStore";
import {
  ShieldCheck,
  CheckCircle2,
  Clock,
  XCircle,
  Loader2,
  Phone,
  Mail,
  CreditCard,
  Building2,
} from "lucide-react";

export default function KycClient({ user, kyc }) {
  const router = useRouter();
  const addToast = useUIStore((s) => s.addToast);
  const { tx, translateStatus } = useLang();
  const status = kyc?.status || "NOT_SUBMITTED";
  const isApproved = status === "APPROVED";

  const [form, setForm] = useState({
    fullName: kyc?.fullName || user?.displayName || "",
    panNumber: kyc?.panNumber || "",
    dob: kyc?.dob || "",
    mobile: kyc?.mobile || user?.mobile || "",
    upiId: kyc?.upiId || "",
    bankName: kyc?.bankName || "",
    accountNumber: kyc?.accountNumber || "",
    ifscCode: kyc?.ifscCode || "",
  });
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await submitKycAction(form);
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Status Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-[#071321] via-[#071B2D] to-[#0E314E] text-white p-6 shadow-xl flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1.5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 px-3 py-1 text-[11px] font-black text-[#00D97E]">
            <ShieldCheck className="h-3.5 w-3.5" />{" "}
            {tx("DREAM11-GRADE KYC VERIFICATION", "DREAM11-स्तरीय KYC सत्यापन")}
          </span>
          <h1 className="text-2xl font-black">
            {tx(
              "Verify Account & Unlock Fast Withdrawals",
              "खाता सत्यापित करें और तेज़ निकासी अनलॉक करें"
            )}
          </h1>
          <p className="text-xs text-slate-300">
            {tx(
              "Verify your Mobile, Email, PAN Card, and Bank/UPI details once for instant audited winnings payouts.",
              "जीत की तुरंत निकासी के लिए अपना मोबाइल, ईमेल, PAN कार्ड और बैंक/UPI विवरण एक बार सत्यापित करें।"
            )}
          </p>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-black ${
            status === "APPROVED"
              ? "bg-emerald-500 text-white"
              : status === "PENDING"
              ? "bg-amber-400 text-[#071B2D]"
              : status === "REJECTED"
              ? "bg-rose-500 text-white"
              : "bg-white/15 text-white"
          }`}
        >
          {status === "APPROVED" && <CheckCircle2 className="h-4 w-4" />}
          {status === "PENDING" && <Clock className="h-4 w-4" />}
          {status === "REJECTED" && <XCircle className="h-4 w-4" />}
          {translateStatus(status)}
        </span>
      </div>

      {/* 4 Verification Step Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { key: "email", icon: Mail, label: tx("Email", "ईमेल"), value: user?.email, done: Boolean(user?.email) },
          {
            key: "mobile",
            icon: Phone,
            label: tx("Mobile", "मोबाइल"),
            value: form.mobile || tx("Add below", "नीचे जोड़ें"),
            done: Boolean(form.mobile),
          },
          {
            key: "pan",
            icon: CreditCard,
            label: tx("PAN Card", "PAN कार्ड"),
            value: kyc?.panNumber || tx("Pending", "लंबित"),
            done: isApproved,
          },
          {
            key: "bank",
            icon: Building2,
            label: tx("Bank / UPI", "बैंक / UPI"),
            value: kyc?.upiId || kyc?.bankName || tx("Pending", "लंबित"),
            done: isApproved,
          },
        ].map((step) => {
          const Icon = step.icon;
          return (
            <div key={step.key} className="cm-card p-3.5 space-y-1">
              <div className="flex items-center justify-between">
                <Icon className="h-4 w-4 text-[#00B86B]" />
                {step.done ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                ) : (
                  <Clock className="h-4 w-4 text-amber-500" />
                )}
              </div>
              <p className="text-xs font-black text-[#071B2D]">{step.label}</p>
              <p className="text-[10px] text-slate-500 truncate">{step.value}</p>
            </div>
          );
        })}
      </div>

      {status === "REJECTED" && kyc?.adminNote && (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 text-xs font-bold text-rose-700">
          {tx(
            `Rejection Reason: ${kyc.adminNote} — Please fix the details below and resubmit.`,
            `अस्वीकृति का कारण: ${kyc.adminNote} — कृपया नीचे दिए गए विवरण सुधारें और दोबारा सबमिट करें।`
          )}
        </div>
      )}

      {/* KYC Form */}
      <form onSubmit={handleSubmit} className="cm-card p-6 space-y-5">
        <h2 className="text-base font-black text-[#071B2D]">
          {tx("PAN & Payout Account Details", "PAN और निकासी खाते का विवरण")}
        </h2>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {tx("Full Name (as on PAN) *", "पूरा नाम (PAN के अनुसार) *")}
            </label>
            <input
              type="text"
              required
              disabled={isApproved}
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              className="cm-input"
              placeholder={tx("e.g., Rohit Sharma", "उदा., रोहित शर्मा")}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {tx("PAN Number *", "PAN नंबर *")}
            </label>
            <input
              type="text"
              required
              disabled={isApproved}
              maxLength={10}
              value={form.panNumber}
              onChange={(e) => setForm({ ...form, panNumber: e.target.value.toUpperCase() })}
              className="cm-input font-mono uppercase"
              placeholder="ABCDE1234F"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {tx("Date of Birth *", "जन्म तिथि *")}
            </label>
            <input
              type="date"
              required
              disabled={isApproved}
              value={form.dob}
              onChange={(e) => setForm({ ...form, dob: e.target.value })}
              className="cm-input"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {tx("Mobile Number", "मोबाइल नंबर")}
            </label>
            <input
              type="text"
              disabled={isApproved}
              value={form.mobile}
              onChange={(e) => setForm({ ...form, mobile: e.target.value })}
              className="cm-input"
              placeholder="9876543210"
            />
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 space-y-3">
          <p className="text-xs font-black text-[#071B2D]">
            {tx("Verified Payout Account (UPI ID or Bank)", "सत्यापित निकासी खाता (UPI ID या बैंक)")}
          </p>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {tx("UPI ID", "UPI ID")}
              </label>
              <input
                type="text"
                disabled={isApproved}
                value={form.upiId}
                onChange={(e) => setForm({ ...form, upiId: e.target.value })}
                className="cm-input"
                placeholder="yourname@okaxis"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {tx("Bank Name (Optional)", "बैंक का नाम (वैकल्पिक)")}
              </label>
              <input
                type="text"
                disabled={isApproved}
                value={form.bankName}
                onChange={(e) => setForm({ ...form, bankName: e.target.value })}
                className="cm-input"
                placeholder={tx("State Bank of India", "भारतीय स्टेट बैंक (SBI)")}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {tx("Account Number (Optional)", "खाता संख्या (वैकल्पिक)")}
              </label>
              <input
                type="text"
                disabled={isApproved}
                value={form.accountNumber}
                onChange={(e) => setForm({ ...form, accountNumber: e.target.value })}
                className="cm-input font-mono"
                placeholder="123456789012"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {tx("IFSC Code (Optional)", "IFSC कोड (वैकल्पिक)")}
              </label>
              <input
                type="text"
                disabled={isApproved}
                maxLength={11}
                value={form.ifscCode}
                onChange={(e) => setForm({ ...form, ifscCode: e.target.value.toUpperCase() })}
                className="cm-input font-mono uppercase"
                placeholder="SBIN0001234"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <Link href="/withdraw" className="text-xs font-bold text-[#00B86B] hover:underline">
            {tx("← Go to Withdraw Winnings", "← जीत की निकासी पर जाएं")}
          </Link>
          {!isApproved && (
            <button type="submit" disabled={submitting} className="cm-btn-primary text-xs px-6">
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {status === "PENDING"
                ? tx("Update Pending KYC", "लंबित KYC अपडेट करें")
                : tx("Submit KYC for Verification", "सत्यापन के लिए KYC सबमिट करें")}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
