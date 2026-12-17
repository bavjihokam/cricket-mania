#!/usr/bin/env node
/**
 * Non-destructive Dream11 Pro Enrichment & Migration Script.
 * - Migrates existing wallets cleanly to Dream11 3-bucket model (depositBalance, winningsBalance, promotionalCoins, dreamCoins)
 * - Enriches matches with Venue Stats, Pitch & Pace/Spin splits, Head-to-Head, Toss, and Ball-by-Ball Commentary
 * - Seeds Guru Teams, Promo Codes / Coupons, Sample Private Group Chat, and Completed Contest Winners
 * - Refreshes upcoming match schedules so Team Builder & Contests stay open for testing
 */
const fs = require("fs");
const path = require("path");
const { MongoClient } = require("mongodb");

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

async function run() {
  const uri = process.env.MONGODB_URI;
  const dbName = process.env.MONGODB_DB || "cricket_mania";
  if (!uri) throw new Error("MONGODB_URI missing in .env.local");

  const client = new MongoClient(uri);
  await client.connect();
  const db = client.db(dbName);
  const now = new Date();

  console.log("Enriching Cricket Mania database:", dbName);

  // 1. Migrate virtualWallets to 3-bucket Dream11 model
  const wallets = await db.collection("virtualWallets").find({}).toArray();
  let migratedWallets = 0;
  for (const w of wallets) {
    if (w.depositBalance === undefined || w.winningsBalance === undefined || w.dreamCoins === undefined) {
      const avail = Math.max(0, Number(w.availableCoins || 0));
      const dep = Math.floor(avail * 0.45);
      const win = avail - dep;
      await db.collection("virtualWallets").updateOne(
        { _id: w._id },
        {
          $set: {
            depositBalance: dep,
            winningsBalance: win,
            dreamCoins: w.dreamCoins !== undefined ? Number(w.dreamCoins) : 185,
            updatedAt: now,
          },
        }
      );
      migratedWallets++;
    }
  }
  console.log(`  ✓ Migrated ${migratedWallets} wallets to 3-bucket + DreamCoins`);

  // 2. Enrich matches with Venue Stats, Head-to-Head, Toss & Commentary + push upcoming times forward
  const matches = await db.collection("matches").find({}).toArray();
  const venuePresets = [
    {
      avg1stInnings: 182,
      avg2ndInnings: 168,
      paceWicketsPct: 64,
      spinWicketsPct: 36,
      batFirstWinPct: 54,
      pitchType: "Batting Friendly • True Bounce",
      weather: "28°C • Clear Evening • Low Dew",
      tossDecision: "Won toss & elected to bowl first",
    },
    {
      avg1stInnings: 169,
      avg2ndInnings: 158,
      paceWicketsPct: 52,
      spinWicketsPct: 48,
      batFirstWinPct: 48,
      pitchType: "Balanced • Spinners in Middle Overs",
      weather: "31°C • Partly Cloudy",
      tossDecision: "Toss scheduled 30 mins before start",
    },
    {
      avg1stInnings: 288,
      avg2ndInnings: 261,
      paceWicketsPct: 68,
      spinWicketsPct: 32,
      batFirstWinPct: 58,
      pitchType: "Good for Strokeplay • Seam Movement Early",
      weather: "24°C • Pleasant Breeze",
      tossDecision: "Toss scheduled 30 mins before start",
    },
  ];

  let upcomingIdx = 0;
  for (let i = 0; i < matches.length; i++) {
    const m = matches[i];
    const preset = venuePresets[i % venuePresets.length];
    const patch = {
      venueStats: m.venueStats || preset,
      headToHead: m.headToHead || {
        total: 10,
        team1Wins: 6,
        team2Wins: 4,
        recent5: [m.team1Short || "T1", m.team2Short || "T2", m.team1Short || "T1", m.team1Short || "T1", m.team2Short || "T2"],
      },
      tossInfo: m.tossInfo || (m.status === "UPCOMING" ? "Toss 30 mins before start" : `${m.team1Short || "Team 1"} won the toss and opted to bat first`),
      updatedAt: now,
    };

    if (m.status === "LIVE" && (!Array.isArray(m.commentary) || m.commentary.length === 0)) {
      patch.commentary = [
        {
          id: "c6",
          over: "15.6",
          outcome: "4",
          bowler: "J. Bumrah",
          batter: "T. Head",
          text: "J. Bumrah to T. Head, FOUR! Slashed hard over backward point to end a dramatic over!",
          createdAt: now,
        },
        {
          id: "c5",
          over: "15.5",
          outcome: "1",
          bowler: "J. Bumrah",
          batter: "G. Maxwell",
          text: "J. Bumrah to G. Maxwell, yorker dug out nicely to long-on for a single.",
          createdAt: new Date(now.getTime() - 30000),
        },
        {
          id: "c4",
          over: "15.4",
          outcome: "W",
          bowler: "J. Bumrah",
          batter: "M. Marsh",
          text: "OUT! J. Bumrah to M. Marsh, WICKET! Slower off-cutter deceives him — sharp catch at mid-off!",
          createdAt: new Date(now.getTime() - 60000),
        },
        {
          id: "c3",
          over: "15.3",
          outcome: "6",
          bowler: "J. Bumrah",
          batter: "M. Marsh",
          text: "J. Bumrah to M. Marsh, SIX! Picks the length early and launches it deep into mid-wicket!",
          createdAt: new Date(now.getTime() - 90000),
        },
        {
          id: "c2",
          over: "15.2",
          outcome: "0",
          bowler: "J. Bumrah",
          batter: "M. Marsh",
          text: "J. Bumrah to M. Marsh, zippy bouncer outside off, dot ball!",
          createdAt: new Date(now.getTime() - 120000),
        },
        {
          id: "c1",
          over: "15.1",
          outcome: "2",
          bowler: "J. Bumrah",
          batter: "T. Head",
          text: "J. Bumrah to T. Head, driven cleanly into deep extra cover for a crisp couple.",
          createdAt: new Date(now.getTime() - 150000),
        },
      ];
      patch["liveScore.crr"] = "8.75";
      patch["liveScore.rrr"] = "11.25";
      patch["liveScore.partnership"] = "46 (28)";
      patch["liveScore.fallOfWickets"] = ["38/1 (3.4 ov)", "84/2 (9.2 ov)", "134/3 (15.4 ov)"];
    }

    if (m.status === "UPCOMING") {
      upcomingIdx++;
      const hoursAhead = upcomingIdx === 1 ? 6 : upcomingIdx === 2 ? 18 : 34;
      const startTime = new Date(now.getTime() + hoursAhead * 3600_000);
      patch.startTime = startTime;
      patch.deadlineAt = new Date(startTime.getTime() - 5 * 60_000);
    }

    await db.collection("matches").updateOne({ _id: m._id }, { $set: patch });
  }
  console.log(`  ✓ Enriched ${matches.length} matches with Venue Stats, H2H, Toss & Live Commentary`);

  // 3. Enable Flexible / Auto-Clone flags on existing contests
  await db.collection("contests").updateMany(
    { category: { $in: ["SMALL_LEAGUE", "BEGINNER"] } },
    { $set: { isFlexible: true, autoClone: true } }
  );
  await db.collection("contests").updateMany(
    { category: { $in: ["MEGA", "HEAD_TO_HEAD"] } },
    { $set: { autoClone: true } }
  );

  // 4. Seed Guru / Expert Teams on Upcoming & Live matches
  const adminUser = await db.collection("users").findOne({ username: "cm_superadmin" });
  const playerUser = await db.collection("users").findOne({ username: "cricket_pro" });

  let guruCount = 0;
  for (const m of matches.filter((x) => x.status !== "COMPLETED")) {
    const existingGurus = await db
      .collection("fantasyTeams")
      .countDocuments({ matchId: m._id, isGuru: true });
    if (existingGurus >= 2) continue;

    const squad = await db
      .collection("players")
      .find({ realTeamId: { $in: [m.team1Id, m.team2Id] }, isAvailable: { $ne: false } })
      .sort({ selectionPercent: -1, credits: -1 })
      .toArray();
    if (squad.length < 11) continue;

    const buildBalanced = (offset = 0) => {
      const picked = [];
      const used = new Set();
      let credits = 0;
      for (const cat of ["WK", "AR", "BAT", "BOWL"]) {
        const list = squad.filter((p) => p.category === cat);
        const pick = list[offset % list.length] || list[0];
        if (pick && !used.has(pick._id.toString())) {
          picked.push(pick);
          used.add(pick._id.toString());
          credits += Number(pick.credits || 8);
        }
      }
      const rest = squad
        .filter((p) => !used.has(p._id.toString()))
        .sort((a, b) => (offset ? a.credits - b.credits : (b.selectionPercent || 0) - (a.selectionPercent || 0)));
      for (const p of rest) {
        if (picked.length >= 11) break;
        const left = 11 - picked.length - 1;
        if (credits + Number(p.credits || 8) + left * 6.5 <= 100) {
          picked.push(p);
          used.add(p._id.toString());
          credits += Number(p.credits || 8);
        }
      }
      const backups = squad.filter((p) => !used.has(p._id.toString())).slice(0, 4);
      return { picked, backups, credits: Math.round(credits * 10) / 10 };
    };

    const presets = [
      {
        owner: adminUser,
        name: "Grand League Batting Core XI",
        note: "High strike-rate top-order batters + death-over pace bowlers ideal for flat pitches.",
        offset: 0,
        picks: 428,
      },
      {
        owner: playerUser || adminUser,
        name: "Safe Small League All-Rounders XI",
        note: "Maximum all-rounder coverage for consistent dual points in H2H & 3-spot leagues.",
        offset: 1,
        picks: 289,
      },
    ];

    for (const gp of presets) {
      if (!gp.owner) continue;
      const { picked, backups, credits } = buildBalanced(gp.offset);
      if (picked.length !== 11) continue;
      const catCounts = { WK: 0, BAT: 0, AR: 0, BOWL: 0 };
      const rtCounts = {};
      for (const p of picked) {
        catCounts[p.category] = (catCounts[p.category] || 0) + 1;
        const rt = p.realTeamId.toString();
        rtCounts[rt] = (rtCounts[rt] || 0) + 1;
      }
      await db.collection("fantasyTeams").insertOne({
        userId: gp.owner._id,
        matchId: m._id,
        teamName: gp.name,
        playerIds: picked.map((p) => p._id),
        backupIds: backups.map((p) => p._id),
        captainId: picked[0]._id,
        viceCaptainId: picked[1]._id,
        totalCredits: credits,
        categoryCounts: catCounts,
        realTeamCounts: rtCounts,
        totalPoints: 0,
        playerScores: [],
        isGuru: true,
        guruNote: gp.note,
        guruPicksCount: gp.picks,
        guruPublishedAt: now,
        createdAt: now,
        updatedAt: now,
      });
      guruCount++;
    }
  }
  console.log(`  ✓ Seeded ${guruCount} Guru / Expert Teams`);

  // 5. Ensure Completed Match has rich Settled Winners for the Winners Tab
  const completedMatches = matches.filter((m) => m.status === "COMPLETED");
  for (const cm of completedMatches) {
    const cList = await db.collection("contests").find({ matchId: cm._id }).toArray();
    for (const c of cList) {
      const entries = await db
        .collection("contestEntries")
        .find({ contestId: c._id })
        .sort({ rank: 1, totalPoints: -1 })
        .toArray();
      if (entries.length > 0 && entries.every((e) => !e.prizeWonCoins)) {
        for (let idx = 0; idx < entries.length; idx++) {
          const prize =
            idx === 0
              ? Math.max(500, Math.round((c.prizePoolCoins || 5000) * 0.45))
              : idx === 1
              ? Math.max(250, Math.round((c.prizePoolCoins || 5000) * 0.25))
              : 100;
          await db.collection("contestEntries").updateOne(
            { _id: entries[idx]._id },
            { $set: { rank: idx + 1, prizeWonCoins: prize, status: "SETTLED", updatedAt: now } }
          );
        }
      }
    }
  }
  console.log(`  ✓ Verified Completed Match Winners data (${completedMatches.length} matches)`);

  // 6. Seed Promo Codes / Coupons
  const coupons = [
    {
      code: "MEGA25",
      title: "₹25 OFF Any Mega Contest",
      scope: "CONTEST",
      discountType: "FLAT",
      discountValue: 25,
      maxDiscount: 25,
      minAmount: 40,
      isActive: true,
    },
    {
      code: "HALFENTRY",
      title: "50% OFF Contest Entry (Max ₹75)",
      scope: "CONTEST",
      discountType: "PERCENT",
      discountValue: 50,
      maxDiscount: 75,
      minAmount: 20,
      isActive: true,
    },
    {
      code: "WELCOME50",
      title: "₹50 Extra Bonus on UPI Deposit",
      scope: "DEPOSIT",
      discountType: "FLAT",
      discountValue: 50,
      maxDiscount: 50,
      minAmount: 100,
      isActive: true,
    },
    {
      code: "DEPOSIT20",
      title: "20% Extra Cash Bonus on Deposit (Max ₹250)",
      scope: "DEPOSIT",
      discountType: "PERCENT",
      discountValue: 20,
      maxDiscount: 250,
      minAmount: 200,
      isActive: true,
    },
  ];
  for (const cp of coupons) {
    await db.collection("coupons").updateOne(
      { code: cp.code },
      {
        $setOnInsert: {
          ...cp,
          usedCount: 0,
          expiresAt: new Date(now.getTime() + 180 * 86400_000),
          createdBy: "system",
          createdAt: now,
          updatedAt: now,
        },
      },
      { upsert: true }
    );
  }
  console.log(`  ✓ Seeded ${coupons.length} Promo Codes (MEGA25, HALFENTRY, WELCOME50, DEPOSIT20)`);

  // 7. Seed Starter Private Group & Chat Messages
  if (playerUser && adminUser) {
    const existingGroup = await db.collection("groups").findOne({ inviteCode: "GRP-CHAMPS" });
    if (!existingGroup) {
      const gIns = await db.collection("groups").insertOne({
        name: "Cricket Mania Champions Club",
        description: "Official fantasy cricket tips, Playing XI alerts & friendly H2H challenges!",
        inviteCode: "GRP-CHAMPS",
        createdBy: adminUser._id,
        memberIds: [adminUser._id, playerUser._id],
        createdAt: now,
        updatedAt: now,
      });
      await db.collection("groupMessages").insertMany([
        {
          groupId: gIns.insertedId,
          userId: adminUser._id,
          username: adminUser.username,
          displayName: adminUser.displayName,
          avatarColor: "#00B86B",
          text: "Welcome to Champions Club! Share your Guru teams & private contest codes here.",
          isSystem: false,
          createdAt: new Date(now.getTime() - 300_000),
        },
        {
          groupId: gIns.insertedId,
          userId: playerUser._id,
          username: playerUser.username,
          displayName: playerUser.displayName,
          avatarColor: "#0EA5E9",
          text: "Just set my 4 priority backups (B1-B4) for today's match — ready for the Mega Contest!",
          isSystem: false,
          createdAt: new Date(now.getTime() - 120_000),
        },
      ]);
      console.log("  ✓ Seeded starter Private Group (GRP-CHAMPS) & chat messages");
    }
  }

  console.log("Dream11 Pro enrichment complete!");
  await client.close();
}

run().catch((err) => {
  console.error("Seed enrichment failed:", err);
  process.exit(1);
});
