"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { adminAssignUserRoleAction } from "@/app/actions/admin";
import { ROLE_PERMISSIONS, ROLE_META } from "@/lib/permissions";
import { useUIStore } from "@/stores/useUIStore";
import { KeyRound, Loader2 } from "lucide-react";

export default function AdminRolesClient({ users }) {
  const router = useRouter();
  const addToast = useUIStore((s) => s.addToast);
  const [form, setForm] = useState({
    userId: users[0]?._id || "",
    role: "SUPPORT",
    reason: "",
  });
  const [busy, setBusy] = useState(false);

  async function assignRole(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await adminAssignUserRoleAction(form);
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) {
        setForm({ ...form, reason: "" });
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-[#071B2D]">Role-Based Access Control (RBAC)</h1>
        <p className="text-xs text-slate-500">
          Server-enforced permissions matrix across all 6 roles. Restricted to SUPER_ADMIN.
        </p>
      </div>

      <form onSubmit={assignRole} className="cm-card p-5 space-y-4 max-w-2xl">
        <h2 className="text-sm font-black text-[#071B2D] flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-[#00B86B]" /> Assign User Role
        </h2>
        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className="cm-label">User Account</label>
            <select
              value={form.userId}
              onChange={(e) => setForm({ ...form, userId: e.target.value })}
              className="cm-input text-xs"
            >
              {users.map((u) => (
                <option key={u._id} value={u._id}>
                  @{u.username} — current: {u.role}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="cm-label">Target Role</label>
            <select
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
              className="cm-input text-xs"
            >
              {Object.keys(ROLE_PERMISSIONS).map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label className="cm-label">Mandatory Audit Reason</label>
          <input
            required
            minLength={4}
            value={form.reason}
            onChange={(e) => setForm({ ...form, reason: e.target.value })}
            placeholder="e.g., Promoted to Match Manager for T20 series operations"
            className="cm-input text-xs"
          />
        </div>
        <button type="submit" disabled={busy} className="cm-btn-primary text-xs">
          {busy && <Loader2 className="h-4 w-4 animate-spin" />}
          Update Role &amp; Record Audit Log
        </button>
      </form>

      {/* Permissions Matrix */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {Object.entries(ROLE_PERMISSIONS).map(([role, perms]) => (
          <div key={role} className="cm-card p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-extrabold ${ROLE_META[role]?.badgeClass || ""}`}>
                {role}
              </span>
              <span className="text-[11px] font-bold text-slate-400">{perms.length} perms</span>
            </div>
            <div className="flex flex-wrap gap-1">
              {perms.length === 0 ? (
                <span className="text-[11px] text-slate-400">Player App routes only</span>
              ) : (
                perms.map((p) => (
                  <span
                    key={p}
                    className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-mono text-slate-700"
                  >
                    {p}
                  </span>
                ))
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
