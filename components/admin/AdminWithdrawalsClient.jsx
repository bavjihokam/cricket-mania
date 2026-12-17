"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { adminReviewWithdrawalAction } from "@/app/actions/payments";
import { useUIStore } from "@/stores/useUIStore";
import { CheckCircle2, XCircle, Loader2, X } from "lucide-react";

export default function AdminWithdrawalsClient({ requests }) {
  const router = useRouter();
  const addToast = useUIStore((s) => s.addToast);
  const [statusTab, setStatusTab] = useState("PENDING");
  const [busyId, setBusyId] = useState(null);
  const [modal, setModal] = useState(null); // { req, decision: "APPROVED" | "REJECTED" }
  const [payoutUtr, setPayoutUtr] = useState("");
  const [adminNote, setAdminNote] = useState("");

  const filtered = (requests || []).filter((r) => statusTab === "ALL" || r.status === statusTab);
  const pendingCount = requests.filter((r) => r.status === "PENDING").length;

  async function submitDecision(e) {
    e.preventDefault();
    if (!modal) return;
    setBusyId(modal.req._id);
    try {
      const res = await adminReviewWithdrawalAction({
        requestId: modal.req._id,
        decision: modal.decision,
        payoutUtr,
        adminNote,
      });
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) {
        setModal(null);
        setPayoutUtr("");
        setAdminNote("");
        router.refresh();
      }
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-black text-[#071B2D]">
          Withdrawal Payout Queue ({pendingCount} Pending)
        </h1>
        <p className="text-xs text-slate-500">
          Approve payouts with bank/UPI Payout UTR, or Reject to atomically refund locked funds to the user&apos;s wallet.
        </p>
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
              <th className="px-3 py-3">Payout Destination</th>
              <th className="px-3 py-3">Status</th>
              <th className="px-3 py-3">Requested</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                  No withdrawal requests in this view.
                </td>
              </tr>
            ) : (
              filtered.map((w) => (
                <tr key={w._id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-extrabold text-[#071B2D]">@{w.username}</td>
                  <td className="px-3 py-3 text-right font-black text-[#071B2D] tabular-nums">
                    ₹{Number(w.amount).toLocaleString("en-IN")}
                  </td>
                  <td className="px-3 py-3">
                    {w.payoutMethod === "UPI" ? (
                      <div>
                        <span className="rounded bg-emerald-50 text-emerald-700 px-1.5 py-0.5 text-[10px] font-bold mr-1">
                          UPI
                        </span>
                        <span className="font-mono font-bold">{w.upiId}</span>
                      </div>
                    ) : (
                      <div className="text-[11px]">
                        <p className="font-bold">{w.accountHolder} ({w.bankName})</p>
                        <p className="font-mono text-slate-500">
                          A/C: {w.accountNumber} • IFSC: {w.ifscCode}
                        </p>
                      </div>
                    )}
                    {w.payoutUtr && (
                      <p className="text-[10px] font-bold text-[#009656] mt-0.5">
                        Payout UTR: {w.payoutUtr}
                      </p>
                    )}
                  </td>
                  <td className="px-3 py-3">
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-black">
                      {w.status}
                    </span>
                    {w.adminNote && <p className="text-[10px] text-slate-500 mt-0.5">{w.adminNote}</p>}
                  </td>
                  <td className="px-3 py-3 text-[11px] text-slate-500 whitespace-nowrap">
                    {new Date(w.createdAt).toLocaleString("en-IN")}
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                    {w.status === "PENDING" ? (
                      <>
                        <button
                          onClick={() => {
                            setModal({ req: w, decision: "APPROVED" });
                            setPayoutUtr("");
                            setAdminNote("Payout transferred");
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#00B86B] hover:bg-[#009656] text-white px-2.5 py-1.5 text-[11px] font-bold"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Pay &amp; Approve
                        </button>
                        <button
                          onClick={() => {
                            setModal({ req: w, decision: "REJECTED" });
                            setAdminNote("");
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 px-2.5 py-1.5 text-[11px] font-bold"
                        >
                          <XCircle className="h-3.5 w-3.5" /> Reject &amp; Refund
                        </button>
                      </>
                    ) : (
                      <span className="text-[10px] text-slate-400">by @{w.reviewedBy || "admin"}</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {modal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form onSubmit={submitDecision} className="bg-white rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-[#071B2D]">
                {modal.decision === "APPROVED"
                  ? `Mark ₹${modal.req.amount} Paid (@${modal.req.username})`
                  : `Reject & Refund ₹${modal.req.amount} (@${modal.req.username})`}
              </h3>
              <button type="button" onClick={() => setModal(null)}><X className="h-4 w-4" /></button>
            </div>

            {modal.decision === "APPROVED" && (
              <div>
                <label className="cm-label">Payout UTR / IMPS Reference Number</label>
                <input
                  required
                  minLength={6}
                  value={payoutUtr}
                  onChange={(e) => setPayoutUtr(e.target.value.toUpperCase())}
                  placeholder="e.g., 435198761234"
                  className="cm-input font-mono uppercase"
                />
              </div>
            )}

            <div>
              <label className="cm-label">
                {modal.decision === "APPROVED" ? "Admin Note (Optional)" : "Rejection Reason (Mandatory)"}
              </label>
              <input
                required={modal.decision === "REJECTED"}
                minLength={modal.decision === "REJECTED" ? 4 : 0}
                value={adminNote}
                onChange={(e) => setAdminNote(e.target.value)}
                placeholder={
                  modal.decision === "APPROVED"
                    ? "Transferred via UPI"
                    : "e.g., Invalid UPI ID — full amount refunded to wallet"
                }
                className="cm-input text-xs"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setModal(null)} className="cm-btn-outline text-xs">Cancel</button>
              <button
                type="submit"
                disabled={Boolean(busyId)}
                className={`cm-btn-primary text-xs ${
                  modal.decision === "REJECTED" ? "bg-rose-600 hover:bg-rose-700" : ""
                }`}
              >
                {busyId && <Loader2 className="h-4 w-4 animate-spin" />}
                {modal.decision === "APPROVED" ? "Confirm Paid" : "Confirm Reject & Refund"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
