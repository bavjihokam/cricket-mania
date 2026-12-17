import { requireUser } from "@/lib/auth";
import { getDb, toObjectId, serializeDoc } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import MyMatchesClient from "@/components/matches/MyMatchesClient";
import { getServerLang } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

export default async function MyMatchesPage() {
  const user = await requireUser();
  const db = await getDb();
  const uid = toObjectId(user._id);

  const [teams, entries, { t, tx }] = await Promise.all([
    db.collection(COLLECTIONS.FANTASY_TEAMS).find({ userId: uid }).toArray(),
    db
      .collection(COLLECTIONS.CONTEST_ENTRIES)
      .find({ userId: uid, status: { $ne: "CANCELLED" } })
      .toArray(),
    getServerLang(),
  ]);

  const matchIdSet = new Set([
    ...teams.map((t) => t.matchId.toString()),
    ...entries.map((e) => e.matchId.toString()),
  ]);
  const matchIds = Array.from(matchIdSet).map(toObjectId);
  const matches = await db
    .collection(COLLECTIONS.MATCHES)
    .find({ _id: { $in: matchIds } })
    .sort({ startTime: -1 })
    .toArray();

  const items = matches.map((m) => {
    const mid = m._id.toString();
    const mTeams = teams.filter((t) => t.matchId.toString() === mid);
    const mEntries = entries.filter((e) => e.matchId.toString() === mid);
    const bestPoints = Math.max(0, ...mTeams.map((t) => Number(t.totalPoints || 0)));
    const ranks = mEntries.map((e) => Number(e.rank || 0)).filter((r) => r > 0);
    const bestRank = ranks.length ? Math.min(...ranks) : null;
    const totalWonCoins = mEntries.reduce((s, e) => s + Number(e.prizeWonCoins || 0), 0);

    return {
      match: serializeDoc(m),
      teamCount: mTeams.length,
      contestCount: mEntries.length,
      bestPoints,
      bestRank,
      totalWonCoins,
      primaryContestId: mEntries[0]?.contestId?.toString() || null,
    };
  });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-black text-[#071B2D]">{t("myMatches")}</h1>
        <p className="text-xs text-slate-500">
          {tx(
            "Monitor your upcoming, live, and completed fantasy cricket engagements.",
            "अपने आने वाले, लाइव और पूरे हुए फ़ैंटेसी क्रिकेट मैच यहाँ ट्रैक करें।"
          )}
        </p>
      </div>
      <MyMatchesClient items={items} />
    </div>
  );
}
