"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { adminCreateCouponAction, adminToggleCouponAction } from "@/app/actions/dream11";
import { useUIStore } from "@/stores/useUIStore";
import { Tag, Plus, Loader2 } from "lucide-react";

export default function AdminCouponsClient({ coupons = [] }) {
  const router = useRouter();
  const addToast = useUIStore((s) => s.addToast);
  const [form, setForm] = useState({
    code: "",
    title: "",
    scope: "CONTEST",
    discountType: "FLAT",
    discountValue: 25,
    maxDiscount: 100,
    minAmount: 50,
  });
  const [saving, setSaving] = useState(false);

  async function handleCreate(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await adminCreateCouponAction(form);
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) {
        setForm({ ...form, code: "", title: "" });
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleToggle(c) {
    const res = await adminToggleCouponAction({ couponId: c._id, isActive: !c.isActive });
    addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
    if (res.ok) router.refresh();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-[#071B2D] flex items-center gap-2">
          <Tag className="h-6 w-6 text-[#00B86B]" /> Promo Codes &amp; Discount Passes
        </h1>
        <p className="text-xs text-slate-500">
          Manage contest discount passes and deposit bonus promo codes.
        </p>
      </div>

      <form onSubmit={handleCreate} className="cm-card p-5 space-y-4 max-w-3xl">
        <h2 className="text-sm font-black text-[#071B2D] flex items-center gap-1.5">
          <Plus className="h-4 w-4 text-[#00B86B]" /> Create New Promo Code
        </h2>
        <div className="grid sm:grid-cols-3 gap-3">
          <div>
            <label className="cm-label">Code</label>
            <input
              required
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
              placeholder="IPL50"
              className="cm-input font-mono uppercase text-xs"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="cm-label">Title</label>
            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="₹50 OFF Grand League Entry"
              className="cm-input text-xs"
            />
          </div>
          <div>
            <label className="cm-label">Scope</label>
            <select
              value={form.scope}
              onChange={(e) => setForm({ ...form, scope: e.target.value })}
              className="cm-input text-xs"
            >
              <option value="CONTEST">Contest Entry</option>
              <option value="DEPOSIT">UPI Deposit Bonus</option>
              <option value="ALL">Both</option>
            </select>
          </div>
          <div>
            <label className="cm-label">Discount Type</label>
            <select
              value={form.discountType}
              onChange={(e) => setForm({ ...form, discountType: e.target.value })}
              className="cm-input text-xs"
            >
              <option value="FLAT">Flat ₹</option>
              <option value="PERCENT">Percentage %</option>
            </select>
          </div>
          <div>
            <label className="cm-label">Value ({form.discountType === "PERCENT" ? "%" : "₹"})</label>
            <input
              type="number"
              min={1}
              value={form.discountValue}
              onChange={(e) => setForm({ ...form, discountValue: Number(e.target.value) })}
              className="cm-input text-xs"
            />
          </div>
          <div>
            <label className="cm-label">Max Discount (₹)</label>
            <input
              type="number"
              min={1}
              value={form.maxDiscount}
              onChange={(e) => setForm({ ...form, maxDiscount: Number(e.target.value) })}
              className="cm-input text-xs"
            />
          </div>
          <div>
            <label className="cm-label">Min Order / Entry (₹)</label>
            <input
              type="number"
              min={0}
              value={form.minAmount}
              onChange={(e) => setForm({ ...form, minAmount: Number(e.target.value) })}
              className="cm-input text-xs"
            />
          </div>
        </div>
        <button type="submit" disabled={saving} className="cm-btn-primary text-xs">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create Promo Code"}
        </button>
      </form>

      <div className="cm-card overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-[10px] font-extrabold uppercase text-slate-500 border-b border-slate-200">
            <tr>
              <th className="px-4 py-3">Code</th>
              <th className="px-3 py-3">Title</th>
              <th className="px-3 py-3">Scope</th>
              <th className="px-3 py-3">Discount</th>
              <th className="px-3 py-3">Min ₹</th>
              <th className="px-3 py-3">Uses</th>
              <th className="px-4 py-3 text-right">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {coupons.map((c) => (
              <tr key={c._id}>
                <td className="px-4 py-3 font-mono font-black text-[#071B2D]">{c.code}</td>
                <td className="px-3 py-3 font-bold text-slate-700">{c.title}</td>
                <td className="px-3 py-3">
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold">{c.scope}</span>
                </td>
                <td className="px-3 py-3 font-extrabold text-[#009656]">
                  {c.discountType === "PERCENT" ? `${c.discountValue}% (max ₹${c.maxDiscount})` : `₹${c.discountValue}`}
                </td>
                <td className="px-3 py-3">₹{c.minAmount || 0}</td>
                <td className="px-3 py-3">{c.usedCount || 0}</td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleToggle(c)}
                    className={`rounded-xl px-3 py-1 text-[11px] font-black ${
                      c.isActive
                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                        : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {c.isActive ? "ACTIVE" : "PAUSED"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
