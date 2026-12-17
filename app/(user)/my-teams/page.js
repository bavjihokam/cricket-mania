import { requireUser } from "@/lib/auth";
import { getDb, toObjectId, serializeDoc } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import { getServerLang } from "@/lib/i18n/server";
import MyTeamsClient from "@/components/teams/MyTeamsClient";

export const dynamic = "force-dynamic";

export default async function MyTeamsPage() {
  const user = await requireUser();
  const { tx } = await getServerLang();
  const db = await getDb();
  const uid = toObjectId(user._id);

  const teams = await db
    .collection(COLLECTIONS.FANTASY_TEAMS)
    .find({ userId: uid })
    .sort({ createdAt: -1 })
    .toArray();

  const matchIds = [...new Set(teams.map((t) => t.matchId.toString()))].map(toObjectId);
  const matches = await db.collection(COLLECTIONS.MATCHES).find({ _id: { $in: matchIds } }).toArray();
  const realTeamIds = [
    ...new Set(matches.flatMap((m) => [m.team1Id?.toString(), m.team2Id?.toString()]).filter(Boolean)),
  ].map(toObjectId);

  const allSquadPlayers = await db
    .collection(COLLECTIONS.PLAYERS)
    .find({ realTeamId: { $in: realTeamIds } })
    .toArray();

  const matchMap = new Map(matches.map((m) => [m._id.toString(), m]));
  const playerMap = new Map(allSquadPlayers.map((p) => [p._id.toString(), p]));

  const hydrated = teams.map((t) => {
    const m = matchMap.get(t.matchId.toString()) || null;
    const matchSquadPlayers = m
      ? allSquadPlayers.filter(
          (p) =>
            p.realTeamId?.toString() === m.team1Id?.toString() ||
            p.realTeamId?.toString() === m.team2Id?.toString()
        )
      : [];
    return {
      ...t,
      match: m,
      players: (t.playerIds || []).map((id) => playerMap.get(id.toString())).filter(Boolean),
      matchSquadPlayers,
    };
  });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-black text-[#071B2D]">
          {tx("My Fantasy Teams", "मेरी फ़ैंटेसी टीमें")}
        </h1>
        <p className="text-xs text-slate-500">
          {tx(
            "Dream11-style pitch cards with Captain/VC portraits, 4 Priority Backups, Edit & Clone.",
            "कप्तान/उप-कप्तान फ़ोटो, 4 प्राथमिकता बैकअप, एडिट और क्लोन के साथ Dream11-स्टाइल पिच कार्ड्स।"
          )}
        </p>
      </div>
      <MyTeamsClient teams={serializeDoc(hydrated)} />
    </div>
  );
}
