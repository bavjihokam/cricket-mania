import Link from "next/link";
import { getAppSettings } from "@/lib/utils/helpers";
import { getServerLang } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

export default async function HowToPlayPage() {
  const [settings, { tx }] = await Promise.all([getAppSettings(), getServerLang()]);
  const r = settings.teamRules;

  return (
    <div className="space-y-6">
      <div className="cm-card p-6 sm:p-8 space-y-5">
        <span className="cm-badge-upcoming">{tx("Player Guide", "खिलाड़ी गाइड")}</span>
        <h1 className="text-3xl font-black text-[#071B2D]">
          {tx("How to Play Cricket Mania", "क्रिकेट मेनिया कैसे खेलें")}
        </h1>
        <div className="grid sm:grid-cols-2 gap-4">
          {[
            {
              n: "1",
              title: tx("Pick an Upcoming Match", "आने वाला मैच चुनें"),
              desc: tx(
                "Select any T20, ODI, or Test fixture before the match deadline locks.",
                "मैच की डेडलाइन लॉक होने से पहले कोई भी T20, ODI या Test मैच चुनें।"
              ),
            },
            {
              n: "2",
              title: tx(
                `Draft ${r.totalPlayers} Players (${r.maxCredits} Credits)`,
                `${r.totalPlayers} खिलाड़ी चुनें (${r.maxCredits} क्रेडिट्स)`
              ),
              desc: tx(
                `Balance Wicket Keepers (${r.categories.WK.min}-${r.categories.WK.max}), Batters (${r.categories.BAT.min}-${r.categories.BAT.max}), All-Rounders (${r.categories.AR.min}-${r.categories.AR.max}), and Bowlers (${r.categories.BOWL.min}-${r.categories.BOWL.max}), with at most ${r.maxPerRealTeam} from one real team.`,
                `विकेटकीपर (${r.categories.WK.min}-${r.categories.WK.max}), बल्लेबाज़ (${r.categories.BAT.min}-${r.categories.BAT.max}), ऑल-राउंडर (${r.categories.AR.min}-${r.categories.AR.max}), और गेंदबाज़ (${r.categories.BOWL.min}-${r.categories.BOWL.max}) संतुलित चुनें (एक टीम से अधिकतम ${r.maxPerRealTeam} खिलाड़ी)।`
              ),
            },
            {
              n: "3",
              title: tx("Choose Captain & Vice-Captain", "कप्तान और उप-कप्तान चुनें"),
              desc: tx(
                `Your Captain earns ${r.captainMultiplier}x points and your Vice-Captain earns ${r.viceCaptainMultiplier}x points. You can also add up to 4 Auto-Backups!`,
                `कप्तान को ${r.captainMultiplier}x अंक और उप-कप्तान को ${r.viceCaptainMultiplier}x अंक मिलते हैं। आप 4 ऑटो-बैकअप भी जोड़ सकते हैं!`
              ),
            },
            {
              n: "4",
              title: tx("Join Contests & Track Live Rank", "कॉन्टेस्ट जुड़ें और लाइव रैंक देखें"),
              desc: tx(
                "Join Mega, Head-to-Head, Small League, Practice, 2nd Innings, or Private invite-code contests and track ball-by-ball fantasy points.",
                "मेगा, हेड-टू-हेड, स्मॉल लीग, प्रैक्टिस, दूसरी पारी या प्राइवेट कॉन्टेस्ट में जुड़ें और लाइव अंक व रैंक देखें।"
              ),
            },
          ].map((step) => (
            <div key={step.n} className="rounded-2xl border border-slate-200 p-5 bg-slate-50/70 space-y-2">
              <span className="inline-flex h-8 w-8 rounded-xl bg-[#00B86B] text-white font-black text-sm items-center justify-center">
                {step.n}
              </span>
              <h2 className="text-base font-extrabold text-[#071B2D]">{step.title}</h2>
              <p className="text-xs text-slate-600 leading-relaxed">{step.desc}</p>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap gap-3 pt-2">
          <Link href="/points-system" className="cm-btn-secondary">
            {tx("Explore Fantasy Points System", "फ़ैंटेसी पॉइंट्स सिस्टम देखें")}
          </Link>
          <Link href="/home" className="cm-btn-primary">
            {tx("Start Playing Now", "अभी खेलना शुरू करें")}
          </Link>
        </div>
      </div>
    </div>
  );
}
