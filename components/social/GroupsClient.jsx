"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  createGroupAction,
  joinGroupByCodeAction,
  toggleFollowUserAction,
} from "@/app/actions/dream11";
import { useUIStore } from "@/stores/useUIStore";
import { useLang } from "@/components/common/LangProvider";
import {
  MessageCircle,
  Users,
  Plus,
  KeyRound,
  UserPlus,
  UserCheck,
  Loader2,
  ArrowRight,
  Share2,
} from "lucide-react";

export default function GroupsClient({ myGroups = [], people = [] }) {
  const router = useRouter();
  const addToast = useUIStore((s) => s.addToast);
  const { tx, isHi } = useLang();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [creating, setCreating] = useState(false);
  const [joining, setJoining] = useState(false);
  const [followState, setFollowState] = useState(() => {
    const map = {};
    for (const p of people) map[p._id] = p.isFollowing;
    return map;
  });

  async function handleCreate(e) {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await createGroupAction({ name, description });
      addToast(
        res.ok
          ? res.message || tx("Group created!", "ग्रुप बन गया!")
          : res.error || tx("Could not create group", "ग्रुप नहीं बन सका"),
        res.ok ? "success" : "error"
      );
      if (res.ok) {
        setName("");
        setDescription("");
        router.push(`/groups/${res.groupId}`);
      }
    } finally {
      setCreating(false);
    }
  }

  async function handleJoin(e) {
    e.preventDefault();
    setJoining(true);
    try {
      const res = await joinGroupByCodeAction({ inviteCode });
      addToast(
        res.ok
          ? res.message || tx("Joined group!", "ग्रुप से जुड़ गए!")
          : res.error || tx("Could not join group", "ग्रुप से नहीं जुड़ सके"),
        res.ok ? "success" : "error"
      );
      if (res.ok) {
        setInviteCode("");
        router.push(`/groups/${res.groupId}`);
      }
    } finally {
      setJoining(false);
    }
  }

  async function handleToggleFollow(uid) {
    const res = await toggleFollowUserAction({ targetUserId: uid });
    if (res.ok) {
      setFollowState((prev) => ({ ...prev, [uid]: res.following }));
      addToast(
        res.message ||
          (res.following ? tx("Following!", "फ़ॉलो किया गया!") : tx("Unfollowed", "अनफ़ॉलो किया गया")),
        "success"
      );
    } else {
      addToast(res.error || tx("Action failed", "कार्रवाई विफल रही"), "error");
    }
  }

  function shareGroupWhatsApp(g) {
    const text = isHi
      ? `मेरे Cricket Mania फ़ैंटेसी ग्रुप "${g.name}" से जुड़ें! इनवाइट कोड: ${g.inviteCode}`
      : `Join my Cricket Mania Fantasy Group "${g.name}"! Use Invite Code: ${g.inviteCode}`;
    const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-3xl bg-gradient-to-br from-[#071321] via-[#071B2D] to-[#0D324D] text-white p-6 shadow-xl flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/20 border border-sky-400/40 px-3 py-1 text-[11px] font-black text-sky-300">
            <MessageCircle className="h-3.5 w-3.5" /> {tx("DREAM11 GROUPS & FRIENDS CHAT", "DREAM11 ग्रुप्स और दोस्तों की चैट")}
          </span>
          <h1 className="text-2xl font-black">
            {tx("Private Groups, Friends & Live Chat", "प्राइवेट ग्रुप्स, दोस्त और लाइव चैट")}
          </h1>
          <p className="text-xs text-slate-300">
            {tx(
              "Create cricket clubs with friends, compare group leaderboards, share private contest codes, and chat live during matches!",
              "दोस्तों के साथ क्रिकेट क्लब बनाएं, ग्रुप लीडरबोर्ड की तुलना करें, प्राइवेट कॉन्टेस्ट कोड शेयर करें और मैच के दौरान लाइव चैट करें!"
            )}
          </p>
        </div>
        <span className="rounded-xl bg-white/10 border border-white/15 px-3 py-2 text-xs font-bold">
          {tx("Official Club Code:", "आधिकारिक क्लब कोड:")}{" "}
          <strong className="font-mono text-[#00D97E]">GRP-CHAMPS</strong>
        </span>
      </div>

      {/* Create & Join Forms */}
      <div className="grid md:grid-cols-2 gap-4">
        <form onSubmit={handleCreate} className="cm-card p-5 space-y-3">
          <h2 className="text-sm font-black text-[#071B2D] flex items-center gap-2">
            <Plus className="h-4 w-4 text-[#00B86B]" /> {tx("Create a Private Group", "प्राइवेट ग्रुप बनाएं")}
          </h2>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={tx("Group Name (e.g., IPL Squad Champions)", "ग्रुप का नाम (जैसे, IPL स्क्वॉड चैंपियंस)")}
            className="cm-input text-xs"
          />
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={tx("Short description (optional)", "संक्षिप्त विवरण (वैकल्पिक)")}
            className="cm-input text-xs"
          />
          <button type="submit" disabled={creating} className="cm-btn-primary w-full py-2.5 text-xs">
            {creating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              tx("Create Group & Get Invite Code", "ग्रुप बनाएं और इनवाइट कोड पाएं")
            )}
          </button>
        </form>

        <form onSubmit={handleJoin} className="cm-card p-5 space-y-3 flex flex-col justify-between">
          <div className="space-y-3">
            <h2 className="text-sm font-black text-[#071B2D] flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-[#FFB020]" /> {tx("Join Group by Invite Code", "इनवाइट कोड से ग्रुप जुड़ें")}
            </h2>
            <p className="text-xs text-slate-500">
              {tx("Have a friend's invite code? Enter it below (try ", "क्या आपके पास दोस्त का इनवाइट कोड है? नीचे डालें (आज़माएं ")}
              <strong className="font-mono text-[#071B2D]">GRP-CHAMPS</strong>
              {tx(").", ")।")}
            </p>
            <input
              type="text"
              required
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
              placeholder={tx("e.g., GRP-CHAMPS", "जैसे, GRP-CHAMPS")}
              className="cm-input font-mono uppercase text-xs"
            />
          </div>
          <button type="submit" disabled={joining} className="cm-btn-secondary w-full py-2.5 text-xs">
            {joining ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              tx("Join Private Group", "प्राइवेट ग्रुप से जुड़ें")
            )}
          </button>
        </form>
      </div>

      {/* My Groups */}
      <section className="space-y-3">
        <h2 className="text-base font-black text-[#071B2D] flex items-center gap-2">
          <Users className="h-4 w-4 text-[#00B86B]" /> {tx("My Groups", "मेरे ग्रुप्स")} ({myGroups.length})
        </h2>
        {myGroups.length === 0 ? (
          <div className="cm-card p-8 text-center text-xs text-slate-500">
            {tx("You haven't joined any group yet. Create one above or join ", "आप अभी तक किसी ग्रुप से नहीं जुड़े हैं। ऊपर नया बनाएं या ")}
            <strong className="font-mono">GRP-CHAMPS</strong>
            {tx("!", " से जुड़ें!")}
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {myGroups.map((g) => (
              <div key={g._id} className="cm-card p-5 flex flex-col justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-black text-[#071B2D] truncate">{g.name}</h3>
                    <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-black text-emerald-700">
                      {(g.memberIds || []).length} {tx("Members", "सदस्य")}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 line-clamp-2">
                    {g.description || tx("Fantasy cricket club & match chat.", "फ़ैंटेसी क्रिकेट क्लब और मैच चैट।")}
                  </p>
                  <p className="text-[11px] font-mono font-bold text-slate-600">
                    {tx("Code:", "कोड:")} <span className="text-[#071B2D]">{g.inviteCode}</span>
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <Link href={`/groups/${g._id}`} className="flex-1 cm-btn-primary py-2 text-xs">
                    {tx("Open Chat & Board", "चैट और बोर्ड खोलें")} <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => shareGroupWhatsApp(g)}
                    className="cm-btn-outline p-2"
                    title={tx("Share on WhatsApp", "WhatsApp पर शेयर करें")}
                  >
                    <Share2 className="h-4 w-4 text-[#00B86B]" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Friends & Players to Follow */}
      <section className="space-y-3">
        <h2 className="text-base font-black text-[#071B2D] flex items-center gap-2">
          <UserPlus className="h-4 w-4 text-sky-500" /> {tx("Players & Friends Network", "खिलाड़ी और दोस्तों का नेटवर्क")}
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {people.map((p) => {
            const isF = Boolean(followState[p._id]);
            return (
              <div key={p._id} className="cm-card p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className="h-10 w-10 rounded-full flex items-center justify-center text-xs font-black text-white shrink-0"
                    style={{ backgroundColor: p.avatarColor }}
                  >
                    {(p.displayName || p.username).slice(0, 2).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-black text-[#071B2D] truncate">{p.displayName}</p>
                    <p className="text-[11px] text-slate-500 truncate">
                      @{p.username} • {p.contestsWon} {tx("wins", "जीत")} • {p.totalFantasyPoints} {tx("pts", "पॉइंट्स")}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleToggleFollow(p._id)}
                  className={`shrink-0 rounded-xl px-3 py-1.5 text-[11px] font-black inline-flex items-center gap-1 transition ${
                    isF
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      : "bg-[#071B2D] text-white hover:bg-[#0D2E4A]"
                  }`}
                >
                  {isF ? <UserCheck className="h-3.5 w-3.5" /> : <UserPlus className="h-3.5 w-3.5" />}
                  {isF ? tx("Following", "फ़ॉलो किया") : tx("Follow", "फ़ॉलो करें")}
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
