#!/usr/bin/env node
/**
 * Cricket Mania Database Setup Script
 * Creates all 24 MongoDB collections, applies JSON schema validation on critical
 * collections, and ensures all required indexes & unique constraints exist.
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

const ALL_COLLECTIONS = [
  "users",
  "userProfiles",
  "matches",
  "tournaments",
  "realTeams",
  "players",
  "playingXIs",
  "fantasyTeams",
  "contests",
  "contestEntries",
  "matchEvents",
  "playerPoints",
  "secondInningsPlayerPoints",
  "leaderboards",
  "virtualWallets",
  "virtualTransactions",
  "referrals",
  "notifications",
  "scoringRules",
  "scoringVersions",
  "adminUsers",
  "adminRoles",
  "auditLogs",
  "sportsApiLogs",
  "appSettings",
  "depositRequests",
  "withdrawalRequests",
  "kycRequests",
  "coupons",
  "userCoupons",
  "userFollows",
  "groups",
  "groupMessages",
  "matchReminders",
  "supportTickets",
  "socialPosts",
];

const SCHEMA_VALIDATORS = {
  users: {
    $jsonSchema: {
      bsonType: "object",
      required: ["email", "username", "role", "status"],
      properties: {
        email: { bsonType: "string" },
        username: { bsonType: "string" },
        role: {
          enum: ["USER", "SUPPORT", "MATCH_MANAGER", "CONTEST_MANAGER", "ADMIN", "SUPER_ADMIN"],
        },
        status: { enum: ["ACTIVE", "SUSPENDED", "BANNED", "PENDING"] },
      },
    },
  },
  virtualWallets: {
    $jsonSchema: {
      bsonType: "object",
      required: ["userId", "availableCoins", "promotionalCoins", "totalCoins"],
      properties: {
        availableCoins: { bsonType: ["int", "double", "long"], minimum: 0 },
        promotionalCoins: { bsonType: ["int", "double", "long"], minimum: 0 },
        totalCoins: { bsonType: ["int", "double", "long"], minimum: 0 },
      },
    },
  },
  virtualTransactions: {
    $jsonSchema: {
      bsonType: "object",
      required: ["txId", "idempotencyKey", "userId", "direction", "type", "amount"],
      properties: {
        direction: { enum: ["CREDIT", "DEBIT"] },
        amount: { bsonType: ["int", "double", "long"], minimum: 0 },
      },
    },
  },
  contests: {
    $jsonSchema: {
      bsonType: "object",
      required: ["matchId", "name", "category", "entryCoins", "maxParticipants", "status"],
      properties: {
        entryCoins: { bsonType: ["int", "double", "long"], minimum: 0 },
        maxParticipants: { bsonType: ["int", "double", "long"], minimum: 2 },
      },
    },
  },
};

async function run() {
  const uri = process.env.MONGODB_URI;
  const dbName = process.env.MONGODB_DB || "cricket_mania";
  if (!uri) {
    console.error("Missing MONGODB_URI in environment.");
    process.exit(1);
  }

  const client = new MongoClient(uri);
  await client.connect();
  const db = client.db(dbName);
  console.log(`Connected to MongoDB database: ${dbName}`);

  const existingCols = new Set(
    (await db.listCollections().toArray()).map((c) => c.name)
  );

  for (const name of ALL_COLLECTIONS) {
    if (!existingCols.has(name)) {
      const opts = SCHEMA_VALIDATORS[name]
        ? { validator: SCHEMA_VALIDATORS[name], validationLevel: "moderate" }
        : {};
      await db.createCollection(name, opts);
      console.log(`  + Created collection: ${name}`);
    } else if (SCHEMA_VALIDATORS[name]) {
      await db
        .command({
          collMod: name,
          validator: SCHEMA_VALIDATORS[name],
          validationLevel: "moderate",
        })
        .catch(() => {});
    }
  }

  // Create comprehensive indexes
  console.log("Creating indexes across all 24 collections...");
  await Promise.all([
    db.collection("users").dropIndex("firebaseUid_1").catch(() => {}),
    db.collection("matches").dropIndex("externalId_1").catch(() => {}),
    db.collection("contests").dropIndex("inviteCode_1").catch(() => {}),
  ]);

  await Promise.all([
    db.collection("users").createIndex({ email: 1 }, { unique: true }),
    db.collection("users").createIndex({ username: 1 }, { unique: true }),
    db.collection("users").createIndex({ referralCode: 1 }, { unique: true }),
    db.collection("users").createIndex(
      { firebaseUid: 1 },
      { unique: true, partialFilterExpression: { firebaseUid: { $type: "string" } } }
    ),
    db.collection("users").createIndex({ role: 1, status: 1 }),

    db.collection("userProfiles").createIndex({ userId: 1 }, { unique: true }),

    db.collection("tournaments").createIndex({ slug: 1 }, { unique: true }),
    db.collection("realTeams").createIndex({ shortName: 1 }, { unique: true }),

    db.collection("players").createIndex({ realTeamId: 1, category: 1 }),
    db.collection("players").createIndex({ name: 1 }),

    db.collection("matches").createIndex({ status: 1, startTime: 1 }),
    db.collection("matches").createIndex({ tournamentId: 1, status: 1 }),
    db.collection("matches").createIndex(
      { externalId: 1 },
      { unique: true, partialFilterExpression: { externalId: { $type: "string" } } }
    ),
    db.collection("matches").createIndex({ isFeatured: 1, isPublished: 1 }),

    db.collection("playingXIs").createIndex({ matchId: 1 }, { unique: true }),

    db.collection("fantasyTeams").createIndex({ userId: 1, matchId: 1 }),
    db.collection("fantasyTeams").createIndex({ matchId: 1, totalPoints: -1 }),

    db.collection("contests").createIndex({ matchId: 1, status: 1 }),
    db.collection("contests").createIndex({ status: 1, category: 1 }),
    db.collection("contests").createIndex(
      { inviteCode: 1 },
      { unique: true, partialFilterExpression: { inviteCode: { $type: "string" } } }
    ),

    db.collection("contestEntries").createIndex({ contestId: 1, fantasyTeamId: 1 }, { unique: true }),
    db.collection("contestEntries").createIndex({ contestId: 1, userId: 1 }),
    db.collection("contestEntries").createIndex({ userId: 1, matchId: 1 }),

    db.collection("matchEvents").createIndex({ matchId: 1, eventKey: 1 }, { unique: true }),
    db.collection("matchEvents").createIndex({ matchId: 1, playerId: 1 }),

    db.collection("playerPoints").createIndex({ matchId: 1, playerId: 1 }, { unique: true }),
    db.collection("secondInningsPlayerPoints").createIndex(
      { matchId: 1, playerId: 1, inningsMode: 1 },
      { unique: true }
    ),
    db.collection("playerPoints").createIndex({ matchId: 1, totalPoints: -1 }),

    db.collection("leaderboards").createIndex({ contestId: 1, entryId: 1 }, { unique: true }),
    db.collection("leaderboards").createIndex({ contestId: 1, rank: 1 }),
    db.collection("leaderboards").createIndex({ matchId: 1, userId: 1 }),

    db.collection("virtualWallets").createIndex({ userId: 1 }, { unique: true }),

    db.collection("virtualTransactions").createIndex({ txId: 1 }, { unique: true }),
    db.collection("virtualTransactions").createIndex({ idempotencyKey: 1 }, { unique: true }),
    db.collection("virtualTransactions").createIndex({ userId: 1, createdAt: -1 }),
    db.collection("virtualTransactions").createIndex({ type: 1, createdAt: -1 }),

    db.collection("referrals").createIndex({ refereeId: 1 }, { unique: true }),
    db.collection("referrals").createIndex({ referrerId: 1, createdAt: -1 }),

    db.collection("notifications").createIndex({ userId: 1, isRead: 1, createdAt: -1 }),

    db.collection("scoringVersions").createIndex({ format: 1, version: 1 }, { unique: true }),
    db.collection("scoringRules").createIndex({ versionId: 1, format: 1 }),

    db.collection("adminUsers").createIndex({ userId: 1 }, { unique: true }),
    db.collection("adminRoles").createIndex({ name: 1 }, { unique: true }),

    db.collection("auditLogs").createIndex({ createdAt: -1 }),
    db.collection("auditLogs").createIndex({ actorId: 1, createdAt: -1 }),
    db.collection("auditLogs").createIndex({ entityType: 1, entityId: 1 }),

    db.collection("sportsApiLogs").createIndex({ createdAt: -1 }),
    db.collection("appSettings").createIndex({ key: 1 }, { unique: true }),

    db.collection("depositRequests").createIndex({ utrNumber: 1 }, { unique: true }),
    db.collection("depositRequests").createIndex({ userId: 1, createdAt: -1 }),
    db.collection("depositRequests").createIndex({ status: 1, createdAt: -1 }),

    db.collection("withdrawalRequests").createIndex({ userId: 1, createdAt: -1 }),
    db.collection("withdrawalRequests").createIndex({ status: 1, createdAt: -1 }),

    db.collection("kycRequests").createIndex({ userId: 1 }, { unique: true }),
    db.collection("kycRequests").createIndex({ status: 1, updatedAt: -1 }),

    db.collection("coupons").createIndex({ code: 1 }, { unique: true }),
    db.collection("coupons").createIndex({ isActive: 1, scope: 1 }),

    db.collection("userCoupons").createIndex({ userId: 1, status: 1, createdAt: -1 }),
    db.collection("userCoupons").createIndex({ userId: 1, code: 1 }),

    db.collection("userFollows").createIndex({ followerId: 1, followingId: 1 }, { unique: true }),
    db.collection("userFollows").createIndex({ followingId: 1 }),

    db.collection("groups").createIndex({ inviteCode: 1 }, { unique: true }),
    db.collection("groups").createIndex({ memberIds: 1 }),

    db.collection("groupMessages").createIndex({ groupId: 1, createdAt: -1 }),

    db.collection("matchReminders").createIndex({ userId: 1, matchId: 1 }, { unique: true }),
    db.collection("matchReminders").createIndex({ matchId: 1 }),

    db.collection("supportTickets").createIndex({ userId: 1, updatedAt: -1 }),
    db.collection("supportTickets").createIndex({ status: 1, updatedAt: -1 }),

    db.collection("socialPosts").createIndex({ createdAt: -1 }),
    db.collection("socialPosts").createIndex({ userId: 1, createdAt: -1 }),
  ]);

  console.log(`All ${ALL_COLLECTIONS.length} collections and indexes verified successfully!`);
  await client.close();
}

run().catch((err) => {
  console.error("Database setup failed:", err);
  process.exit(1);
});
