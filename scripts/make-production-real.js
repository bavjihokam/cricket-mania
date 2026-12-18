/**
 * Purges all seeded demo/sample matches, demo contests, demo users, and demo transactions
 * from MongoDB Atlas `cricket_mania` so ONLY official live/upcoming/completed CricketData.org
 * matches, real teams/players, Super Admin, and real user records exist in production.
 */
const fs = require("fs");
const path = require("path");
const { MongoClient } = require("mongodb");

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split("\n")) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m && !process.env[m[1]]) {
      process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  }
}

const DEMO_EMAILS = [
  "player@cricketmania.app",
  "rohitfan@cricketmania.app",
  "yorker@cricketmania.app",
];

async function run() {
  loadEnvLocal();
  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI missing in environment / .env.local");
  }

  const client = new MongoClient(process.env.MONGODB_URI);
  await client.connect();
  const db = client.db(process.env.MONGODB_DB || "cricket_mania");

  const adminUser = await db.collection("users").findOne({ role: "SUPER_ADMIN" });
  const demoMatches = await db.collection("matches").find({ isDemoData: true }).toArray();
  const demoMatchIds = demoMatches.map((m) => m._id);

  const demoUsers = await db
    .collection("users")
    .find({ email: { $in: DEMO_EMAILS } })
    .toArray();
  const demoUserIds = demoUsers.map((u) => u._id);

  const report = {};

  if (demoMatchIds.length > 0) {
    report.deletedContests = (
      await db.collection("contests").deleteMany({ matchId: { $in: demoMatchIds } })
    ).deletedCount;
    report.deletedPlayingXIs = (
      await db.collection("playingXIs").deleteMany({ matchId: { $in: demoMatchIds } })
    ).deletedCount;
    report.deletedMatchEvents = (
      await db.collection("matchEvents").deleteMany({ matchId: { $in: demoMatchIds } })
    ).deletedCount;
    report.deletedPlayerPoints = (
      await db.collection("playerPoints").deleteMany({ matchId: { $in: demoMatchIds } })
    ).deletedCount;
    report.deletedSecondInningsPlayerPoints = (
      await db.collection("secondInningsPlayerPoints").deleteMany({ matchId: { $in: demoMatchIds } })
    ).deletedCount;
    report.deletedLeaderboards = (
      await db.collection("leaderboards").deleteMany({ matchId: { $in: demoMatchIds } })
    ).deletedCount;
    report.deletedMatches = (
      await db.collection("matches").deleteMany({ _id: { $in: demoMatchIds } })
    ).deletedCount;
  }

  // Delete fantasy teams, contest entries, referrals, reminders, KYC, deposits, withdrawals, notifications for demo matches or demo users
  const userOrMatchFilter = {
    $or: [
      ...(demoMatchIds.length ? [{ matchId: { $in: demoMatchIds } }] : []),
      ...(demoUserIds.length ? [{ userId: { $in: demoUserIds } }] : []),
    ],
  };
  if (userOrMatchFilter.$or.length > 0) {
    report.deletedFantasyTeams = (
      await db.collection("fantasyTeams").deleteMany(userOrMatchFilter)
    ).deletedCount;
    report.deletedContestEntries = (
      await db.collection("contestEntries").deleteMany(userOrMatchFilter)
    ).deletedCount;
  }

  if (demoUserIds.length > 0) {
    report.deletedUsers = (
      await db.collection("users").deleteMany({ _id: { $in: demoUserIds } })
    ).deletedCount;
    report.deletedProfiles = (
      await db.collection("userProfiles").deleteMany({ userId: { $in: demoUserIds } })
    ).deletedCount;
    report.deletedWallets = (
      await db.collection("virtualWallets").deleteMany({ userId: { $in: demoUserIds } })
    ).deletedCount;
    report.deletedTransactions = (
      await db.collection("virtualTransactions").deleteMany({ userId: { $in: demoUserIds } })
    ).deletedCount;
    report.deletedNotifications = (
      await db.collection("notifications").deleteMany({ userId: { $in: demoUserIds } })
    ).deletedCount;
    report.deletedWithdrawals = (
      await db.collection("withdrawalRequests").deleteMany({ userId: { $in: demoUserIds } })
    ).deletedCount;
    report.deletedDeposits = (
      await db.collection("depositRequests").deleteMany({ userId: { $in: demoUserIds } })
    ).deletedCount;
    report.deletedSocialPosts = (
      await db.collection("socialPosts").deleteMany({ userId: { $in: demoUserIds } })
    ).deletedCount;
    report.deletedGroupMessages = (
      await db.collection("groupMessages").deleteMany({ userId: { $in: demoUserIds } })
    ).deletedCount;
    report.deletedReminders = (
      await db.collection("matchReminders").deleteMany({ userId: { $in: demoUserIds } })
    ).deletedCount;
    report.deletedReferrals = (
      await db.collection("referrals").deleteMany({
        $or: [{ referrerId: { $in: demoUserIds } }, { refereeId: { $in: demoUserIds } }],
      })
    ).deletedCount;

    // Clean deleted demo users out of official Champions Club group
    if (adminUser) {
      await db.collection("groups").updateMany({}, { $pull: { memberIds: { $in: demoUserIds } } });
      await db.collection("groups").updateMany({}, { $addToSet: { memberIds: adminUser._id } });
    }
  }

  // Ensure official Champions Club group always has Super Admin as member & no demo members
  if (adminUser) {
    await db.collection("groups").updateMany({}, { $addToSet: { memberIds: adminUser._id } });
  }

  // Delete demo-only tournaments (keep any tournament referenced by real matches)
  const realMatches = await db.collection("matches").find({ isDemoData: { $ne: true } }).toArray();
  const realTourIds = [...new Set(realMatches.map((m) => m.tournamentId).filter(Boolean))];
  report.deletedDemoTournaments = (
    await db.collection("tournaments").deleteMany({ _id: { $nin: realTourIds } })
  ).deletedCount;

  // Set real INR production settings (₹0 free unutilized deposit cash on signup, ₹100 Cash Bonus)
  await db.collection("appSettings").updateOne(
    { key: "global" },
    {
      $set: {
        welcomeBonusCoins: 0,
        promotionalWelcomeCoins: 100,
        virtualCurrencyName: "INR",
        virtualCurrencySymbol: "₹",
        autoSyncEnabled: true,
        updatedAt: new Date(),
      },
    }
  );

  // Verify final counts
  const finalSummary = {
    officialMatches: await db.collection("matches").countDocuments({ isDemoData: { $ne: true } }),
    demoMatches: await db.collection("matches").countDocuments({ isDemoData: true }),
    contests: await db.collection("contests").countDocuments(),
    tournaments: await db.collection("tournaments").countDocuments(),
    players: await db.collection("players").countDocuments(),
    users: await db.collection("users").countDocuments(),
    admins: await db.collection("users").countDocuments({ role: "SUPER_ADMIN" }),
  };

  console.log("PURGE REPORT:", JSON.stringify(report, null, 2));
  console.log("FINAL PRODUCTION DB STATE:", JSON.stringify(finalSummary, null, 2));
  await client.close();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
