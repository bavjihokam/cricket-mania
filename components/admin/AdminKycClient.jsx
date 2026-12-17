"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { adminReviewKycAction } from "@/app/actions/payments";
import { useUIStore } from "@/stores/useUIStore";
import { ShieldCheck, CheckCircle2, XCircle, Loader2, Clock } from "lucide-react";

export default function AdminKycClient({ requests = [] }) {
  const router = useRouter();
  const addToast = useUIStore((s) => s.addToast);
  const [notes, setNotes] = useState({});
  const [busyId, setBusyId] = useState(null);

  async function review(kycId, decision) {
    setBusyId(kycId);
    try {
      const res = await adminReviewKycAction({
        kycId,
        decision,
        adminNote: notes[kycId] || "",
      });
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-black text-[#071B2D] flex items-center gap-2">
          <ShieldCheck className="h-6 w-6 text-[#00B86B]" /> KYC Verification Queue
        </h1>
        <p className="text-xs text-slate-500">
          Review submitted user PAN Card, Mobile, and Bank/UPI details. Every decision is audit logged.
        </p>
      </div>

      {requests.length === 0 ? (
        <div className="cm-card p-10 text-center text-xs text-slate-500">
          No KYC verification submissions yet.
        </div>
      ) : (
        <div className="space-y-3">
          {requests.map((k) => (
            <div key={k._id} className="cm-card p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-black text-[#071B2D]">
                    {k.fullName} <span className="text-slate-500 font-bold">(@{k.username})</span>
                  </p>
                  <p className="text-xs text-slate-500">
                    {k.email} • Mobile: {k.mobile || "—"} • DOB: {k.dob || "—"}
                  </p>
                </div>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-black ${
                    k.status === "APPROVED"
                      ? "bg-emerald-50 text-emerald-700"
                      : k.status === "REJECTED"
                      ? "bg-rose-50 text-rose-700"
                      : "bg-amber-50 text-amber-800"
                  }`}
                >
                  {k.status === "APPROVED" && <CheckCircle2 className="h-3.5 w-3.5" />}
                  {k.status === "REJECTED" && <XCircle className="h-3.5 w-3.5" />}
                  {k.status === "PENDING" && <Clock className="h-3.5 w-3.5" />}
                  {k.status}
                </span>
              </div>

              <div className="grid sm:grid-cols-4 gap-2 text-xs bg-slate-50 rounded-xl p-3 border border-slate-200/80">
                <div>
                  <p className="text-[10px] font-bold text-slate-400">PAN NUMBER</p>
                  <p className="font-mono font-black text-[#071B2D]">{k.panNumber}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400">UPI ID</p>
                  <p className="font-mono font-bold text-[#071B2D]">{k.upiId || "—"}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400">BANK / ACC</p>
                  <p className="font-bold text-[#071B2D] truncate">
                    {k.bankName ? `${k.bankName} • ${k.accountNumber}` : "—"}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400">IFSC</p>
                  <p className="font-mono font-bold text-[#071B2D]">{k.ifscCode || "—"}</p>
                </div>
              </div>

              {k.status === "PENDING" && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={notes[k._id] || ""}
                    onChange={(e) => setNotes({ ...notes, [k._id]: e.target.value })}
                    placeholder="Admin note / rejection reason (required if rejecting)"
                    className="cm-input text-xs flex-1 min-w-[200px]"
                  />
                  <button
                    type="button"
                    disabled={busyId === k._id}
                    onClick={() => review(k._id, "APPROVED")}
                    className="cm-btn-primary py-2 px-4 text-xs"
                  >
                    {busyId === k._id ? <Loader2 className="h-4 w-4 animate-spin" /> : "Approve KYC"}
                  </button>
                  <button
                    type="button"
                    disabled={busyId === k._id}
                    onClick={() => review(k._id, "REJECTED")}
                    className="rounded-xl bg-rose-600 hover:bg-rose-700 text-white px-4 py-2 text-xs font-bold"
                  >
                    Reject
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
