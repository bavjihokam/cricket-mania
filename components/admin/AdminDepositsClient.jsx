"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { adminReviewDepositAction } from "@/app/actions/payments";
import { useUIStore } from "@/stores/useUIStore";
import { CheckCircle2, XCircle, Search, Loader2, X } from "lucide-react";

export default function AdminDepositsClient({ requests }) {
  const router = useRouter();
  const addToast = useUIStore((s) => s.addToast);
  const [statusTab, setStatusTab] = useState("PENDING");
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [rejectModal, setRejectModal] = useState(null);
  const [rejectNote, setRejectNote] = useState("");

  const filtered = (requests || []).filter((r) => {
    if (statusTab !== "ALL" && r.status !== statusTab) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      (r.username || "").toLowerCase().includes(q) ||
      (r.utrNumber || "").toLowerCase().includes(q) ||
      (r.payerUpiId || "").toLowerCase().includes(q)
    );
  });

  const pendingCount = requests.filter((r) => r.status === "PENDING").length;

  async function approve(req) {
    setBusyId(req._id);
    try {
      const res = await adminReviewDepositAction({
        requestId: req._id,
        decision: "APPROVED",
        adminNote: "UTR verified in bank statement",
      });
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function submitReject(e) {
    e.preventDefault();
    if (!rejectModal) return;
    setBusyId(rejectModal._id);
    try {
      const res = await adminReviewDepositAction({
        requestId: rejectModal._id,
        decision: "REJECTED",
        adminNote: rejectNote,
      });
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) {
        setRejectModal(null);
        setRejectNote("");
        router.refresh();
      }
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-[#071B2D]">
            Manual UPI Deposits ({pendingCount} Pending)
          </h1>
          <p className="text-xs text-slate-500">
            Verify unique UTR numbers before crediting INR ₹ balance atomically.
          </p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search UTR or @username..."
            className="cm-input pl-9 py-2 text-xs"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {["PENDING", "APPROVED", "REJECTED", "ALL"].map((t) => (
          <button
            key={t}
            onClick={() => setStatusTab(t)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition ${
              statusTab === t
                ? "bg-[#071B2D] text-white border-[#071B2D]"
                : "bg-white text-slate-600 border-slate-200"
            }`}
          >
            {t} ({t === "ALL" ? requests.length : requests.filter((r) => r.status === t).length})
          </button>
        ))}
      </div>

      <div className="cm-card overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-[10px] font-extrabold uppercase text-slate-500 border-b border-slate-200">
            <tr>
              <th className="px-4 py-3">User</th>
              <th className="px-3 py-3 text-right">Amount</th>
              <th className="px-3 py-3">UTR Reference</th>
              <th className="px-3 py-3">Status</th>
              <th className="px-3 py-3">Submitted</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                  No deposit requests in this view.
                </td>
              </tr>
            ) : (
              filtered.map((r) => (
                <tr key={r._id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <p className="font-extrabold text-[#071B2D]">@{r.username}</p>
                    {r.payerUpiId && <p className="text-[10px] text-slate-500">From: {r.payerUpiId}</p>}
                  </td>
                  <td className="px-3 py-3 text-right font-black text-[#009656] tabular-nums">
                    ₹{Number(r.amount).toLocaleString("en-IN")}
                  </td>
                  <td className="px-3 py-3">
                    <span className="font-mono font-bold text-[#071B2D]">{r.utrNumber}</span>
                    {r.note && <p className="text-[10px] text-slate-500">{r.note}</p>}
                  </td>
                  <td className="px-3 py-3">
                    <span className="rounded-full px-2 py-0.5 text-[10px] font-black bg-slate-100">
                      {r.status}
                    </span>
                    {r.adminNote && <p className="text-[10px] text-slate-500 mt-0.5">{r.adminNote}</p>}
                  </td>
                  <td className="px-3 py-3 text-[11px] text-slate-500 whitespace-nowrap">
                    {new Date(r.createdAt).toLocaleString("en-IN")}
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                    {r.status === "PENDING" ? (
                      <>
                        <button
                          disabled={busyId === r._id}
                          onClick={() => approve(r)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#00B86B] hover:bg-[#009656] text-white px-2.5 py-1.5 text-[11px] font-bold"
                        >
                          {busyId === r._id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          )}
                          Approve
                        </button>
                        <button
                          disabled={busyId === r._id}
                          onClick={() => {
                            setRejectModal(r);
                            setRejectNote("");
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 px-2.5 py-1.5 text-[11px] font-bold"
                        >
                          <XCircle className="h-3.5 w-3.5" /> Reject
                        </button>
                      </>
                    ) : (
                      <span className="text-[10px] text-slate-400">
                        by @{r.reviewedBy || "admin"}
                      </span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {rejectModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form onSubmit={submitReject} className="bg-white rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-[#071B2D]">
                Reject ₹{rejectModal.amount} Deposit (@{rejectModal.username})
              </h3>
              <button type="button" onClick={() => setRejectModal(null)}><X className="h-4 w-4" /></button>
            </div>
            <div>
              <label className="cm-label">Rejection Reason (shown to user &amp; logged)</label>
              <input
                required
                minLength={4}
                value={rejectNote}
                onChange={(e) => setRejectNote(e.target.value)}
                placeholder="e.g., UTR not found in UPI statement / amount mismatch"
                className="cm-input text-xs"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRejectModal(null)} className="cm-btn-outline text-xs">Cancel</button>
              <button type="submit" disabled={Boolean(busyId)} className="cm-btn-primary bg-rose-600 hover:bg-rose-700 text-xs">
                Confirm Rejection
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
