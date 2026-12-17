"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  createFeedPostAction,
  votePollAction,
  toggleLikePostAction,
  commentPostAction,
} from "@/app/actions/feed";
import { useUIStore } from "@/stores/useUIStore";
import { useLang } from "@/components/common/LangProvider";
import {
  Newspaper,
  BarChart3,
  Heart,
  MessageCircle,
  Send,
  Loader2,
  CheckCircle2,
  Sparkles,
} from "lucide-react";

export default function FeedClient({ initialPosts = [], currentUserId }) {
  const router = useRouter();
  const addToast = useUIStore((s) => s.addToast);
  const { tx, isHi } = useLang();

  const [mode, setMode] = useState("POST"); // "POST" | "POLL"
  const [content, setContent] = useState("");
  const [matchTag, setMatchTag] = useState("");
  const [pollQuestion, setPollQuestion] = useState("");
  const [opt1, setOpt1] = useState("");
  const [opt2, setOpt2] = useState("");
  const [opt3, setOpt3] = useState("");
  const [posting, setPosting] = useState(false);

  const [commentMap, setCommentMap] = useState({});
  const [busyId, setBusyId] = useState(null);

  async function handlePublish(e) {
    e.preventDefault();
    setPosting(true);
    try {
      const res = await createFeedPostAction({
        postType: mode,
        content,
        matchTag,
        pollQuestion,
        pollOptions: [opt1, opt2, opt3].filter(Boolean),
      });
      addToast(
        res.ok
          ? res.message || tx("Published!", "पब्लिश हो गया!")
          : res.error || tx("Could not publish", "पब्लिश नहीं हो सका"),
        res.ok ? "success" : "error"
      );
      if (res.ok) {
        setContent("");
        setMatchTag("");
        setPollQuestion("");
        setOpt1("");
        setOpt2("");
        setOpt3("");
        router.refresh();
      }
    } finally {
      setPosting(false);
    }
  }

  async function handleVote(postId, optionId) {
    setBusyId(postId);
    try {
      const res = await votePollAction({ postId, optionId });
      addToast(
        res.ok
          ? res.message || tx("Vote recorded!", "वोट दर्ज हो गया!")
          : res.error || tx("Vote failed", "वोट दर्ज नहीं हो सका"),
        res.ok ? "success" : "error"
      );
      if (res.ok) router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleLike(postId) {
    const res = await toggleLikePostAction({ postId });
    if (res.ok) router.refresh();
  }

  async function handleComment(e, postId) {
    e.preventDefault();
    const text = (commentMap[postId] || "").trim();
    if (!text) return;
    setBusyId(postId);
    try {
      const res = await commentPostAction({ postId, text });
      if (res.ok) {
        setCommentMap((p) => ({ ...p, [postId]: "" }));
        router.refresh();
      } else {
        addToast(res.error || tx("Comment failed", "कमेंट भेजने में समस्या हुई"), "error");
      }
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="rounded-3xl bg-gradient-to-br from-[#071321] via-[#071B2D] to-[#2B1020] text-white p-6 shadow-xl flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/20 border border-rose-400/40 px-3 py-1 text-[11px] font-black text-rose-300">
            <Newspaper className="h-3.5 w-3.5" /> {tx("DREAM11 SOCIAL FEED & MATCH POLLS", "DREAM11 सोशल फ़ीड और मैच पोल")}
          </span>
          <h1 className="text-2xl font-black">
            {tx("Predictions, Polls & Winning Moments", "भविष्यवाणियां, पोल और जीत के पल")}
          </h1>
          <p className="text-xs text-slate-300">
            {tx(
              "Vote on live match polls, share captaincy tips, celebrate Mega Contest wins, and interact with cricket fans!",
              "लाइव मैच पोल पर वोट करें, कप्तानी टिप्स शेयर करें, मेगा कॉन्टेस्ट जीत का जश्न मनाएं और क्रिकेट फ़ैंस से जुड़ें!"
            )}
          </p>
        </div>
      </div>

      {/* Composer */}
      <form onSubmit={handlePublish} className="cm-card p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => setMode("POST")}
              className={`px-3 py-1.5 rounded-lg inline-flex items-center gap-1 ${
                mode === "POST" ? "bg-[#071B2D] text-white" : "text-slate-600"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" /> {tx("Prediction / Post", "प्रेडिक्शन / पोस्ट")}
            </button>
            <button
              type="button"
              onClick={() => setMode("POLL")}
              className={`px-3 py-1.5 rounded-lg inline-flex items-center gap-1 ${
                mode === "POLL" ? "bg-[#071B2D] text-white" : "text-slate-600"
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" /> {tx("Create Match Poll", "मैच पोल बनाएं")}
            </button>
          </div>
          <input
            type="text"
            value={matchTag}
            onChange={(e) => setMatchTag(e.target.value)}
            placeholder={tx("Match Tag (e.g., IND vs AUS)", "मैच टैग (जैसे, IND vs AUS)")}
            className="cm-input text-xs py-1.5 w-44"
          />
        </div>

        {mode === "POST" ? (
          <textarea
            rows={3}
            required
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={tx(
              "Share your winning strategy, captain pick, or pitch insight...",
              "अपनी जीत की रणनीति, कप्तान पिक या पिच इनसाइट शेयर करें..."
            )}
            className="cm-input text-xs"
          />
        ) : (
          <div className="space-y-2.5">
            <input
              type="text"
              required
              value={pollQuestion}
              onChange={(e) => setPollQuestion(e.target.value)}
              placeholder={tx(
                "Poll Question (e.g., Who will score the most fantasy points today?)",
                "पोल का सवाल (जैसे, आज सबसे ज़्यादा फ़ैंटेसी पॉइंट्स कौन बनाएगा?)"
              )}
              className="cm-input text-xs font-bold"
            />
            <div className="grid sm:grid-cols-3 gap-2">
              <input
                type="text"
                required
                value={opt1}
                onChange={(e) => setOpt1(e.target.value)}
                placeholder={tx("Option 1 *", "विकल्प 1 *")}
                className="cm-input text-xs"
              />
              <input
                type="text"
                required
                value={opt2}
                onChange={(e) => setOpt2(e.target.value)}
                placeholder={tx("Option 2 *", "विकल्प 2 *")}
                className="cm-input text-xs"
              />
              <input
                type="text"
                value={opt3}
                onChange={(e) => setOpt3(e.target.value)}
                placeholder={tx("Option 3 (Optional)", "विकल्प 3 (वैकल्पिक)")}
                className="cm-input text-xs"
              />
            </div>
          </div>
        )}

        <div className="flex justify-end">
          <button type="submit" disabled={posting} className="cm-btn-primary text-xs px-5">
            {posting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
            {mode === "POLL" ? tx("Publish Poll", "पोल पब्लिश करें") : tx("Share Post", "पोस्ट शेयर करें")}
          </button>
        </div>
      </form>

      {/* Feed Stream */}
      <div className="space-y-4">
        {initialPosts.length === 0 && (
          <div className="cm-card p-8 text-center text-xs text-slate-500">
            {tx(
              "No posts or match polls yet. Be the first to share a prediction!",
              "अभी तक कोई पोस्ट या मैच पोल नहीं है। सबसे पहले अपनी भविष्यवाणी शेयर करें!"
            )}
          </div>
        )}
        {initialPosts.map((p) => {
          const liked = (p.likedBy || []).includes(currentUserId);
          const hasVoted = (p.poll?.voters || []).includes(currentUserId);
          const totalVotes = (p.poll?.options || []).reduce((s, o) => s + Number(o.votes || 0), 0);

          return (
            <div key={p._id} className="cm-card p-5 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className="h-9 w-9 rounded-full flex items-center justify-center text-xs font-black text-white shrink-0"
                    style={{ backgroundColor: p.avatarColor || "#00B86B" }}
                  >
                    {(p.displayName || p.username).slice(0, 2).toUpperCase()}
                  </span>
                  <div>
                    <p className="text-xs font-black text-[#071B2D]">
                      {p.displayName} <span className="text-slate-400 font-bold">@{p.username}</span>
                    </p>
                    <p className="text-[10px] text-slate-400">
                      {new Date(p.createdAt).toLocaleString(isHi ? "hi-IN" : "en-IN")}
                    </p>
                  </div>
                </div>
                {p.matchTag && (
                  <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[10px] font-black text-emerald-700">
                    🏏 {p.matchTag}
                  </span>
                )}
              </div>

              {p.content && <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">{p.content}</p>}

              {/* Interactive Poll */}
              {p.postType === "POLL" && p.poll && (
                <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-2.5">
                  <p className="text-xs sm:text-sm font-black text-[#071B2D]">{p.poll.question}</p>
                  <div className="space-y-2">
                    {(p.poll.options || []).map((opt) => {
                      const pct = totalVotes > 0 ? Math.round((Number(opt.votes || 0) / totalVotes) * 100) : 0;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={hasVoted || busyId === p._id}
                          onClick={() => handleVote(p._id, opt.id)}
                          className={`w-full relative overflow-hidden rounded-xl border text-left px-3.5 py-2.5 transition ${
                            hasVoted
                              ? "border-slate-200 bg-white cursor-default"
                              : "border-emerald-200 bg-white hover:border-[#00B86B]"
                          }`}
                        >
                          {hasVoted && (
                            <div
                              className="absolute inset-y-0 left-0 bg-emerald-500/15 transition-all"
                              style={{ width: `${pct}%` }}
                            />
                          )}
                          <div className="relative z-10 flex items-center justify-between text-xs font-bold">
                            <span className="text-[#071B2D]">{opt.label}</span>
                            {hasVoted && (
                              <span className="font-black text-[#009656] tabular-nums">
                                {pct}% ({opt.votes})
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[10px] text-slate-500 flex items-center justify-between">
                    <span>
                      {tx(
                        `${totalVotes} total vote${totalVotes === 1 ? "" : "s"}`,
                        `कुल ${totalVotes} वोट`
                      )}
                    </span>
                    {hasVoted && (
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                        <CheckCircle2 className="h-3 w-3" /> {tx("You voted", "आपने वोट किया")}
                      </span>
                    )}
                  </p>
                </div>
              )}

              {/* Actions Row */}
              <div className="pt-2 border-t border-slate-100 flex items-center gap-4 text-xs font-bold text-slate-500">
                <button
                  type="button"
                  onClick={() => handleLike(p._id)}
                  className={`inline-flex items-center gap-1.5 transition ${
                    liked ? "text-rose-600" : "hover:text-rose-600"
                  }`}
                >
                  <Heart className={`h-4 w-4 ${liked ? "fill-rose-500" : ""}`} />
                  {(p.likedBy || []).length} {tx("Likes", "लाइक्स")}
                </button>
                <span className="inline-flex items-center gap-1.5">
                  <MessageCircle className="h-4 w-4" /> {(p.comments || []).length} {tx("Comments", "कमेंट्स")}
                </span>
              </div>

              {/* Comments */}
              {(p.comments || []).length > 0 && (
                <div className="space-y-1.5 bg-slate-50 rounded-xl p-3">
                  {p.comments.slice(-4).map((c) => (
                    <p key={c.id} className="text-[11px] text-slate-700">
                      <strong className="text-[#071B2D]">@{c.username}:</strong> {c.text}
                    </p>
                  ))}
                </div>
              )}

              <form onSubmit={(e) => handleComment(e, p._id)} className="flex gap-2">
                <input
                  type="text"
                  value={commentMap[p._id] || ""}
                  onChange={(e) => setCommentMap({ ...commentMap, [p._id]: e.target.value })}
                  placeholder={tx("Write a comment...", "कमेंट लिखें...")}
                  className="cm-input text-xs py-1.5 flex-1"
                />
                <button type="submit" disabled={busyId === p._id} className="cm-btn-outline py-1.5 px-3 text-xs">
                  {tx("Send", "भेजें")}
                </button>
              </form>
            </div>
          );
        })}
      </div>
    </div>
  );
}
