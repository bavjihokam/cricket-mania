import { getDb, serializeDoc } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import { DEFAULT_SCORING_CONFIGS } from "@/lib/scoring/default-rules";
import { getServerLang } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

export default async function PointsSystemPage() {
  const [db, { tx }] = await Promise.all([getDb(), getServerLang()]);
  const versions = await db
    .collection(COLLECTIONS.SCORING_VERSIONS)
    .find({ isActive: true })
    .toArray();
  const byFormat = new Map(versions.map((v) => [v.format, serializeDoc(v)]));

  const formats = ["T20", "ODI", "TEST"].map(
    (fmt) => byFormat.get(fmt) || DEFAULT_SCORING_CONFIGS[fmt]
  );

  return (
    <div className="space-y-6">
      <div className="cm-card p-6 sm:p-8 space-y-2">
        <span className="cm-badge-upcoming">{tx("Versioned Server Engine", "वर्ज़न्ड सर्वर इंजन")}</span>
        <h1 className="text-3xl font-black text-[#071B2D]">
          {tx("Fantasy Cricket Points System", "फ़ैंटेसी क्रिकेट पॉइंट्स सिस्टम")}
        </h1>
        <p className="text-sm text-slate-600">
          {tx(
            "Live scoring rules loaded directly from Cricket Mania's versioned database configurations. Captain receives 2x points and Vice-Captain receives 1.5x points.",
            "लाइव स्कोरिंग नियम सीधे क्रिकेट मेनिया के वर्ज़न्ड डेटाबेस से लोड होते हैं। कप्तान को 2x और उप-कप्तान को 1.5x अंक मिलते हैं।"
          )}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {formats.map((cfg) => {
          const r = cfg.rules;
          const rows = [
            [tx("Playing XI Participation", "प्लेइंग XI में शामिल होना"), `+${r.participation.playingXI}`],
            [tx("Impact Player Participation", "इम्पैक्ट प्लेयर शामिल होना"), `+${r.participation.impactPlayer}`],
            [tx("Every Run Scored", "हर रन पर"), `+${r.batting.perRun}`],
            [tx("Boundary Bonus (4)", "चौका बोनस (4)"), `+${r.batting.boundaryFour}`],
            [tx("Six Bonus (6)", "छक्का बोनस (6)"), `+${r.batting.boundarySix}`],
            [tx("30-Run Milestone", "30 रन बोनस"), `+${r.batting.thirtyBonus}`],
            [tx("Half-Century (50+)", "अर्धशतक (50+)"), `+${r.batting.halfCenturyBonus}`],
            [tx("Century (100+)", "शतक (100+)"), `+${r.batting.centuryBonus}`],
            [tx("Dismissal for a Duck", "शून्य (डक) पर आउट"), `${r.batting.duckPenalty}`],
            [tx("Every Wicket", "हर विकेट पर"), `+${r.bowling.perWicket}`],
            [tx("LBW / Bowled Bonus", "LBW / बोल्ड बोनस"), `+${r.bowling.lbwBowledBonus}`],
            [tx("Maiden Over", "मेडन ओवर"), `+${r.bowling.maidenOver}`],
            [tx("Dot Ball", "डॉट बॉल"), `+${r.bowling.perDotBall}`],
            [
              tx("3 / 4 / 5 Wicket Bonus", "3 / 4 / 5 विकेट बोनस"),
              `+${r.bowling.threeWicketBonus} / +${r.bowling.fourWicketBonus} / +${r.bowling.fiveWicketBonus}`,
            ],
            [
              tx("Catch / 3-Catch Bonus", "कैच / 3-कैच बोनस"),
              `+${r.fielding.perCatch} / +${r.fielding.threeCatchBonus}`,
            ],
            [
              tx("Stumping / Direct Run Out", "स्टंपिंग / डायरेक्ट रन आउट"),
              `+${r.fielding.stumping} / +${r.fielding.runOutDirect}`,
            ],
            [tx("Assisted Run Out", "असिस्टेड रन आउट"), `+${r.fielding.runOutAssisted}`],
          ];

          return (
            <div key={cfg.format} className="cm-card overflow-hidden">
              <div className="bg-[#071B2D] text-white px-5 py-4 flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-black">
                    {cfg.format} {tx("Format", "फ़ॉर्मेट")}
                  </h2>
                  <p className="text-[11px] text-slate-300">{cfg.name}</p>
                </div>
                <span className="rounded-full bg-[#00B86B] px-2.5 py-0.5 text-[11px] font-bold">
                  v{cfg.version}
                </span>
              </div>
              <div className="divide-y divide-slate-100">
                {rows.map(([label, val]) => (
                  <div key={label} className="px-5 py-2.5 flex items-center justify-between text-xs">
                    <span className="text-slate-600 font-medium">{label}</span>
                    <span
                      className={`font-extrabold tabular-nums ${
                        String(val).startsWith("-") ? "text-rose-600" : "text-[#009656]"
                      }`}
                    >
                      {val} {tx("pts", "अंक")}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
