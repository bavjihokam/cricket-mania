import { requireAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/permissions";
import { getDb, serializeDoc } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";

export const dynamic = "force-dynamic";

export default async function AdminReferralsPage() {
  await requireAdmin(PERMISSIONS.REFERRALS_VIEW);
  const db = await getDb();
  const referrals = serializeDoc(
    await db.collection(COLLECTIONS.REFERRALS).find().sort({ createdAt: -1 }).limit(100).toArray()
  );
  const totalRewarded = referrals.reduce(
    (s, r) => s + Number(r.referrerRewardCoins || 0) + Number(r.refereeRewardCoins || 0),
    0
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-black text-[#071B2D]">Referral Program Monitoring</h1>
        <p className="text-xs text-slate-500">
          Unique referee constraint enforced at MongoDB index level; self-referrals blocked server-side.
        </p>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <div className="cm-card p-5">
          <p className="text-[10px] font-bold uppercase text-slate-500">Total Verified Referrals</p>
          <p className="text-2xl font-black text-[#071B2D] mt-1">{referrals.length}</p>
        </div>
        <div className="cm-card p-5">
          <p className="text-[10px] font-bold uppercase text-slate-500">Total Referral Bonus Issued</p>
          <p className="text-2xl font-black text-[#009656] mt-1">₹{totalRewarded.toLocaleString("en-IN")}</p>
        </div>
      </div>

      <div className="cm-card overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-[10px] font-extrabold uppercase text-slate-500 border-b border-slate-200">
            <tr>
              <th className="px-4 py-3">Referrer</th>
              <th className="px-3 py-3">Referee</th>
              <th className="px-3 py-3">Code Used</th>
              <th className="px-3 py-3 text-right">Rewards Issued</th>
              <th className="px-4 py-3 text-right">Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {referrals.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                  No referral records yet.
                </td>
              </tr>
            ) : (
              referrals.map((r) => (
                <tr key={r._id}>
                  <td className="px-4 py-2.5 font-extrabold">@{r.referrerUsername}</td>
                  <td className="px-3 py-2.5 font-bold">@{r.refereeUsername}</td>
                  <td className="px-3 py-2.5 font-mono">{r.referralCode}</td>
                  <td className="px-3 py-2.5 text-right font-bold text-[#009656]">
                    +₹{r.referrerRewardCoins} / +₹{r.refereeRewardCoins}
                  </td>
                  <td className="px-4 py-2.5 text-right text-slate-500">
                    {new Date(r.createdAt).toLocaleString("en-IN")}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
