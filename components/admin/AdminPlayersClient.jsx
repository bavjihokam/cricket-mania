"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { adminSavePlayerAction } from "@/app/actions/admin";
import { adminDeletePlayerAction, adminBulkAdjustPlayerCreditsAction } from "@/app/actions/admin-deep";
import { useUIStore } from "@/stores/useUIStore";
import PlayerAvatar from "@/components/common/PlayerAvatar";
import { Plus, Loader2, Search, Upload, Edit3, X, Trash2 } from "lucide-react";

export default function AdminPlayersClient({ players, teams }) {
  const router = useRouter();
  const addToast = useUIStore((s) => s.addToast);
  const [search, setSearch] = useState("");
  const [teamFilter, setTeamFilter] = useState("ALL");
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [form, setForm] = useState({
    name: "",
    shortName: "",
    realTeamId: teams[0]?._id || "",
    category: "BAT",
    credits: 8.5,
    battingStyle: "Right-hand bat",
    bowlingStyle: "",
    avatarUrl: "",
    isAvailable: true,
  });

  const [editModal, setEditModal] = useState(null);

  async function uploadPhoto(file, slugHint, onUrl) {
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("slug", slugHint || "player");
      const res = await fetch("/api/admin/upload-player-photo", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        addToast(data.error || "Upload failed", "error");
        return;
      }
      onUrl(data.url);
      addToast("Player photo uploaded!", "success");
    } finally {
      setUploading(false);
    }
  }

  async function submitCreate(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await adminSavePlayerAction(form);
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) {
        setForm({ ...form, name: "", shortName: "", avatarUrl: "" });
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function submitEdit(e) {
    e.preventDefault();
    if (!editModal) return;
    setBusy(true);
    try {
      const res = await adminSavePlayerAction({
        playerId: editModal._id,
        name: editModal.name,
        shortName: editModal.shortName,
        realTeamId: editModal.realTeamId,
        category: editModal.category,
        credits: Number(editModal.credits),
        battingStyle: editModal.battingStyle || "",
        bowlingStyle: editModal.bowlingStyle || "",
        avatarUrl: editModal.avatarUrl || "",
        isAvailable: editModal.isAvailable !== false,
      });
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) {
        setEditModal(null);
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleDeletePlayer(player) {
    const reason = window.prompt(`Audit reason to delete player "${player.name}":`);
    if (!reason || reason.trim().length < 4) return;
    setBusy(true);
    try {
      const res = await adminDeletePlayerAction({ playerId: player._id, reason });
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) {
        setEditModal(null);
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function bulkCredits(delta) {
    const reason = window.prompt(`Audit reason to adjust credits by ${delta > 0 ? "+" : ""}${delta} for ${teamFilter === "ALL" ? "ALL teams" : "selected team"}:`);
    if (!reason || reason.trim().length < 4) return;
    setBusy(true);
    try {
      const res = await adminBulkAdjustPlayerCreditsAction({ teamId: teamFilter, delta, reason });
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) router.refresh();
    } finally {
      setBusy(false);
    }
  }

  const filtered = (players || []).filter((p) => {
    if (teamFilter !== "ALL" && p.realTeamId !== teamFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return p.name.toLowerCase().includes(q) || (p.teamShortName || "").toLowerCase().includes(q);
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-black text-[#071B2D]">Player Database &amp; Portraits</h1>
        <p className="text-xs text-slate-500">
          Add/edit cricketers, upload real player photos, assign categories (WK/BAT/AR/BOWL), and configure credits.
        </p>
      </div>

      {/* Create Player Form */}
      <form onSubmit={submitCreate} className="cm-card p-5 space-y-3">
        <div className="grid sm:grid-cols-6 gap-3 items-end">
          <div className="sm:col-span-2">
            <label className="cm-label">Player Full Name</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Shubman Gill"
              className="cm-input text-xs"
            />
          </div>
          <div>
            <label className="cm-label">Short Name</label>
            <input
              required
              value={form.shortName}
              onChange={(e) => setForm({ ...form, shortName: e.target.value })}
              placeholder="S. Gill"
              className="cm-input text-xs"
            />
          </div>
          <div>
            <label className="cm-label">Real Team</label>
            <select
              value={form.realTeamId}
              onChange={(e) => setForm({ ...form, realTeamId: e.target.value })}
              className="cm-input text-xs"
            >
              {teams.map((t) => (
                <option key={t._id} value={t._id}>{t.shortName} — {t.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="cm-label">Role &amp; Credits</label>
            <div className="flex gap-1.5">
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="cm-input text-xs px-2"
              >
                <option value="WK">WK</option>
                <option value="BAT">BAT</option>
                <option value="AR">AR</option>
                <option value="BOWL">BOWL</option>
              </select>
              <input
                type="number"
                step="0.5"
                min="5"
                max="15"
                value={form.credits}
                onChange={(e) => setForm({ ...form, credits: Number(e.target.value) })}
                className="cm-input text-xs w-20"
              />
            </div>
          </div>
          <button type="submit" disabled={busy || uploading} className="cm-btn-primary text-xs h-10">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            Add Player
          </button>
        </div>

        <div className="grid sm:grid-cols-12 gap-3 items-center pt-1">
          <div className="sm:col-span-8">
            <label className="cm-label">Player Photo URL (optional — or upload below)</label>
            <input
              value={form.avatarUrl}
              onChange={(e) => setForm({ ...form, avatarUrl: e.target.value })}
              placeholder="/images/players/ind-shubman-gill.jpg or https://..."
              className="cm-input text-xs"
            />
          </div>
          <div className="sm:col-span-4 flex items-end gap-2 pt-4">
            <label className="cm-btn-outline text-xs cursor-pointer flex-1 justify-center">
              {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
              Upload Photo
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) =>
                  uploadPhoto(e.target.files?.[0], form.name, (url) =>
                    setForm((prev) => ({ ...prev, avatarUrl: url }))
                  )
                }
              />
            </label>
            {form.avatarUrl && (
              <PlayerAvatar name={form.name || "P"} avatarUrl={form.avatarUrl} size="md" />
            )}
          </div>
        </div>
      </form>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter players..."
            className="cm-input pl-9 py-2 text-xs"
          />
        </div>
        <select
          value={teamFilter}
          onChange={(e) => setTeamFilter(e.target.value)}
          className="cm-input py-2 text-xs w-auto"
        >
          <option value="ALL">All Teams ({players.length})</option>
          {teams.map((t) => (
            <option key={t._id} value={t._id}>{t.name}</option>
          ))}
        </select>
        <div className="flex items-center gap-1.5">
          <button type="button" disabled={busy} onClick={() => bulkCredits(-0.5)} className="cm-btn-outline py-2 px-2.5 text-xs">
            Bulk -0.5 Cr
          </button>
          <button type="button" disabled={busy} onClick={() => bulkCredits(0.5)} className="cm-btn-outline py-2 px-2.5 text-xs">
            Bulk +0.5 Cr
          </button>
        </div>
      </div>

      {/* Players Table */}
      <div className="cm-card overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-[10px] font-extrabold uppercase text-slate-500 border-b border-slate-200">
            <tr>
              <th className="px-4 py-3">Player</th>
              <th className="px-3 py-3">Team</th>
              <th className="px-3 py-3">Role</th>
              <th className="px-3 py-3 text-center">Credits</th>
              <th className="px-3 py-3 text-center">Sel %</th>
              <th className="px-3 py-3 text-center">Status</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((p) => (
              <tr key={p._id} className="hover:bg-slate-50">
                <td className="px-4 py-2.5">
                  <div className="flex items-center gap-2.5">
                    <PlayerAvatar
                      name={p.name}
                      avatarUrl={p.avatarUrl}
                      teamShortName={p.teamShortName}
                      size="sm"
                    />
                    <div>
                      <p className="font-extrabold text-[#071B2D]">{p.name}</p>
                      <p className="text-[10px] text-slate-400">
                        {p.avatarUrl ? "Photo set ✓" : "Initials fallback"}
                      </p>
                    </div>
                  </div>
                </td>
                <td className="px-3 py-2.5 font-bold">{p.teamShortName}</td>
                <td className="px-3 py-2.5">
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold">{p.category}</span>
                </td>
                <td className="px-3 py-2.5 text-center font-black">{p.credits}</td>
                <td className="px-3 py-2.5 text-center text-slate-500">{p.selectionPercent}%</td>
                <td className="px-3 py-2.5 text-center">
                  <span className={p.isAvailable !== false ? "cm-badge-upcoming" : "cm-badge-completed"}>
                    {p.isAvailable !== false ? "Available" : "Unavailable"}
                  </span>
                </td>
                <td className="px-4 py-2.5 text-right">
                  <button
                    type="button"
                    onClick={() => setEditModal({ ...p })}
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-100 hover:bg-slate-200 px-2.5 py-1.5 text-[11px] font-bold text-[#071B2D]"
                  >
                    <Edit3 className="h-3 w-3" /> Edit / Photo
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Edit Player & Photo Modal */}
      {editModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form onSubmit={submitEdit} className="bg-white rounded-2xl max-w-md w-full p-5 space-y-3.5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-[#071B2D]">Edit Player &amp; Photo</h3>
              <button type="button" onClick={() => setEditModal(null)}>
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
              <PlayerAvatar
                name={editModal.name}
                avatarUrl={editModal.avatarUrl}
                teamShortName={editModal.teamShortName}
                size="lg"
              />
              <div className="flex-1 space-y-1.5">
                <p className="text-xs font-extrabold text-[#071B2D]">{editModal.name}</p>
                <label className="cm-btn-outline py-1.5 px-3 text-[11px] cursor-pointer inline-flex">
                  {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                  Upload New Portrait
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) =>
                      uploadPhoto(e.target.files?.[0], editModal.name, (url) =>
                        setEditModal((prev) => ({ ...prev, avatarUrl: url }))
                      )
                    }
                  />
                </label>
              </div>
            </div>

            <div>
              <label className="cm-label">Photo URL / Path</label>
              <input
                value={editModal.avatarUrl || ""}
                onChange={(e) => setEditModal({ ...editModal, avatarUrl: e.target.value })}
                className="cm-input text-xs"
                placeholder="/images/players/..."
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="cm-label">Full Name</label>
                <input
                  required
                  value={editModal.name}
                  onChange={(e) => setEditModal({ ...editModal, name: e.target.value })}
                  className="cm-input text-xs"
                />
              </div>
              <div>
                <label className="cm-label">Short Name</label>
                <input
                  required
                  value={editModal.shortName}
                  onChange={(e) => setEditModal({ ...editModal, shortName: e.target.value })}
                  className="cm-input text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="cm-label">Team</label>
                <select
                  value={editModal.realTeamId}
                  onChange={(e) => setEditModal({ ...editModal, realTeamId: e.target.value })}
                  className="cm-input text-xs"
                >
                  {teams.map((t) => (
                    <option key={t._id} value={t._id}>{t.shortName}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="cm-label">Category</label>
                <select
                  value={editModal.category}
                  onChange={(e) => setEditModal({ ...editModal, category: e.target.value })}
                  className="cm-input text-xs"
                >
                  <option value="WK">WK</option>
                  <option value="BAT">BAT</option>
                  <option value="AR">AR</option>
                  <option value="BOWL">BOWL</option>
                </select>
              </div>
              <div>
                <label className="cm-label">Credits</label>
                <input
                  type="number"
                  step="0.5"
                  min="5"
                  max="15"
                  value={editModal.credits}
                  onChange={(e) => setEditModal({ ...editModal, credits: Number(e.target.value) })}
                  className="cm-input text-xs"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs font-bold">
              <input
                type="checkbox"
                checked={editModal.isAvailable !== false}
                onChange={(e) => setEditModal({ ...editModal, isAvailable: e.target.checked })}
                className="accent-[#00B86B]"
              />
              Available for Team Selection
            </label>

            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                disabled={busy}
                onClick={() => handleDeletePlayer(editModal)}
                className="inline-flex items-center gap-1 rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-100 px-3 py-2 text-xs font-bold"
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </button>
              <div className="flex gap-2">
                <button type="button" onClick={() => setEditModal(null)} className="cm-btn-outline text-xs">
                  Cancel
                </button>
                <button type="submit" disabled={busy || uploading} className="cm-btn-primary text-xs">
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                  Save Changes
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
