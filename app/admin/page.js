import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/permissions";
import { getDb, serializeDoc } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import AdminOverviewCharts from "@/components/admin/AdminOverviewCharts";
import { Users, Calendar, Swords, Coins, Radio, FileText } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function AdminOverviewPage() {
  await requireAdmin(PERMISSIONS.ADMIN_DASHBOARD_VIEW);
  const db = await getDb();

  const [
    totalUsers,
    activeUsers,
    totalMatches,
    upcomingMatches,
    liveMatches,
    completedMatches,
    totalContests,
    totalEntries,
    walletAgg,
    recentAudits,
    allMatches,
    allTeams,
    allEntries,
    allUsers,
    allTxs,
  ] = await Promise.all([
    db.collection(COLLECTIONS.USERS).countDocuments(),
    db.collection(COLLECTIONS.USERS).countDocuments({ status: "ACTIVE" }),
    db.collection(COLLECTIONS.MATCHES).countDocuments(),
    db.collection(COLLECTIONS.MATCHES).countDocuments({ status: "UPCOMING" }),
    db.collection(COLLECTIONS.MATCHES).countDocuments({ status: "LIVE" }),
    db.collection(COLLECTIONS.MATCHES).countDocuments({ status: "COMPLETED" }),
    db.collection(COLLECTIONS.CONTESTS).countDocuments(),
    db.collection(COLLECTIONS.CONTEST_ENTRIES).countDocuments({ status: { $ne: "CANCELLED" } }),
    db
      .collection(COLLECTIONS.VIRTUAL_WALLETS)
      .aggregate([{ $group: { _id: null, circulation: { $sum: "$totalCoins" } } }])
      .toArray(),
    db.collection(COLLECTIONS.AUDIT_LOGS).find().sort({ createdAt: -1 }).limit(8).toArray(),
    db.collection(COLLECTIONS.MATCHES).find().sort({ startTime: -1 }).limit(6).toArray(),
    db.collection(COLLECTIONS.FANTASY_TEAMS).find({}, { projection: { matchId: 1 } }).toArray(),
    db
      .collection(COLLECTIONS.CONTEST_ENTRIES)
      .find({}, { projection: { matchId: 1, createdAt: 1 } })
      .toArray(),
    db.collection(COLLECTIONS.USERS).find({}, { projection: { createdAt: 1 } }).toArray(),
    db
      .collection(COLLECTIONS.VIRTUAL_TRANSACTIONS)
      .find({}, { projection: { createdAt: 1 } })
      .toArray(),
  ]);

  const coinCirculation = walletAgg[0]?.circulation || 0;

  // Build 7-day chart series
  const activitySeries = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
    activitySeries.push({
      day: label,
      registrations: allUsers.filter((u) => new Date(u.createdAt).toISOString().slice(0, 10) === key).length,
      entries: allEntries.filter((e) => new Date(e.createdAt).toISOString().slice(0, 10) === key).length,
      transactions: allTxs.filter((t) => new Date(t.createdAt).toISOString().slice(0, 10) === key).length,
    });
  }

  const matchParticipationSeries = allMatches.map((m) => {
    const mid = m._id.toString();
    return {
      match: `${m.team1Short} v ${m.team2Short}`,
      teams: allTeams.filter((t) => t.matchId.toString() === mid).length,
      entries: allEntries.filter((e) => e.matchId.toString() === mid).length,
    };
  });

  const kpis = [
    { label: "Total Users", value: totalUsers, sub: `${activeUsers} Active`, icon: Users, color: "text-sky-600 bg-sky-50" },
    { label: "Matches", value: totalMatches, sub: `${liveMatches} Live • ${upcomingMatches} Upcoming • ${completedMatches} Done`, icon: Calendar, color: "text-emerald-600 bg-emerald-50" },
    { label: "Contests & Entries", value: totalContests, sub: `${totalEntries} Total Entries`, icon: Swords, color: "text-indigo-600 bg-indigo-50" },
    { label: "INR Wallet Supply", value: `₹${coinCirculation.toLocaleString("en-IN")}`, sub: "Audited 3-bucket user balances", icon: Coins, color: "text-amber-600 bg-amber-50" },
  ];

  const audits = serializeDoc(recentAudits);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-[#071B2D]">Admin Dashboard Overview</h1>
          <p className="text-xs text-slate-500">
            Real-time MongoDB metrics across users, official matches, contests, and INR wallets.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/admin/leaderboards" className="cm-btn-primary text-xs">
            <Radio className="h-4 w-4" /> Live Monitoring
          </Link>
          <Link href="/admin/scoring" className="cm-btn-secondary text-xs">
            Scoring Engine
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.label} className="cm-card p-5 flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  {k.label}
                </p>
                <p className="text-2xl font-black text-[#071B2D] mt-1 tabular-nums">{k.value}</p>
                <p className="text-[11px] text-slate-500 mt-1">{k.sub}</p>
              </div>
              <div className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${k.color}`}>
                <Icon className="h-5 w-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Recharts Analytics */}
      <AdminOverviewCharts
        activitySeries={activitySeries}
        matchParticipationSeries={matchParticipationSeries}
      />

      {/* Recent Immutable Audit Logs */}
      <div className="cm-card overflow-hidden">
        <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-sm font-black text-[#071B2D] flex items-center gap-2">
            <FileText className="h-4 w-4 text-[#00B86B]" /> Recent Administrative Activities
          </h2>
          <Link href="/admin/audit-logs" className="text-xs font-bold text-[#00B86B] hover:underline">
            View Full Audit Trail →
          </Link>
        </div>
        <div className="divide-y divide-slate-100">
          {audits.map((a) => (
            <div key={a._id} className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <span className="font-black text-[#071B2D]">{a.action}</span>{" "}
                <span className="text-slate-500">by @{a.actorUsername} ({a.actorRole})</span>
                {a.reason && <p className="text-[11px] text-slate-500 mt-0.5">{a.reason}</p>}
              </div>
              <span className="text-[11px] text-slate-400">
                {new Date(a.createdAt).toLocaleString("en-IN")}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
