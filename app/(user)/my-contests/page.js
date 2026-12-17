import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getDb, toObjectId, serializeDoc } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import { getServerLang } from "@/lib/i18n/server";
import EmptyState from "@/components/common/EmptyState";
import { Swords, Trophy, ArrowRight } from "lucide-react";

export const dynamic = "force-dynamic";

const ENTRY_STATUS_HI = {
  JOINED: "जुड़े हुए",
  ACTIVE: "सक्रिय",
  SETTLED: "सेटल",
  WON: "जीता",
  LOST: "पूरा हुआ",
  REFUNDED: "रिफ़ंड",
  CANCELLED: "रद्द",
};

export default async function MyContestsPage() {
  const user = await requireUser();
  const { tx, isHi, translateStatus } = await getServerLang();
  const db = await getDb();
  const uid = toObjectId(user._id);

  const entries = await db
    .collection(COLLECTIONS.CONTEST_ENTRIES)
    .find({ userId: uid })
    .sort({ createdAt: -1 })
    .limit(60)
    .toArray();

  const contestIds = [...new Set(entries.map((e) => e.contestId.toString()))].map(toObjectId);
  const matchIds = [...new Set(entries.map((e) => e.matchId.toString()))].map(toObjectId);
  const teamIds = [...new Set(entries.map((e) => e.fantasyTeamId.toString()))].map(toObjectId);

  const [contests, matches, teams] = await Promise.all([
    db.collection(COLLECTIONS.CONTESTS).find({ _id: { $in: contestIds } }).toArray(),
    db.collection(COLLECTIONS.MATCHES).find({ _id: { $in: matchIds } }).toArray(),
    db.collection(COLLECTIONS.FANTASY_TEAMS).find({ _id: { $in: teamIds } }).toArray(),
  ]);

  const cMap = new Map(contests.map((c) => [c._id.toString(), serializeDoc(c)]));
  const mMap = new Map(matches.map((m) => [m._id.toString(), serializeDoc(m)]));
  const tMap = new Map(teams.map((tm) => [tm._id.toString(), serializeDoc(tm)]));
  const rows = serializeDoc(entries);

  function formatEntryStatus(status) {
    if (!status) return "";
    const key = String(status).toUpperCase();
    return isHi ? ENTRY_STATUS_HI[key] || translateStatus(status) : status;
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-black text-[#071B2D]">
          {tx("My Joined Contests", "मेरे जॉइन किए गए कॉन्टेस्ट")}
        </h1>
        <p className="text-xs text-slate-500">
          {tx(
            "Track all your active, live, and settled fantasy cricket contests.",
            "अपने सभी सक्रिय, लाइव और पूरे हुए फ़ैंटेसी क्रिकेट कॉन्टेस्ट यहाँ ट्रैक करें।"
          )}
        </p>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={Swords}
          title={tx("No Contests Joined Yet", "अभी कोई कॉन्टेस्ट जॉइन नहीं किया")}
          description={tx(
            "Create a Fantasy XI for an upcoming match and enter a free practice or cash contest.",
            "आने वाले मैच के लिए फ़ैंटेसी XI टीम बनाएं और फ़्री प्रैक्टिस या कैश कॉन्टेस्ट में जुड़ें।"
          )}
          actionHref="/home"
          actionLabel={tx("Explore Matches", "मैच देखें")}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {rows.map((e) => {
            const c = cMap.get(e.contestId);
            const m = mMap.get(e.matchId);
            const team = tMap.get(e.fantasyTeamId);
            return (
              <div key={e._id} className="cm-card p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-bold text-slate-500">
                      {m?.team1Short} vs {m?.team2Short} • {translateStatus(m?.status)}
                    </p>
                    <h3 className="text-sm font-black text-[#071B2D]">
                      {c?.name || tx("Contest", "कॉन्टेस्ट")}
                    </h3>
                  </div>
                  <span
                    className={
                      m?.status === "LIVE"
                        ? "cm-badge-live"
                        : m?.status === "UPCOMING"
                        ? "cm-badge-upcoming"
                        : "cm-badge-completed"
                    }
                  >
                    {formatEntryStatus(e.status)}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 border border-slate-100 p-3 text-center text-xs">
                  <div>
                    <p className="text-[10px] text-slate-500 font-bold">{tx("TEAM", "टीम")}</p>
                    <p className="font-extrabold text-[#071B2D] truncate">
                      {team?.teamName || tx("Team", "टीम")}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-500 font-bold">{tx("POINTS", "पॉइंट्स")}</p>
                    <p className="font-black text-[#009656]">{e.totalPoints || 0}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-500 font-bold">{tx("RANK", "रैंक")}</p>
                    <p className="font-black text-[#071B2D]">#{e.rank || "—"}</p>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs pt-1">
                  <span className="font-semibold text-slate-600 inline-flex items-center gap-1">
                    <Trophy className="h-3.5 w-3.5 text-[#FFB020]" />
                    {e.prizeWonCoins > 0
                      ? tx(`Won ₹${e.prizeWonCoins}!`, `₹${e.prizeWonCoins} जीते!`)
                      : tx(`Entry: ₹${e.entryCoinsPaid}`, `एंट्री: ₹${e.entryCoinsPaid}`)}
                  </span>
                  <Link
                    href={`/leaderboard/${e.contestId}`}
                    className="font-bold text-[#00B86B] inline-flex items-center gap-1 hover:underline"
                  >
                    {tx("Leaderboard", "लीडरबोर्ड")} <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
