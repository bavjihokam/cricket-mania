#!/usr/bin/env node
/**
 * Cricket Mania Seed Script
 * Populates appSettings, adminRoles, versioned scoring rules (T20/ODI/TEST),
 * admin & sample user accounts, tournaments, real teams, 66 players,
 * clearly-labelled Sample/Demo matches (Upcoming, Live, Completed), contests,
 * fantasy teams, match events, player points, and leaderboards.
 *
 * Safe & idempotent: checks existing records before inserting.
 */
const fs = require("fs");
const path = require("path");
const bcrypt = require("bcryptjs");
const { MongoClient, ObjectId } = require("mongodb");

function loadEnv() {
  for (const file of [".env.local", ".env"]) {
    const p = path.join(__dirname, "..", file);
    if (!fs.existsSync(p)) continue;
    for (const raw of fs.readFileSync(p, "utf8").split(/\r?\n/)) {
      const line = raw.trim();
      if (!line || line.startsWith("#")) continue;
      const eq = line.indexOf("=");
      if (eq === -1) continue;
      const k = line.slice(0, eq).trim();
      const v = line.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
      if (!(k in process.env)) process.env[k] = v;
    }
  }
}

loadEnv();

const TEAM_DATA = [
  { name: "India", shortName: "IND", primaryColor: "#1D4ED8", secondaryColor: "#F97316", logoUrl: "/images/teams/ind.svg" },
  { name: "Australia", shortName: "AUS", primaryColor: "#EAB308", secondaryColor: "#15803D", logoUrl: "/images/teams/aus.svg" },
  { name: "England", shortName: "ENG", primaryColor: "#0F172A", secondaryColor: "#DC2626", logoUrl: "/images/teams/eng.svg" },
  { name: "South Africa", shortName: "SA", primaryColor: "#15803D", secondaryColor: "#FACC15", logoUrl: "/images/teams/sa.svg" },
  { name: "New Zealand", shortName: "NZ", primaryColor: "#111827", secondaryColor: "#38BDF8", logoUrl: "/images/teams/nz.svg" },
  { name: "Pakistan", shortName: "PAK", primaryColor: "#047857", secondaryColor: "#A7F3D0", logoUrl: "/images/teams/pak.svg" },
];

