import Link from "next/link";
import PublicHeader from "@/components/common/PublicHeader";
import PublicFooter from "@/components/common/PublicFooter";
import MatchCard from "@/components/matches/MatchCard";
import VirtualCoinBanner from "@/components/common/VirtualCoinBanner";
import { getHydratedMatches } from "@/lib/db/queries";
import { getCurrentUser } from "@/lib/auth";
import { getServerLang } from "@/lib/i18n/server";
import { Trophy, Users, Zap, ShieldCheck, ArrowRight, BarChart3 } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function LandingPage() {
  const [matches, user, { tx }] = await Promise.all([
    getHydratedMatches({ limit: 6 }),
    getCurrentUser(),
    getServerLang(),
  ]);

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F6F8]">
      <PublicHeader />

      {/* Hero Section */}
      <section className="bg-gradient-to-br from-[#071321] via-[#071B2D] to-[#0C2C46] text-white relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(0,184,107,0.22),transparent_55%)] pointer-events-none" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 sm:py-20 relative z-10 grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#00B86B]/15 border border-[#00B86B]/40 px-3.5 py-1.5 text-xs font-bold text-[#00D97E]">
              <Zap className="h-3.5 w-3.5" />
              {tx(
                "Official Live Cricket • Audited INR (₹) UPI Wallet",
                "आधिकारिक लाइव क्रिकेट • सुरक्षित INR (₹) UPI वॉलेट"
              )}
            </div>

            <h1 className="text-3xl sm:text-5xl font-black tracking-tight leading-[1.12]">
              {tx("Pick Your Winning XI.", "अपनी विनिंग XI चुनें।")}{" "}
              <span className="text-[#00D97E]">{tx("Rule Every Over.", "हर ओवर पर राज करें।")}</span>
            </h1>

            <p className="text-sm sm:text-base text-slate-300 max-w-xl leading-relaxed">
              {tx(
                "Experience pro-grade fantasy cricket with flexible 100-credit squad building, Captain (2x) & Vice-Captain (1.5x) multipliers, 4 Auto-Backups, live match leaderboards, and instant UPI deposits & withdrawals.",
                "100-क्रेडिट स्क्वॉड बिल्डिंग, कप्तान (2x) और उप-कप्तान (1.5x) मल्टीप्लायर, 4 ऑटो-बैकअप, लाइव मैच लीडरबोर्ड और सुरक्षित UPI डिपॉज़िट व निकासी के साथ प्रो-ग्रेड फ़ैंटेसी क्रिकेट खेलें।"
              )}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href={user ? "/home" : "/register"}
                className="cm-btn-primary px-6 py-3 text-sm shadow-glow"
              >
                {user
                  ? tx("Enter Cricket Lobby", "क्रिकेट लॉबी में जाएं")
                  : tx("Play Now (₹100 Cash Bonus)", "अभी खेलें (₹100 कैश बोनस)")}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/points-system"
                className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/5 px-5 py-3 text-sm font-bold text-white hover:bg-white/10 transition"
              >
                {tx("View Scoring Rules", "पॉइंट्स नियम देखें")}
              </Link>
            </div>

            <div className="grid grid-cols-3 gap-4 pt-4 max-w-md border-t border-white/10">
              <div>
                <p className="text-xl font-black text-[#00D97E]">{tx("11 Players", "11 खिलाड़ी")}</p>
                <p className="text-[11px] text-slate-400">{tx("100 Credits Budget", "100 क्रेडिट बजट")}</p>
              </div>
              <div>
                <p className="text-xl font-black text-white">2x / 1.5x</p>
                <p className="text-[11px] text-slate-400">{tx("C & VC Multipliers", "कप्तान व उप-कप्तान मल्टीप्लायर")}</p>
              </div>
              <div>
                <p className="text-xl font-black text-[#FFB020]">{tx("UPI (₹)", "UPI (₹)")}</p>
                <p className="text-[11px] text-slate-400">{tx("Deposit & Withdraw", "डिपॉज़िट और निकासी")}</p>
              </div>
            </div>
          </div>

          {/* Right Highlight Card */}
          <div className="lg:col-span-5">
            <div className="rounded-3xl bg-white/5 backdrop-blur border border-white/10 p-6 space-y-5 shadow-2xl">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#00D97E]">
                  {tx("3 Steps to Play", "खेलने के 3 आसान चरण")}
                </span>
                <span className="text-[11px] text-slate-400">{tx("T20 • ODI • Test", "T20 • ODI • टेस्ट")}</span>
              </div>
              {[
                {
                  step: "01",
                  title: tx("Select a Cricket Match", "क्रिकेट मैच चुनें"),
                  desc: tx(
                    "Browse upcoming T20, ODI & Test fixtures with pitch reports and Playing XI status.",
                    "पिच रिपोर्ट और प्लेइंग XI अपडेट के साथ आने वाले T20, ODI और टेस्ट मैच देखें।"
                  ),
                },
                {
                  step: "02",
                  title: tx("Create Your Fantasy XI", "अपनी फ़ैंटेसी XI बनाएं"),
                  desc: tx(
                    "Pick 11 cricketers within 100 credits across WK, BAT, AR & BOWL, then assign C & VC.",
                    "WK, BAT, AR और BOWL से 100 क्रेडिट में 11 खिलाड़ी चुनें, फिर कप्तान व उप-कप्तान सेट करें।"
                  ),
                },
                {
                  step: "03",
                  title: tx("Join Contests & Track Live Ranks", "कॉन्टेस्ट जुड़ें और लाइव रैंक देखें"),
                  desc: tx(
                    "Enter Mega, Head-to-Head, Small League, 2nd Innings, Free Practice, or Private contests.",
                    "मेगा, हेड-टू-हेड, स्मॉल लीग, दूसरी पारी, फ़्री प्रैक्टिस या प्राइवेट कॉन्टेस्ट खेलें।"
                  ),
                },
              ].map((s) => (
                <div key={s.step} className="flex items-start gap-3.5">
                  <span className="h-9 w-9 rounded-xl bg-[#00B86B]/20 border border-[#00B86B]/40 text-[#00D97E] font-black text-xs flex items-center justify-center shrink-0">
                    {s.step}
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-white">{s.title}</h3>
                    <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">{s.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Featured Matches Section */}
      <section className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-12 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#00B86B]">
              {tx("Match Center", "मैच सेंटर")}
            </p>
            <h2 className="text-2xl font-black text-[#071B2D]">
              {tx("Live & Upcoming Fixtures", "लाइव और आने वाले मैच")}
            </h2>
          </div>
          <Link
            href={user ? "/matches" : "/login"}
            className="text-xs font-bold text-[#00B86B] hover:underline inline-flex items-center gap-1"
          >
            {tx("Explore All Matches", "सभी मैच देखें")} <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {matches.slice(0, 6).map((m) => (
            <MatchCard key={m._id} match={m} publicPreview={!user} />
          ))}
        </div>

        <VirtualCoinBanner />
      </section>

      {/* Platform Pillars */}
      <section className="bg-white border-t border-slate-200 py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <h2 className="text-2xl font-black text-[#071B2D]">
              {tx("Engineered for Competitive Fantasy Cricket", "कॉम्पिटिटिव फ़ैंटेसी क्रिकेट के लिए बनाया गया")}
            </h2>
            <p className="text-sm text-slate-600 mt-2">
              {tx(
                "Every score, rank, and INR wallet transaction is verified on the server for 100% fair play.",
                "100% फ़ेयर प्ले के लिए हर स्कोर, रैंक और INR वॉलेट लेन-देन सर्वर पर सत्यापित होता है।"
              )}
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                icon: Users,
                title: tx("Pro Team Builder", "प्रो टीम बिल्डर"),
                desc: tx(
                  "Interactive pitch preview, category validation, credit budget bar & multi-team support.",
                  "इंटरैक्टिव पिच प्रीव्यू, कैटेगरी नियम, क्रेडिट बजट बार और मल्टी-टीम सपोर्ट।"
                ),
              },
              {
                icon: BarChart3,
                title: tx("Explainable Points", "पारदर्शी पॉइंट्स"),
                desc: tx(
                  "Versioned T20, ODI & Test rules with exact player-by-player points breakdown.",
                  "T20, ODI और टेस्ट नियमों के साथ हर खिलाड़ी का सटीक पॉइंट्स ब्रेकडाउन।"
                ),
              },
              {
                icon: Trophy,
                title: tx("Live Leaderboards", "लाइव लीडरबोर्ड"),
                desc: tx(
                  "Real-time Socket.IO rank movement, top performers & private invite-code leagues.",
                  "रियल-टाइम Socket.IO रैंक अपडेट, टॉप परफ़ॉर्मर्स और प्राइवेट इनवाइट-कोड लीग।"
                ),
              },
              {
                icon: ShieldCheck,
                title: tx("Server-Verified Integrity", "सर्वर-वेरिफ़ाइड सुरक्षा"),
                desc: tx(
                  "Audited 3-bucket INR wallet, unique UTR UPI verification, PAN/Bank KYC & immutable ledger.",
                  "सुरक्षित 3-बकेट INR वॉलेट, यूनिक UTR UPI वेरिफिकेशन, PAN/बैंक KYC और ऑडिट लेजर।"
                ),
              },
            ].map((feat) => {
              const Icon = feat.icon;
              return (
                <div key={feat.title} className="cm-card p-5 space-y-3">
                  <div className="h-10 w-10 rounded-xl bg-emerald-50 text-[#00B86B] flex items-center justify-center">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-sm font-extrabold text-[#071B2D]">{feat.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{feat.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <PublicFooter />
    </div>
  );
}
