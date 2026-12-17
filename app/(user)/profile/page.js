import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getDb, toObjectId } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import { computeSkillScore, computeChampionsClubTier, DAILY_QUESTS } from "@/models/index";
import ProfileForm from "@/components/profile/ProfileForm";
import SkillScoreCard from "@/components/profile/SkillScoreCard";
import DailyQuestsCard from "@/components/profile/DailyQuestsCard";
import ChampionsClubCard from "@/components/rewards/ChampionsClubCard";
import { logoutAction } from "@/app/actions/auth";
import { getServerLang } from "@/lib/i18n/server";
import { ShieldCheck, Gift, Settings, Users, LogOut } from "lucide-react";

export const dynamic = "force-dynamic";

const ROLE_HI = {
  USER: "खिलाड़ी",
  ADMIN: "एडमिन",
  SUPER_ADMIN: "सुपर एडमिन",
  MODERATOR: "मॉडरेटर",
};

const USER_STATUS_HI = {
  ACTIVE: "सक्रिय",
  SUSPENDED: "निलंबित",
  BANNED: "प्रतिबंधित",
};

export default async function ProfilePage() {
  const [user, { tx, t, isHi, translateStatus }] = await Promise.all([
    requireUser(),
    getServerLang(),
  ]);
  const db = await getDb();
  const uid = toObjectId(user._id);
  const today = new Date().toISOString().slice(0, 10);
  const startOfToday = new Date(`${today}T00:00:00.000Z`);

  const [teamsCount, entriesCount, winsCount, teamsToday, entriesToday, referralsCount, ptsAgg, claimedTxs] =
    await Promise.all([
      db.collection(COLLECTIONS.FANTASY_TEAMS).countDocuments({ userId: uid }),
      db.collection(COLLECTIONS.CONTEST_ENTRIES).countDocuments({ userId: uid, status: { $ne: "CANCELLED" } }),
      db.collection(COLLECTIONS.CONTEST_ENTRIES).countDocuments({ userId: uid, prizeWonCoins: { $gt: 0 } }),
      db.collection(COLLECTIONS.FANTASY_TEAMS).countDocuments({ userId: uid, updatedAt: { $gte: startOfToday } }),
      db.collection(COLLECTIONS.CONTEST_ENTRIES).countDocuments({ userId: uid, createdAt: { $gte: startOfToday }, status: { $ne: "CANCELLED" } }),
      db.collection(COLLECTIONS.REFERRALS).countDocuments({ referrerId: uid }),
      db.collection(COLLECTIONS.FANTASY_TEAMS).aggregate([
        { $match: { userId: uid } },
        { $group: { _id: null, pts: { $sum: "$totalPoints" } } },
      ]).toArray(),
      db.collection(COLLECTIONS.VIRTUAL_TRANSACTIONS).find({
        userId: uid,
        idempotencyKey: { $in: DAILY_QUESTS.map((q) => `daily_quest:${q.key}:${user._id}:${today}`) },
      }).toArray(),
    ]);

  const totalPoints = Math.round(ptsAgg[0]?.pts || 0);
  const skill = computeSkillScore({ teamsCount, entriesCount, winsCount, totalPoints, referralsCount });
  const club = computeChampionsClubTier({
    entriesCount,
    lifetimeSpent: user?.wallet?.lifetimeSpent || 0,
    dreamCoins: user?.wallet?.dreamCoins || 0,
  });
  const claimedKeys = new Set(claimedTxs.map((txItem) => txItem.idempotencyKey));

  const quests = DAILY_QUESTS.map((q) => {
    let eligible = true;
    if (q.key === "create_team") eligible = teamsToday >= 1;
    if (q.key === "join_contest") eligible = entriesToday >= 1;
    if (q.key === "multi_team") eligible = teamsCount >= 2;
    return {
      ...q,
      eligible,
      claimed: claimedKeys.has(`daily_quest:${q.key}:${user._id}:${today}`),
    };
  });

  const initials = (user.displayName || user.username || "CM").slice(0, 2).toUpperCase();
  const statusLabel = isHi
    ? USER_STATUS_HI[String(user.status || "").toUpperCase()] || translateStatus(user.status)
    : user.status;
  const roleLabel = isHi
    ? ROLE_HI[String(user.role || "").toUpperCase()] || user.role
    : user.role;

  return (
    <div className="grid md:grid-cols-12 gap-5">
      <div className="md:col-span-4 space-y-4">
        <div className="cm-card p-6 text-center space-y-3">
          <div
            className="h-20 w-20 rounded-full mx-auto flex items-center justify-center text-2xl font-black text-white shadow-lg"
            style={{ backgroundColor: user.profile?.avatarColor || "#00B86B" }}
          >
            {initials}
          </div>
          <div>
            <h1 className="text-lg font-black text-[#071B2D]">{user.displayName}</h1>
            <p className="text-xs font-bold text-slate-500">@{user.username}</p>
            <p className="text-[11px] text-slate-400 mt-0.5">{user.email}</p>
          </div>

          <div className="flex items-center justify-center gap-2 pt-1">
            <span className="cm-badge-upcoming">{statusLabel}</span>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-700">
              {roleLabel}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-3 border-t border-slate-100 text-xs">
            <div className="rounded-xl bg-slate-50 p-2.5">
              <p className="text-[10px] font-bold text-slate-400">{tx("TEAMS", "टीमें")}</p>
              <p className="text-base font-black text-[#071B2D]">{teamsCount}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-2.5">
              <p className="text-[10px] font-bold text-slate-400">{tx("CONTESTS", "कॉन्टेस्ट")}</p>
              <p className="text-base font-black text-[#071B2D]">{entriesCount}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-2.5">
              <p className="text-[10px] font-bold text-slate-400">{tx("WINS", "जीत")}</p>
              <p className="text-base font-black text-[#009656]">{winsCount}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-2.5">
              <p className="text-[10px] font-bold text-slate-400">{tx("FANTASY PTS", "फ़ैंटेसी पॉइंट्स")}</p>
              <p className="text-base font-black text-[#071B2D]">{totalPoints}</p>
            </div>
          </div>

          <p className="text-[10px] text-slate-400">
            {tx("Last Login:", "अंतिम लॉग इन:")}{" "}
            {user.lastLoginAt
              ? new Date(user.lastLoginAt).toLocaleString(isHi ? "hi-IN" : "en-IN")
              : tx("Now", "अभी")}
          </p>
        </div>

        <div className="cm-card p-3 space-y-1 text-xs font-bold">
          <Link href="/my-teams" className="flex items-center gap-2.5 p-2.5 rounded-xl hover:bg-slate-50">
            <Users className="h-4 w-4 text-[#00B86B]" /> {tx("My Fantasy Teams", "मेरी फ़ैंटेसी टीमें")}
          </Link>
          <Link href="/referrals" className="flex items-center gap-2.5 p-2.5 rounded-xl hover:bg-slate-50">
            <Gift className="h-4 w-4 text-[#FFB020]" /> {tx("Referral Program", "रेफ़रल प्रोग्राम")} ({user.referralCode})
          </Link>
          <Link href="/settings" className="flex items-center gap-2.5 p-2.5 rounded-xl hover:bg-slate-50">
            <Settings className="h-4 w-4 text-slate-500" /> {tx("Account & Notification Settings", "अकाउंट और नोटिफ़िकेशन सेटिंग्स")}
          </Link>
          {user.role !== "USER" && (
            <Link href="/admin" className="flex items-center gap-2.5 p-2.5 rounded-xl hover:bg-amber-50 text-amber-800">
              <ShieldCheck className="h-4 w-4 text-amber-600" /> {tx("Open Admin Dashboard", "एडमिन डैशबोर्ड खोलें")}
            </Link>
          )}
          <form action={logoutAction}>
            <button
              type="submit"
              className="w-full flex items-center gap-2.5 p-2.5 rounded-xl hover:bg-rose-50 text-rose-600"
            >
              <LogOut className="h-4 w-4" /> {t("signOut")}
            </button>
          </form>
        </div>
      </div>

      <div className="md:col-span-8 space-y-5">
        <ChampionsClubCard club={club} />
        <SkillScoreCard skill={skill} />
        <DailyQuestsCard quests={quests} />
        <ProfileForm user={user} />
      </div>
    </div>
  );
}