const SQUADS = {
  IND: [
    { name: "Rishabh Pant", shortName: "R. Pant", category: "WK", credits: 9.0, sel: 78, avgPts: 54 },
    { name: "Sanju Samson", shortName: "S. Samson", category: "WK", credits: 8.5, sel: 52, avgPts: 46 },
    { name: "Rohit Sharma", shortName: "R. Sharma", category: "BAT", credits: 9.5, sel: 84, avgPts: 61 },
    { name: "Virat Kohli", shortName: "V. Kohli", category: "BAT", credits: 10.0, sel: 91, avgPts: 68 },
    { name: "Suryakumar Yadav", shortName: "S. Yadav", category: "BAT", credits: 9.5, sel: 82, avgPts: 63 },
    { name: "Yashasvi Jaiswal", shortName: "Y. Jaiswal", category: "BAT", credits: 9.0, sel: 71, avgPts: 55 },
    { name: "Hardik Pandya", shortName: "H. Pandya", category: "AR", credits: 9.5, sel: 87, avgPts: 64 },
    { name: "Ravindra Jadeja", shortName: "R. Jadeja", category: "AR", credits: 8.5, sel: 66, avgPts: 51 },
    { name: "Axar Patel", shortName: "A. Patel", category: "AR", credits: 8.5, sel: 62, avgPts: 49 },
    { name: "Jasprit Bumrah", shortName: "J. Bumrah", category: "BOWL", credits: 9.5, sel: 92, avgPts: 67 },
    { name: "Arshdeep Singh", shortName: "A. Singh", category: "BOWL", credits: 8.5, sel: 69, avgPts: 53 },
    { name: "Kuldeep Yadav", shortName: "K. Yadav", category: "BOWL", credits: 8.5, sel: 58, avgPts: 48 },
    { name: "Mohammed Siraj", shortName: "M. Siraj", category: "BOWL", credits: 8.0, sel: 44, avgPts: 42 },
  ],
  AUS: [
    { name: "Josh Inglis", shortName: "J. Inglis", category: "WK", credits: 8.5, sel: 61, avgPts: 47 },
    { name: "Matthew Wade", shortName: "M. Wade", category: "WK", credits: 8.0, sel: 34, avgPts: 36 },
    { name: "Travis Head", shortName: "T. Head", category: "BAT", credits: 9.5, sel: 88, avgPts: 66 },
    { name: "Steve Smith", shortName: "S. Smith", category: "BAT", credits: 9.0, sel: 64, avgPts: 52 },
    { name: "Marnus Labuschagne", shortName: "M. Labuschagne", category: "BAT", credits: 8.5, sel: 49, avgPts: 44 },
    { name: "Tim David", shortName: "T. David", category: "BAT", credits: 8.0, sel: 43, avgPts: 41 },
    { name: "Mitchell Marsh", shortName: "M. Marsh", category: "AR", credits: 9.0, sel: 76, avgPts: 57 },
    { name: "Glenn Maxwell", shortName: "G. Maxwell", category: "AR", credits: 9.5, sel: 81, avgPts: 60 },
    { name: "Marcus Stoinis", shortName: "M. Stoinis", category: "AR", credits: 8.5, sel: 65, avgPts: 50 },
    { name: "Pat Cummins", shortName: "P. Cummins", category: "BOWL", credits: 9.0, sel: 83, avgPts: 59 },
    { name: "Mitchell Starc", shortName: "M. Starc", category: "BOWL", credits: 9.0, sel: 79, avgPts: 58 },
    { name: "Adam Zampa", shortName: "A. Zampa", category: "BOWL", credits: 8.5, sel: 72, avgPts: 54 },
    { name: "Josh Hazlewood", shortName: "J. Hazlewood", category: "BOWL", credits: 8.5, sel: 68, avgPts: 51 },
  ],
  ENG: [
    { name: "Jos Buttler", shortName: "J. Buttler", category: "WK", credits: 9.5, sel: 86, avgPts: 62 },
    { name: "Phil Salt", shortName: "P. Salt", category: "WK", credits: 9.0, sel: 74, avgPts: 56 },
    { name: "Harry Brook", shortName: "H. Brook", category: "BAT", credits: 9.0, sel: 71, avgPts: 54 },
    { name: "Ben Duckett", shortName: "B. Duckett", category: "BAT", credits: 8.5, sel: 55, avgPts: 46 },
    { name: "Joe Root", shortName: "J. Root", category: "BAT", credits: 9.5, sel: 77, avgPts: 59 },
    { name: "Liam Livingstone", shortName: "L. Livingstone", category: "AR", credits: 8.5, sel: 69, avgPts: 52 },
    { name: "Sam Curran", shortName: "S. Curran", category: "AR", credits: 9.0, sel: 75, avgPts: 56 },
    { name: "Will Jacks", shortName: "W. Jacks", category: "AR", credits: 8.5, sel: 61, avgPts: 48 },
    { name: "Jofra Archer", shortName: "J. Archer", category: "BOWL", credits: 9.0, sel: 80, avgPts: 58 },
    { name: "Adil Rashid", shortName: "A. Rashid", category: "BOWL", credits: 8.5, sel: 70, avgPts: 52 },
    { name: "Mark Wood", shortName: "M. Wood", category: "BOWL", credits: 8.5, sel: 63, avgPts: 49 },
    { name: "Reece Topley", shortName: "R. Topley", category: "BOWL", credits: 8.0, sel: 46, avgPts: 41 },
  ],
  SA: [
    { name: "Heinrich Klaasen", shortName: "H. Klaasen", category: "WK", credits: 9.5, sel: 85, avgPts: 63 },
    { name: "Quinton de Kock", shortName: "Q. de Kock", category: "WK", credits: 9.0, sel: 76, avgPts: 57 },
    { name: "Aiden Markram", shortName: "A. Markram", category: "BAT", credits: 9.0, sel: 74, avgPts: 55 },
    { name: "David Miller", shortName: "D. Miller", category: "BAT", credits: 8.5, sel: 64, avgPts: 49 },
    { name: "Tristan Stubbs", shortName: "T. Stubbs", category: "BAT", credits: 8.5, sel: 59, avgPts: 48 },
    { name: "Marco Jansen", shortName: "M. Jansen", category: "AR", credits: 9.0, sel: 78, avgPts: 58 },
    { name: "Wiaan Mulder", shortName: "W. Mulder", category: "AR", credits: 8.0, sel: 42, avgPts: 40 },
    { name: "Kagiso Rabada", shortName: "K. Rabada", category: "BOWL", credits: 9.0, sel: 84, avgPts: 60 },
    { name: "Anrich Nortje", shortName: "A. Nortje", category: "BOWL", credits: 8.5, sel: 71, avgPts: 53 },
    { name: "Keshav Maharaj", shortName: "K. Maharaj", category: "BOWL", credits: 8.5, sel: 62, avgPts: 48 },
    { name: "Tabraiz Shamsi", shortName: "T. Shamsi", category: "BOWL", credits: 8.0, sel: 49, avgPts: 44 },
  ],
  NZ: [
    { name: "Devon Conway", shortName: "D. Conway", category: "WK", credits: 9.0, sel: 73, avgPts: 54 },
    { name: "Finn Allen", shortName: "F. Allen", category: "WK", credits: 8.5, sel: 56, avgPts: 46 },
    { name: "Kane Williamson", shortName: "K. Williamson", category: "BAT", credits: 9.5, sel: 82, avgPts: 60 },
    { name: "Daryl Mitchell", shortName: "D. Mitchell", category: "BAT", credits: 9.0, sel: 74, avgPts: 55 },
    { name: "Glenn Phillips", shortName: "G. Phillips", category: "BAT", credits: 8.5, sel: 68, avgPts: 51 },
    { name: "Rachin Ravindra", shortName: "R. Ravindra", category: "AR", credits: 9.5, sel: 86, avgPts: 63 },
    { name: "Mitchell Santner", shortName: "M. Santner", category: "AR", credits: 8.5, sel: 71, avgPts: 53 },
    { name: "Michael Bracewell", shortName: "M. Bracewell", category: "AR", credits: 8.0, sel: 48, avgPts: 43 },
    { name: "Trent Boult", shortName: "T. Boult", category: "BOWL", credits: 9.0, sel: 84, avgPts: 60 },
    { name: "Lockie Ferguson", shortName: "L. Ferguson", category: "BOWL", credits: 8.5, sel: 67, avgPts: 50 },
    { name: "Matt Henry", shortName: "M. Henry", category: "BOWL", credits: 8.5, sel: 64, avgPts: 49 },
  ],
  PAK: [
    { name: "Mohammad Rizwan", shortName: "M. Rizwan", category: "WK", credits: 9.5, sel: 83, avgPts: 60 },
    { name: "Azam Khan", shortName: "A. Khan", category: "WK", credits: 7.5, sel: 26, avgPts: 32 },
    { name: "Babar Azam", shortName: "B. Azam", category: "BAT", credits: 9.5, sel: 87, avgPts: 63 },
    { name: "Fakhar Zaman", shortName: "F. Zaman", category: "BAT", credits: 8.5, sel: 63, avgPts: 49 },
    { name: "Saim Ayub", shortName: "S. Ayub", category: "BAT", credits: 8.0, sel: 52, avgPts: 44 },
    { name: "Shadab Khan", shortName: "S. Khan", category: "AR", credits: 9.0, sel: 74, avgPts: 55 },
    { name: "Iftikhar Ahmed", shortName: "I. Ahmed", category: "AR", credits: 8.0, sel: 49, avgPts: 42 },
    { name: "Imad Wasim", shortName: "I. Wasim", category: "AR", credits: 8.5, sel: 58, avgPts: 47 },
    { name: "Shaheen Afridi", shortName: "S. Afridi", category: "BOWL", credits: 9.5, sel: 88, avgPts: 64 },
    { name: "Naseem Shah", shortName: "N. Shah", category: "BOWL", credits: 8.5, sel: 70, avgPts: 52 },
    { name: "Haris Rauf", shortName: "H. Rauf", category: "BOWL", credits: 8.5, sel: 68, avgPts: 51 },
  ],
};

