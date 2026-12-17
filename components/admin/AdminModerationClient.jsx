"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  adminModerateSocialPostAction,
  adminModerateGroupAction,
  adminDeleteGroupMessageAction,
  adminModerateGuruTeamAction,
} from "@/app/actions/admin-deep";
import { useUIStore } from "@/stores/useUIStore";
import { Trash2, Pin, Crown, MessageCircle, Users } from "lucide-react";

export default function AdminModerationClient({ posts, groups, messages, guruTeams }) {
  const router = useRouter();
  const addToast = useUIStore((s) => s.addToast);
  const [tab, setTab] = useState("posts");
  const [busy, setBusy] = useState(false);

  async function moderatePost(postId, action) {
    const reason = window.prompt(`Audit reason to ${action} this post:`) || `Moderation ${action}`;
    if (reason.trim().length < 4) return;
    setBusy(true);
    try {
      const res = await adminModerateSocialPostAction({ postId, action, reason });
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function moderateGroup(groupId, action) {
    const reason = window.prompt(`Audit reason for ${action}:`);
    if (!reason || reason.trim().length < 4) return;
    setBusy(true);
    try {
      const res = await adminModerateGroupAction({ groupId, action, reason });
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function deleteMessage(messageId) {
    const reason = window.prompt("Audit reason to delete this group message:") || "Removed inappropriate chat message";
    if (reason.trim().length < 4) return;
    setBusy(true);
    try {
      const res = await adminDeleteGroupMessageAction({ messageId, reason });
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function unpublishGuru(teamId) {
    const reason = window.prompt("Audit reason to unpublish this Guru Team:");
    if (!reason || reason.trim().length < 4) return;
    setBusy(true);
    try {
      const res = await adminModerateGuruTeamAction({ teamId, unpublish: true, reason });
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-black text-[#071B2D]">Social Feed, Groups &amp; Guru Moderation</h1>
        <p className="text-xs text-slate-500">
          Pin/delete community posts &amp; polls, moderate private group chats, and unpublish spam Guru Teams.
        </p>
      </div>

      <div className="cm-card p-1.5 flex gap-1 overflow-x-auto">
        {[
          ["posts", `Social Posts (${posts.length})`],
          ["groups", `Groups (${groups.length})`],
          ["messages", `Recent Chat (${messages.length})`],
          ["gurus", `Guru Teams (${guruTeams.length})`],
        ].map(([k, lbl]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition ${
              tab === k ? "bg-[#071B2D] text-white" : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      {tab === "posts" && (
        <div className="space-y-3">
          {posts.length === 0 ? (
            <div className="cm-card p-6 text-xs text-slate-500">No social posts yet.</div>
          ) : (
            posts.map((p) => (
              <div key={p._id} className="cm-card p-4 flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1 max-w-2xl">
                  <p className="text-xs font-black text-[#071B2D]">
                    @{p.username || "player"} {p.isPinned && <span className="ml-1 rounded bg-amber-100 text-amber-800 px-1.5 py-0.5 text-[10px]">PINNED</span>}
                  </p>
                  <p className="text-xs text-slate-700">{p.content}</p>
                  <p className="text-[10px] text-slate-400">{new Date(p.createdAt).toLocaleString("en-IN")}</p>
                </div>
                <div className="flex gap-1.5">
                  <button
                    disabled={busy}
                    onClick={() => moderatePost(p._id, p.isPinned ? "UNPIN" : "PIN")}
                    className="rounded-lg bg-amber-50 text-amber-800 px-2.5 py-1.5 text-[11px] font-bold inline-flex items-center gap-1"
                  >
                    <Pin className="h-3 w-3" /> {p.isPinned ? "Unpin" : "Pin"}
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => moderatePost(p._id, "DELETE")}
                    className="rounded-lg bg-rose-50 text-rose-600 px-2.5 py-1.5 text-[11px] font-bold inline-flex items-center gap-1"
                  >
                    <Trash2 className="h-3 w-3" /> Delete
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === "groups" && (
        <div className="grid md:grid-cols-2 gap-4">
          {groups.map((g) => (
            <div key={g._id} className="cm-card p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-sm font-black text-[#071B2D] flex items-center gap-1.5">
                  <Users className="h-4 w-4 text-[#00B86B]" /> {g.name}
                </p>
                <span className="font-mono text-[11px] font-bold text-slate-500">{g.inviteCode}</span>
              </div>
              <p className="text-xs text-slate-500">{g.description || "No description"} • {(g.memberIds || []).length} members</p>
              <div className="flex gap-2 pt-1">
                <button
                  disabled={busy}
                  onClick={() => moderateGroup(g._id, "CLEAR_MESSAGES")}
                  className="cm-btn-outline py-1.5 px-3 text-xs"
                >
                  Clear Chat
                </button>
                <button
                  disabled={busy}
                  onClick={() => moderateGroup(g._id, "DELETE_GROUP")}
                  className="rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-100 px-3 py-1.5 text-xs font-bold"
                >
                  Delete Group
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "messages" && (
        <div className="cm-card divide-y divide-slate-100">
          {messages.length === 0 ? (
            <div className="p-6 text-xs text-slate-500">No group chat messages yet.</div>
          ) : (
            messages.map((m) => (
              <div key={m._id} className="px-4 py-3 flex items-center justify-between gap-3 text-xs">
                <div>
                  <p className="font-black text-[#071B2D] flex items-center gap-1.5">
                    <MessageCircle className="h-3.5 w-3.5 text-sky-500" /> @{m.username || "member"}
                  </p>
                  <p className="text-slate-700 mt-0.5">{m.text}</p>
                </div>
                <button
                  disabled={busy}
                  onClick={() => deleteMessage(m._id)}
                  className="rounded-lg bg-rose-50 text-rose-600 px-2.5 py-1 text-[11px] font-bold shrink-0"
                >
                  Delete
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {tab === "gurus" && (
        <div className="grid md:grid-cols-2 gap-4">
          {guruTeams.length === 0 ? (
            <div className="cm-card p-6 text-xs text-slate-500">No published Guru Teams currently live.</div>
          ) : (
            guruTeams.map((gt) => (
              <div key={gt._id} className="cm-card p-4 flex items-center justify-between gap-3 text-xs">
                <div>
                  <p className="font-black text-[#071B2D] flex items-center gap-1.5">
                    <Crown className="h-4 w-4 text-[#FFB020]" /> {gt.teamName}
                  </p>
                  <p className="text-slate-500 mt-0.5">
                    {gt.guruNote || "—"} • Picked {gt.guruPicksCount || 0} times
                  </p>
                </div>
                <button
                  disabled={busy}
                  onClick={() => unpublishGuru(gt._id)}
                  className="rounded-lg bg-rose-50 text-rose-600 px-2.5 py-1.5 text-[11px] font-bold shrink-0"
                >
                  Unpublish
                </button>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
