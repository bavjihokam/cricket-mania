"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { adminSaveRealTeamAction } from "@/app/actions/admin";
import { useUIStore } from "@/stores/useUIStore";
import { Plus, Loader2 } from "lucide-react";

export default function AdminTeamsClient({ teams }) {
  const router = useRouter();
  const addToast = useUIStore((s) => s.addToast);
  const [form, setForm] = useState({
    name: "",
    shortName: "",
    primaryColor: "#071B2D",
    secondaryColor: "#00B86B",
    logoUrl: "/images/teams/default.svg",
  });
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await adminSaveRealTeamAction(form);
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) {
        setForm({
          name: "",
          shortName: "",
          primaryColor: "#071B2D",
          secondaryColor: "#00B86B",
          logoUrl: "/images/teams/default.svg",
        });
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-black text-[#071B2D]">Real-World Cricket Teams</h1>
        <p className="text-xs text-slate-500">Manage international &amp; franchise squads, crests, and colors.</p>
      </div>

      <form onSubmit={submit} className="cm-card p-5 grid sm:grid-cols-5 gap-3 items-end">
        <div>
          <label className="cm-label">Team Name</label>
          <input
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="Sri Lanka"
            className="cm-input text-xs"
          />
        </div>
        <div>
          <label className="cm-label">Short Code</label>
          <input
            required
            maxLength={6}
            value={form.shortName}
            onChange={(e) => setForm({ ...form, shortName: e.target.value.toUpperCase() })}
            placeholder="SL"
            className="cm-input text-xs uppercase"
          />
        </div>
        <div>
          <label className="cm-label">Primary Color</label>
          <input
            type="color"
            value={form.primaryColor}
            onChange={(e) => setForm({ ...form, primaryColor: e.target.value })}
            className="h-10 w-full rounded-xl border border-slate-300 px-1"
          />
        </div>
        <div>
          <label className="cm-label">Logo URL</label>
          <input
            value={form.logoUrl}
            onChange={(e) => setForm({ ...form, logoUrl: e.target.value })}
            className="cm-input text-xs"
          />
        </div>
        <button type="submit" disabled={busy} className="cm-btn-primary text-xs h-10">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
          Add Team
        </button>
      </form>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {teams.map((t) => (
          <div key={t._id} className="cm-card p-4 flex items-center gap-3.5">
            <img
              src={t.logoUrl || "/images/teams/default.svg"}
              alt={t.shortName}
              className="h-12 w-12 rounded-full ring-2 ring-slate-100"
            />
            <div className="min-w-0">
              <p className="text-sm font-black text-[#071B2D]">{t.name}</p>
              <p className="text-xs text-slate-500 font-bold">
                {t.shortName} • {t.playerCount || 0} Players
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