async function run() {
  const uri = process.env.MONGODB_URI;
  const dbName = process.env.MONGODB_DB || "cricket_mania";
  if (!uri) {
    console.error("Missing MONGODB_URI");
    process.exit(1);
  }

  const client = new MongoClient(uri);
  await client.connect();
  const db = client.db(dbName);
  const now = new Date();

  console.log(`Seeding Cricket Mania database: ${dbName}`);

  // 1. App Settings
  await db.collection("appSettings").updateOne(
    { key: "global" },
    {
      $setOnInsert: {
        key: "global",
        platformName: "Cricket Mania",
        virtualCurrencyName: "Mania Coins",
        virtualCurrencySymbol: "MC",
        welcomeBonusCoins: 500,
        promotionalWelcomeCoins: 100,
        referralRewardReferrer: 150,
        referralRewardReferee: 100,
        dailyPracticeRewardCoins: 50,
        promoCoinMaxUsagePercent: 25,
        deadlineMinutesBeforeStart: 5,
        teamRules: {
          totalPlayers: 11,
          maxCredits: 100,
          maxPerRealTeam: 7,
          maxTeamsPerUserPerMatch: 6,
          captainMultiplier: 2,
          viceCaptainMultiplier: 1.5,
          categories: {
            WK: { label: "Wicket Keeper", min: 1, max: 4 },
            BAT: { label: "Batter", min: 3, max: 6 },
            AR: { label: "All-Rounder", min: 1, max: 4 },
            BOWL: { label: "Bowler", min: 3, max: 6 },
          },
        },
        maintenanceMode: false,
        allowNewRegistrations: true,
        allowPrivateContests: true,
        createdAt: now,
        updatedAt: now,
      },
    },
    { upsert: true }
  );

  // 2. Admin Roles
  const roles = [
    { name: "USER", description: "Standard Fantasy Cricket player", isAdmin: false },
    { name: "SUPPORT", description: "User support, moderation, wallet inquiry, and announcements", isAdmin: true },
    { name: "MATCH_MANAGER", description: "Matches, teams, players, lineups, and live scoring events", isAdmin: true },
    { name: "CONTEST_MANAGER", description: "Contests, prize tiers, live monitoring, and reports", isAdmin: true },
    { name: "ADMIN", description: "Full platform administration except role assignment", isAdmin: true },
    { name: "SUPER_ADMIN", description: "Unrestricted platform governance and RBAC management", isAdmin: true },
  ];
  for (const r of roles) {
    await db.collection("adminRoles").updateOne(
      { name: r.name },
      { $set: { ...r, updatedAt: now }, $setOnInsert: { createdAt: now } },
      { upsert: true }
    );
  }

  // 3. Versioned Scoring Rules (T20, ODI, TEST)
  const { DEFAULT_SCORING_CONFIGS } = await import("../lib/scoring/default-rules.js");
  const scoringVersionIds = {};
  for (const fmt of ["T20", "ODI", "TEST"]) {
    const cfg = DEFAULT_SCORING_CONFIGS[fmt];
    const existing = await db
      .collection("scoringVersions")
      .findOne({ format: fmt, version: cfg.version });
    if (existing) {
      scoringVersionIds[fmt] = existing._id;
    } else {
      const ins = await db.collection("scoringVersions").insertOne({
        format: fmt,
        version: cfg.version,
        name: cfg.name,
        isActive: true,
        rules: cfg.rules,
        publishedBy: "system",
        createdAt: now,
        updatedAt: now,
      });
      scoringVersionIds[fmt] = ins.insertedId;
      await db.collection("scoringRules").insertOne({
        versionId: ins.insertedId,
        format: fmt,
        version: cfg.version,
        rules: cfg.rules,
        createdAt: now,
      });
    }
  }

  // 4. Seed Admin & Sample Users
  async function ensureSeedUser({ email, username, displayName, password, role, referralCode, coins, promoCoins, avatarColor }) {
    let user = await db.collection("users").findOne({ email });
    if (!user) {
      const passwordHash = await bcrypt.hash(password, 10);
      const ins = await db.collection("users").insertOne({
        email,
        username,
        displayName,
        mobile: "+91 9876543210",
        passwordHash,
        authProvider: "local",
        role,
        status: "ACTIVE",
        referralCode,
        referredByUserId: null,
        sessionVersion: 1,
        lastLoginAt: now,
        createdAt: now,
        updatedAt: now,
      });
      user = await db.collection("users").findOne({ _id: ins.insertedId });

      await db.collection("userProfiles").insertOne({
        userId: user._id,
        displayName,
        avatarUrl: "",
        avatarColor,
        bio: role === "USER" ? "Fantasy cricket tactician on Cricket Mania." : "Cricket Mania Operations Team",
        favoriteTeam: "India",
        notificationPrefs: {
          matchReminders: true,
          playingXI: true,
          leaderboardUpdates: true,
          contestResults: true,
          announcements: true,
          pushEnabled: false,
        },
        stats: {
          matchesPlayed: 2,
          contestsJoined: 3,
          teamsCreated: 2,
          contestsWon: 1,
          totalFantasyPoints: 612,
        },
        createdAt: now,
        updatedAt: now,
      });

      await db.collection("virtualWallets").insertOne({
        userId: user._id,
        availableCoins: coins,
        promotionalCoins: promoCoins,
        totalCoins: coins + promoCoins,
        lifetimeEarned: coins + promoCoins,
        lifetimeSpent: 0,
        currency: "MC",
        nonRedeemable: true,
        createdAt: now,
        updatedAt: now,
      });

      await db.collection("virtualTransactions").insertOne({
        txId: `SEED-${username.toUpperCase()}-${Date.now().toString(36)}`,
        idempotencyKey: `seed_welcome:${user._id.toString()}`,
        userId: user._id,
        direction: "CREDIT",
        type: "WELCOME_BONUS",
        coinBucket: "availableCoins",
        amount: coins + promoCoins,
        balanceAfter: {
          availableCoins: coins,
          promotionalCoins: promoCoins,
          totalCoins: coins + promoCoins,
        },
        description: "Cricket Mania Starter Mania Coins",
        immutable: true,
        createdAt: now,
      });

      if (role !== "USER") {
        await db.collection("adminUsers").updateOne(
          { userId: user._id },
          {
            $set: {
              userId: user._id,
              username,
              role,
              assignedAt: now,
            },
          },
          { upsert: true }
        );
      }

      await db.collection("notifications").insertOne({
        userId: user._id,
        category: "ANNOUNCEMENT",
        title: "Welcome to Cricket Mania!",
        message: "Build your Fantasy XI and compete in virtual Mania Coin contests.",
        link: "/home",
        isRead: false,
        createdAt: now,
      });
    }
    return user;
  }

  const adminUser = await ensureSeedUser({
    email: "admin@cricketmania.app",
    username: "cm_superadmin",
    displayName: "Cricket Mania Admin",
    password: "Admin@12345",
    role: "SUPER_ADMIN",
    referralCode: "CMADMIN1",
    coins: 10000,
    promoCoins: 500,
    avatarColor: "#071B2D",
  });

  const demoUser = await ensureSeedUser({
    email: "player@cricketmania.app",
    username: "cricket_pro",
    displayName: "Aarav Sharma",
    password: "Player@12345",
    role: "USER",
    referralCode: "CMPRO777",
    coins: 2500,
    promoCoins: 300,
    avatarColor: "#00B86B",
  });

  const rival1 = await ensureSeedUser({
    email: "rohitfan@cricketmania.app",
    username: "rohit_master",
    displayName: "Vikram Verma",
    password: "Player@12345",
    role: "USER",
    referralCode: "CMROHIT9",
    coins: 1800,
    promoCoins: 200,
    avatarColor: "#0EA5E9",
  });

  const rival2 = await ensureSeedUser({
    email: "yorker@cricketmania.app",
    username: "yorker_king",
    displayName: "Meera Nair",
    password: "Player@12345",
    role: "USER",
    referralCode: "CMYORK24",
    coins: 1950,
    promoCoins: 150,
    avatarColor: "#F59E0B",
  });

  // 5. Tournaments
  const tournamentSeeds = [
    { name: "Cricket Mania T20 Premier Cup", shortName: "CM T20 Cup", slug: "cm-t20-premier-cup", format: "T20", season: "2026" },
    { name: "Champions ODI Challenge", shortName: "ODI Challenge", slug: "champions-odi-challenge", format: "ODI", season: "2026" },
    { name: "World Test Championship Series", shortName: "WTC Series", slug: "wtc-test-series", format: "TEST", season: "2026" },
  ];
  const tournamentMap = {};
  for (const t of tournamentSeeds) {
    await db.collection("tournaments").updateOne(
      { slug: t.slug },
      { $setOnInsert: { ...t, isActive: true, isDemoData: true, createdAt: now } },
      { upsert: true }
    );
    tournamentMap[t.slug] = await db.collection("tournaments").findOne({ slug: t.slug });
  }

  // 6. Real Teams & Players
  const teamMap = {};
  const playersByTeam = {};
  for (const td of TEAM_DATA) {
    await db.collection("realTeams").updateOne(
      { shortName: td.shortName },
      { $setOnInsert: { ...td, createdAt: now, updatedAt: now } },
      { upsert: true }
    );
    const teamDoc = await db.collection("realTeams").findOne({ shortName: td.shortName });
    teamMap[td.shortName] = teamDoc;
    playersByTeam[td.shortName] = [];

    for (const p of SQUADS[td.shortName]) {
      await db.collection("players").updateOne(
        { name: p.name, realTeamId: teamDoc._id },
        {
          $setOnInsert: {
            name: p.name,
            shortName: p.shortName,
            realTeamId: teamDoc._id,
            teamShortName: td.shortName,
            category: p.category,
            credits: p.credits,
            selectionPercent: p.sel,
            recentPointsAvg: p.avgPts,
            recentForm: [p.avgPts + 12, p.avgPts - 8, p.avgPts + 5],
            battingStyle: p.category === "BOWL" ? "Right-hand bat" : "Aggressive batter",
            bowlingStyle: p.category === "BOWL" || p.category === "AR" ? "Fast / Spin" : "Occasional",
            avatarUrl: "",
            isAvailable: true,
            createdAt: now,
            updatedAt: now,
          },
        },
        { upsert: true }
      );
      const pDoc = await db
        .collection("players")
        .findOne({ name: p.name, realTeamId: teamDoc._id });
      playersByTeam[td.shortName].push(pDoc);
    }
  }

  // 7. Seed Matches (Clearly labelled Sample/Demo until Sports API is configured)
  const existingMatchesCount = await db.collection("matches").countDocuments();
  if (existingMatchesCount === 0) {
    const hoursFromNow = (h) => new Date(Date.now() + h * 3600 * 1000);

    const matchDefs = [
      {
        title: "India vs Australia — 1st T20I (Sample Live)",
        tournamentId: tournamentMap["cm-t20-premier-cup"]._id,
        team1: teamMap.IND,
        team2: teamMap.AUS,
        format: "T20",
        status: "LIVE",
        startTime: hoursFromNow(-1.5),
        venue: "Wankhede Stadium, Mumbai",
        pitchReport: "Batting-friendly surface with true bounce; spinners grip in middle overs.",
        isFeatured: true,
        isPublished: true,
        isDemoData: true,
        dataSource: "DEMO_SAMPLE",
        scoringVersionId: scoringVersionIds.T20,
        liveScore: {
          team1Score: "184/5",
          team1Overs: "20.0 ov",
          team2Score: "132/4",
          team2Overs: "15.2 ov",
          summary: "Australia need 53 runs in 28 balls (Sample Live Match)",
        },
      },
      {
        title: "England vs South Africa — 2nd T20I",
        tournamentId: tournamentMap["cm-t20-premier-cup"]._id,
        team1: teamMap.ENG,
        team2: teamMap.SA,
        format: "T20",
        status: "UPCOMING",
        startTime: hoursFromNow(4),
        venue: "Lord's Cricket Ground, London",
        pitchReport: "Balanced pace & bounce; seam movement early with good scoring late.",
        isFeatured: true,
        isPublished: true,
        isDemoData: true,
        dataSource: "DEMO_SAMPLE",
        scoringVersionId: scoringVersionIds.T20,
        liveScore: { team1Score: "", team1Overs: "", team2Score: "", team2Overs: "", summary: "Toss at 30 mins before start" },
      },
      {
        title: "India vs Pakistan — Super Clash ODI",
        tournamentId: tournamentMap["champions-odi-challenge"]._id,
        team1: teamMap.IND,
        team2: teamMap.PAK,
        format: "ODI",
        status: "UPCOMING",
        startTime: hoursFromNow(18),
        venue: "Narendra Modi Stadium, Ahmedabad",
        pitchReport: "High-scoring red soil track; batters dominate under lights.",
        isFeatured: true,
        isPublished: true,
        isDemoData: true,
        dataSource: "DEMO_SAMPLE",
        scoringVersionId: scoringVersionIds.ODI,
        liveScore: { team1Score: "", team1Overs: "", team2Score: "", team2Overs: "", summary: "Lineups expected soon" },
      },
      {
        title: "New Zealand vs Australia — Trans-Tasman Test",
        tournamentId: tournamentMap["wtc-test-series"]._id,
        team1: teamMap.NZ,
        team2: teamMap.AUS,
        format: "TEST",
        status: "UPCOMING",
        startTime: hoursFromNow(36),
        venue: "Basin Reserve, Wellington",
        pitchReport: "Green seamer early on Day 1; settles into great batting track on Days 2-3.",
        isFeatured: false,
        isPublished: true,
        isDemoData: true,
        dataSource: "DEMO_SAMPLE",
        scoringVersionId: scoringVersionIds.TEST,
        liveScore: { team1Score: "", team1Overs: "", team2Score: "", team2Overs: "", summary: "Squads announced" },
      },
      {
        title: "New Zealand vs England — T20 Decider (Sample Completed)",
        tournamentId: tournamentMap["cm-t20-premier-cup"]._id,
        team1: teamMap.NZ,
        team2: teamMap.ENG,
        format: "T20",
        status: "COMPLETED",
        startTime: hoursFromNow(-24),
        venue: "Eden Park, Auckland",
        pitchReport: "Short straight boundaries, high-scoring thriller.",
        isFeatured: false,
        isPublished: true,
        isFinalized: true,
        isDemoData: true,
        dataSource: "DEMO_SAMPLE",
        scoringVersionId: scoringVersionIds.T20,
        liveScore: {
          team1Score: "196/6",
          team1Overs: "20.0 ov",
          team2Score: "189/8",
          team2Overs: "20.0 ov",
          summary: "New Zealand won by 7 runs (Sample Final Result)",
        },
      },
    ];

    const insertedMatches = [];
    for (const m of matchDefs) {
      const deadlineAt = new Date(m.startTime.getTime() - 5 * 60 * 1000);
      const doc = {
        title: m.title,
        tournamentId: m.tournamentId,
        team1Id: m.team1._id,
        team2Id: m.team2._id,
        team1Short: m.team1.shortName,
        team2Short: m.team2.shortName,
        format: m.format,
        status: m.status,
        startTime: m.startTime,
        deadlineAt,
        venue: m.venue,
        pitchReport: m.pitchReport,
        isFeatured: m.isFeatured,
        isPublished: m.isPublished,
        isFinalized: Boolean(m.isFinalized),
        isDemoData: m.isDemoData,
        dataSource: m.dataSource,
        scoringVersionId: m.scoringVersionId,
        liveScore: m.liveScore,
        createdAt: now,
        updatedAt: now,
      };
      const ins = await db.collection("matches").insertOne(doc);
      insertedMatches.push({ _id: ins.insertedId, ...doc });

      // Configure Playing XI for each match (first 11 of each side)
      const xi1 = (playersByTeam[m.team1.shortName] || []).slice(0, 11).map((p) => p._id);
      const xi2 = (playersByTeam[m.team2.shortName] || []).slice(0, 11).map((p) => p._id);
      await db.collection("playingXIs").updateOne(
        { matchId: ins.insertedId },
        {
          $set: {
            matchId: ins.insertedId,
            announced: m.status !== "UPCOMING",
            playerIds: [...xi1, ...xi2],
            impactPlayerIds: [],
            updatedAt: now,
          },
          $setOnInsert: { createdAt: now },
        },
        { upsert: true }
      );

      // Seed diverse contests for every match
      const contestTemplates = [
        {
          name: "Grand Mega League",
          description: "Compete for the top Mania Coin virtual prize pool!",
          category: "MEGA",
          entryCoins: 50,
          prizePoolCoins: 5000,
          maxParticipants: 120,
          winnerCount: 25,
          maxEntriesPerUser: 3,
          guaranteed: true,
        },
        {
          name: "Head-to-Head Duel",
          description: "1v1 classic cricket strategy battle. Winner takes all Mania Coins.",
          category: "HEAD_TO_HEAD",
          entryCoins: 100,
          prizePoolCoins: 200,
          maxParticipants: 2,
          winnerCount: 1,
          maxEntriesPerUser: 1,
          guaranteed: true,
        },
        {
          name: "Small League Top 3",
          description: "Tight 10-player league where top 3 share virtual rewards.",
          category: "SMALL_LEAGUE",
          entryCoins: 40,
          prizePoolCoins: 360,
          maxParticipants: 10,
          winnerCount: 3,
          maxEntriesPerUser: 2,
          guaranteed: true,
        },
        {
          name: "Free Practice Arena",
          description: "0 Mania Coin entry — test combinations and climb the practice ranks!",
          category: "PRACTICE",
          entryCoins: 0,
          prizePoolCoins: 0,
          maxParticipants: 500,
          winnerCount: 10,
          maxEntriesPerUser: 3,
          guaranteed: true,
        },
        {
          name: "Beginner Friendly Cup",
          description: "Low-entry virtual contest crafted for newcomers.",
          category: "BEGINNER",
          entryCoins: 20,
          prizePoolCoins: 400,
          maxParticipants: 25,
          winnerCount: 8,
          maxEntriesPerUser: 2,
          guaranteed: true,
        },
      ];

      const { buildPrizeDistribution } = await import("../models/index.js");
      for (const ct of contestTemplates) {
        await db.collection("contests").insertOne({
          matchId: ins.insertedId,
          ...ct,
          prizeDistribution: buildPrizeDistribution(ct.prizePoolCoins, ct.winnerCount),
          joinedCount: 0,
          status: m.status === "COMPLETED" ? "COMPLETED" : m.status === "LIVE" ? "LIVE" : "OPEN",
          isPrivate: false,
          inviteCode: null,
          createdBy: adminUser._id,
          createdAt: now,
          updatedAt: now,
        });
      }
    }

    // 8. Seed LIVE match fantasy teams, contest entries, match events & recalculate!
    const liveMatch = insertedMatches[0];
    const indP = playersByTeam.IND;
    const ausP = playersByTeam.AUS;

    // Build 3 valid 11-player teams for demoUser, rival1, rival2
    const pickTeam = (indicesInd, indicesAus) => [
      ...indicesInd.map((i) => indP[i]),
      ...indicesAus.map((i) => ausP[i]),
    ];

    const teamConfigs = [
      {
        user: demoUser,
        name: "Aarav's Thunder XI",
        players: pickTeam([0, 2, 3, 4, 6, 9, 10], [2, 7, 9, 10]), // WK:1 BAT:4 AR:2 BOWL:4 = 11 (7 IND, 4 AUS)
        capIdx: 2, // Virat Kohli
        vcIdx: 5, // Jasprit Bumrah
      },
      {
        user: rival1,
        name: "Hitman Storm XI",
        players: pickTeam([0, 2, 3, 5, 6, 7, 9], [2, 6, 9, 11]), // WK:1 BAT:4 AR:3 BOWL:3
        capIdx: 1, // Rohit Sharma
        vcIdx: 7, // Travis Head
      },
      {
        user: rival2,
        name: "Yorker Express XI",
        players: pickTeam([1, 3, 4, 6, 8, 9, 10], [0, 2, 10, 11]), // WK:2 BAT:3 AR:2 BOWL:4
        capIdx: 5, // Jasprit Bumrah
        vcIdx: 8, // Travis Head
      },
    ];

    const liveContests = await db
      .collection("contests")
      .find({ matchId: liveMatch._id })
      .toArray();
    const megaContest = liveContests.find((c) => c.category === "MEGA");
    const practiceContest = liveContests.find((c) => c.category === "PRACTICE");

    for (const tc of teamConfigs) {
      const playerIds = tc.players.map((p) => p._id);
      const creditsUsed = tc.players.reduce((s, p) => s + p.credits, 0);
      const ftIns = await db.collection("fantasyTeams").insertOne({
        userId: tc.user._id,
        matchId: liveMatch._id,
        teamName: tc.name,
        playerIds,
        captainId: playerIds[tc.capIdx],
        viceCaptainId: playerIds[tc.vcIdx],
        creditsUsed: Math.round(creditsUsed * 10) / 10,
        totalPoints: 0,
        playerScores: [],
        createdAt: now,
        updatedAt: now,
      });

      for (const c of [megaContest, practiceContest].filter(Boolean)) {
        await db.collection("contestEntries").insertOne({
          contestId: c._id,
          matchId: liveMatch._id,
          userId: tc.user._id,
          fantasyTeamId: ftIns.insertedId,
          entryCoinsPaid: c.entryCoins,
          status: "ACTIVE",
          totalPoints: 0,
          rank: 1,
          prizeWonCoins: 0,
          createdAt: now,
          updatedAt: now,
        });
        await db.collection("contests").updateOne(
          { _id: c._id },
          { $inc: { joinedCount: 1 } }
        );
      }
    }

    // Seed sample LIVE match events for IND vs AUS
    const livePerf = [
      { player: indP[3], runs: 74, ballsFaced: 46, fours: 7, sixes: 3, isOut: true, catches: 1 }, // Kohli
      { player: indP[2], runs: 48, ballsFaced: 29, fours: 5, sixes: 3, isOut: true }, // Rohit
      { player: indP[4], runs: 36, ballsFaced: 21, fours: 3, sixes: 2, isOut: false }, // SKY
      { player: indP[0], runs: 19, ballsFaced: 14, fours: 2, sixes: 0, isOut: true, catches: 2, stumpings: 1 }, // Pant
      { player: indP[6], runs: 22, ballsFaced: 12, fours: 1, sixes: 2, isOut: false, oversBowled: 3, runsConceded: 24, wickets: 1, dotBalls: 7 }, // Hardik
      { player: indP[9], oversBowled: 3.2, maidens: 1, runsConceded: 17, wickets: 3, lbwBowled: 2, dotBalls: 12 }, // Bumrah
      { player: indP[10], oversBowled: 3, runsConceded: 26, wickets: 1, dotBalls: 6 }, // Arshdeep
      { player: ausP[2], runs: 62, ballsFaced: 35, fours: 6, sixes: 4, isOut: true }, // Head
      { player: ausP[7], runs: 34, ballsFaced: 22, fours: 3, sixes: 2, isOut: false, oversBowled: 2, runsConceded: 19, wickets: 1, dotBalls: 4 }, // Maxwell
      { player: ausP[9], oversBowled: 4, runsConceded: 31, wickets: 2, lbwBowled: 1, dotBalls: 10 }, // Cummins
      { player: ausP[10], oversBowled: 4, runsConceded: 38, wickets: 2, dotBalls: 9 }, // Starc
      { player: ausP[11], oversBowled: 4, runsConceded: 29, wickets: 1, dotBalls: 8 }, // Zampa
    ];

    for (const perf of livePerf) {
      await db.collection("matchEvents").insertOne({
        matchId: liveMatch._id,
        playerId: perf.player._id,
        eventKey: `seed-live:${liveMatch._id.toString()}:${perf.player._id.toString()}`,
        eventType: "FULL_PERFORMANCE",
        payload: {
          inPlayingXI: true,
          isImpactPlayer: false,
          runs: perf.runs || 0,
          ballsFaced: perf.ballsFaced || 0,
          fours: perf.fours || 0,
          sixes: perf.sixes || 0,
          isOut: Boolean(perf.isOut),
          oversBowled: perf.oversBowled || 0,
          maidens: perf.maidens || 0,
          runsConceded: perf.runsConceded || 0,
          wickets: perf.wickets || 0,
          lbwBowled: perf.lbwBowled || 0,
          dotBalls: perf.dotBalls || 0,
          catches: perf.catches || 0,
          stumpings: perf.stumpings || 0,
          runOutDirect: 0,
          runOutAssisted: 0,
        },
        source: "DEMO_SEED",
        reason: "Initial sample live scorecard event",
        status: "VERIFIED",
        createdAt: now,
      });
    }

    // Seed COMPLETED match fantasy team + events too
    const compMatch = insertedMatches[4];
    const nzP = playersByTeam.NZ;
    const engP = playersByTeam.ENG;
    const compTeamPlayers = [
      nzP[0], nzP[2], nzP[3], nzP[5], nzP[6], nzP[8],
      engP[0], engP[2], engP[6], engP[8], engP[9],
    ];
    const compFt = await db.collection("fantasyTeams").insertOne({
      userId: demoUser._id,
      matchId: compMatch._id,
      teamName: "Kiwi Storm XI",
      playerIds: compTeamPlayers.map((p) => p._id),
      captainId: nzP[5]._id,
      viceCaptainId: engP[0]._id,
      creditsUsed: 99,
      totalPoints: 0,
      playerScores: [],
      createdAt: now,
      updatedAt: now,
    });
    const compContest = await db
      .collection("contests")
      .findOne({ matchId: compMatch._id, category: "MEGA" });
    if (compContest) {
      await db.collection("contestEntries").insertOne({
        contestId: compContest._id,
        matchId: compMatch._id,
        userId: demoUser._id,
        fantasyTeamId: compFt.insertedId,
        entryCoinsPaid: compContest.entryCoins,
        status: "SETTLED",
        totalPoints: 0,
        rank: 1,
        prizeWonCoins: 1750,
        createdAt: now,
        updatedAt: now,
      });
      await db.collection("contests").updateOne({ _id: compContest._id }, { $inc: { joinedCount: 1 } });
    }

    const compPerf = [
      { player: nzP[5], runs: 68, ballsFaced: 41, fours: 6, sixes: 3, oversBowled: 3, runsConceded: 22, wickets: 2, dotBalls: 8 },
      { player: nzP[2], runs: 54, ballsFaced: 39, fours: 5, sixes: 1, catches: 1 },
      { player: nzP[8], oversBowled: 4, runsConceded: 24, wickets: 3, lbwBowled: 1, dotBalls: 11 },
      { player: engP[0], runs: 71, ballsFaced: 43, fours: 7, sixes: 3, catches: 1, stumpings: 1 },
      { player: engP[8], oversBowled: 4, runsConceded: 28, wickets: 2, dotBalls: 10 },
    ];
    for (const perf of compPerf) {
      await db.collection("matchEvents").insertOne({
        matchId: compMatch._id,
        playerId: perf.player._id,
        eventKey: `seed-comp:${compMatch._id.toString()}:${perf.player._id.toString()}`,
        eventType: "FULL_PERFORMANCE",
        payload: {
          inPlayingXI: true,
          isImpactPlayer: false,
          runs: perf.runs || 0,
          ballsFaced: perf.ballsFaced || 0,
          fours: perf.fours || 0,
          sixes: perf.sixes || 0,
          isOut: true,
          oversBowled: perf.oversBowled || 0,
          maidens: 0,
          runsConceded: perf.runsConceded || 0,
          wickets: perf.wickets || 0,
          lbwBowled: perf.lbwBowled || 0,
          dotBalls: perf.dotBalls || 0,
          catches: perf.catches || 0,
          stumpings: perf.stumpings || 0,
          runOutDirect: 0,
          runOutAssisted: 0,
        },
        source: "DEMO_SEED",
        reason: "Sample completed match scorecard",
        status: "VERIFIED",
        createdAt: now,
      });
    }

    console.log("Recalculating fantasy points & leaderboards for seeded live/completed matches...");
    // Direct inline calculation using our scoring engine
    const { calculatePlayerFantasyPoints, calculateFantasyTeamScore } = await import(
      "../lib/scoring/engine.js"
    );
    const t20Cfg = DEFAULT_SCORING_CONFIGS.T20;

    for (const targetMatch of [liveMatch, compMatch]) {
      const evs = await db
        .collection("matchEvents")
        .find({ matchId: targetMatch._id })
        .toArray();
      const ppMap = new Map();
      for (const ev of evs) {
        const pl = await db.collection("players").findOne({ _id: ev.playerId });
        const { totalPoints, breakdown } = calculatePlayerFantasyPoints(
          ev.payload,
          t20Cfg,
          pl?.category || "BAT"
        );
        const ppDoc = {
          matchId: targetMatch._id,
          playerId: ev.playerId,
          playerName: pl?.name || "Player",
          playerCategory: pl?.category || "BAT",
          realTeamId: pl?.realTeamId || null,
          scoringVersion: t20Cfg.version,
          stats: ev.payload,
          totalPoints,
          breakdown,
          createdAt: now,
          updatedAt: now,
        };
        await db.collection("playerPoints").updateOne(
          { matchId: targetMatch._id, playerId: ev.playerId },
          { $set: ppDoc },
          { upsert: true }
        );
        ppMap.set(ev.playerId.toString(), ppDoc);
      }

      const fTeams = await db
        .collection("fantasyTeams")
        .find({ matchId: targetMatch._id })
        .toArray();
      const scoreByTeam = new Map();
      for (const ft of fTeams) {
        const res = calculateFantasyTeamScore(ft, ppMap, t20Cfg.rules.multipliers);
        await db.collection("fantasyTeams").updateOne(
          { _id: ft._id },
          { $set: { totalPoints: res.totalPoints, playerScores: res.playerScores, lastScoredAt: now } }
        );
        scoreByTeam.set(ft._id.toString(), res.totalPoints);
      }

      const mContests = await db
        .collection("contests")
        .find({ matchId: targetMatch._id })
        .toArray();
      for (const mc of mContests) {
        const entries = await db
          .collection("contestEntries")
          .find({ contestId: mc._id })
          .toArray();
        const rows = [];
        for (const e of entries) {
          const u = await db.collection("users").findOne({ _id: e.userId });
          const prof = await db.collection("userProfiles").findOne({ userId: e.userId });
          const ft = fTeams.find((t) => t._id.equals(e.fantasyTeamId));
          rows.push({
            entry: e,
            pts: scoreByTeam.get(e.fantasyTeamId.toString()) || 0,
            username: u?.username || "player",
            displayName: u?.displayName || "Player",
            avatarColor: prof?.avatarColor || "#00B86B",
            teamName: ft?.teamName || "Team 1",
          });
        }
        rows.sort((a, b) => b.pts - a.pts);
        for (let i = 0; i < rows.length; i++) {
          const r = rows[i];
          await db.collection("leaderboards").updateOne(
            { contestId: mc._id, entryId: r.entry._id },
            {
              $set: {
                contestId: mc._id,
                matchId: targetMatch._id,
                entryId: r.entry._id,
                userId: r.entry.userId,
                fantasyTeamId: r.entry.fantasyTeamId,
                username: r.username,
                displayName: r.displayName,
                avatarColor: r.avatarColor,
                avatarUrl: "",
                teamName: r.teamName,
                totalPoints: r.pts,
                rank: i + 1,
                previousRank: i + 1,
                rankMovement: 0,
                updatedAt: now,
              },
              $setOnInsert: { createdAt: now },
            },
            { upsert: true }
          );
          await db.collection("contestEntries").updateOne(
            { _id: r.entry._id },
            { $set: { totalPoints: r.pts, rank: i + 1 } }
          );
        }
      }
    }

    // Seed initial audit log entry
    await db.collection("auditLogs").insertOne({
      actorId: adminUser._id.toString(),
      actorUsername: adminUser.username,
      actorRole: adminUser.role,
      action: "PLATFORM_INITIALIZED",
      entityType: "system",
      entityId: "cricket_mania",
      reason: "Initial database setup and sample data seeding",
      immutable: true,
      createdAt: now,
    });
  }

  console.log("Cricket Mania seed completed successfully!");
  console.log("  Super Admin : admin@cricketmania.app / Admin@12345");
  console.log("  Demo Player : player@cricketmania.app / Player@12345");
  await client.close();
}

run().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
