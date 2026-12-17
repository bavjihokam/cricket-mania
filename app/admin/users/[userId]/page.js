import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/permissions";
import { getDb, toObjectId, serializeDoc } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import AdminUserDetailClient from "@/components/admin/AdminUserDetailClient";

export const dynamic = "force-dynamic";

export default async function AdminUserDetailPage({ params }) {
  const admin = await requireAdmin(PERMISSIONS.USERS_VIEW);
  const { userId } = await params;
  const uid = toObjectId(userId);
  if (!uid) notFound();

  const db = await getDb();
  const user = await db
    .collection(COLLECTIONS.USERS)
    .findOne({ _id: uid }, { projection: { passwordHash: 0, resetToken: 0, resetTokenExp: 0 } });
  if (!user) notFound();

  const [
    profile,
    wallet,
    transactions,
    teams,
    entries,
    deposits,
    withdrawals,
    kyc,
    referrals,
    tickets,
    players,
    matches,
    contests,
  ] = await Promise.all([
    db.collection(COLLECTIONS.USER_PROFILES).findOne({ userId: uid }),
    db.collection(COLLECTIONS.VIRTUAL_WALLETS).findOne({ userId: uid }),
    db.collection(COLLECTIONS.VIRTUAL_TRANSACTIONS).find({ userId: uid }).sort({ createdAt: -1 }).limit(60).toArray(),
    db.collection(COLLECTIONS.FANTASY_TEAMS).find({ userId: uid }).sort({ createdAt: -1 }).limit(40).toArray(),
    db.collection(COLLECTIONS.CONTEST_ENTRIES).find({ userId: uid }).sort({ createdAt: -1 }).limit(60).toArray(),
    db.collection(COLLECTIONS.DEPOSIT_REQUESTS).find({ userId: uid }).sort({ createdAt: -1 }).limit(30).toArray(),
    db.collection(COLLECTIONS.WITHDRAWAL_REQUESTS).find({ userId: uid }).sort({ createdAt: -1 }).limit(30).toArray(),
    db.collection(COLLECTIONS.KYC_REQUESTS).findOne({ userId: uid }),
    db.collection(COLLECTIONS.REFERRALS).find({ referrerId: uid }).sort({ createdAt: -1 }).limit(30).toArray(),
    db.collection(COLLECTIONS.SUPPORT_TICKETS).find({ userId: uid }).sort({ createdAt: -1 }).limit(20).toArray(),
    db.collection(COLLECTIONS.PLAYERS).find({}, { projection: { name: 1, shortName: 1, teamShortName: 1, category: 1 } }).toArray(),
    db.collection(COLLECTIONS.MATCHES).find({}, { projection: { team1Short: 1, team2Short: 1, status: 1 } }).toArray(),
    db.collection(COLLECTIONS.CONTESTS).find({}, { projection: { name: 1, entryCoins: 1, prizePoolCoins: 1 } }).toArray(),
  ]);

  const pMap = new Map(players.map((p) => [p._id.toString(), p]));
  const mMap = new Map(matches.map((m) => [m._id.toString(), m]));
  const cMap = new Map(contests.map((c) => [c._id.toString(), c]));

  const hydratedTeams = teams.map((t) => ({
    ...t,
    matchLabel: mMap.get(t.matchId?.toString())
      ? `${mMap.get(t.matchId.toString()).team1Short} vs ${mMap.get(t.matchId.toString()).team2Short}`
      : "Match",
    captainName: pMap.get(t.captainId?.toString())?.shortName || "—",
    viceCaptainName: pMap.get(t.viceCaptainId?.toString())?.shortName || "—",
    playerNames: (t.playerIds || []).map((id) => pMap.get(id.toString())?.shortName || "?"),
  }));

  const hydratedEntries = entries.map((e) => ({
    ...e,
    contestName: cMap.get(e.contestId?.toString())?.name || "Contest",
    matchLabel: mMap.get(e.matchId?.toString())
      ? `${mMap.get(e.matchId.toString()).team1Short} vs ${mMap.get(e.matchId.toString()).team2Short}`
      : "Match",
  }));

  return (
    <AdminUserDetailClient
      adminRole={admin.role}
      user={serializeDoc(user)}
      profile={serializeDoc(profile)}
      wallet={serializeDoc(
        wallet || {
          depositBalance: 0,
          winningsBalance: 0,
          promotionalCoins: 0,
          lockedBalance: 0,
          dreamCoins: 0,
          totalCoins: 0,
        }
      )}
      transactions={serializeDoc(transactions)}
      teams={serializeDoc(hydratedTeams)}
      entries={serializeDoc(hydratedEntries)}
      deposits={serializeDoc(deposits)}
      withdrawals={serializeDoc(withdrawals)}
      kyc={serializeDoc(kyc)}
      referrals={serializeDoc(referrals)}
      tickets={serializeDoc(tickets)}
    />
  );
}
