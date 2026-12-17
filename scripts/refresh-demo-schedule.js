#!/usr/bin/env node
/**
 * Refreshes sample upcoming match schedules into the future and balances player
 * credit values into a realistic 6.5–10.0 credit distribution so users can
 * comfortably craft diverse 11-player teams within the 100-credit cap.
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

// Realistic balanced credit adjustments (budget & mid-tier players)
const BALANCED_CREDITS = {
  "Sanju Samson": 7.5,
  "Yashasvi Jaiswal": 8.0,
  "Ravindra Jadeja": 8.0,
  "Axar Patel": 7.5,
  "Arshdeep Singh": 7.5,
  "Kuldeep Yadav": 7.5,
  "Mohammed Siraj": 7.0,

  "Josh Inglis": 7.5,
  "Matthew Wade": 7.0,
  "Marnus Labuschagne": 7.5,
  "Tim David": 7.0,
  "Marcus Stoinis": 7.5,
  "Adam Zampa": 7.5,
  "Josh Hazlewood": 7.5,

  "Phil Salt": 8.0,
  "Ben Duckett": 7.5,
  "Liam Livingstone": 7.5,
  "Will Jacks": 7.5,
  "Adil Rashid": 7.5,
  "Mark Wood": 7.5,
  "Reece Topley": 7.0,

  "Quinton de Kock": 8.0,
  "David Miller": 7.5,
  "Tristan Stubbs": 7.5,
  "Wiaan Mulder": 7.0,
  "Anrich Nortje": 7.5,
  "Keshav Maharaj": 7.5,
  "Tabraiz Shamsi": 7.0,

  "Finn Allen": 7.5,
  "Glenn Phillips": 7.5,
  "Mitchell Santner": 7.5,
  "Michael Bracewell": 7.0,
  "Lockie Ferguson": 7.5,
  "Matt Henry": 7.5,

  "Azam Khan": 6.5,
  "Fakhar Zaman": 7.5,
  "Saim Ayub": 7.0,
  "Iftikhar Ahmed": 7.0,
  "Imad Wasim": 7.5,
  "Naseem Shah": 7.5,
  "Haris Rauf": 7.5,
};

async function run() {
  const client = new MongoClient(process.env.MONGODB_URI);
  await client.connect();
  const db = client.db(process.env.MONGODB_DB || "cricket_mania");
  const now = Date.now();
  const hrs = (h) => new Date(now + h * 3600 * 1000);

  // 1. Reschedule all UPCOMING demo matches safely into the future
  const upcoming = await db
    .collection("matches")
    .find({ status: "UPCOMING", isDemoData: true })
    .sort({ createdAt: 1 })
    .toArray();

  const offsets = [6, 18, 36, 48, 60];
  for (let i = 0; i < upcoming.length; i++) {
    const m = upcoming[i];
    const startTime = hrs(offsets[i] || (i + 1) * 12);
    const deadlineAt = new Date(startTime.getTime() - 5 * 60 * 1000);
    await db.collection("matches").updateOne(
      { _id: m._id },
      { $set: { startTime, deadlineAt, updatedAt: new Date() } }
    );
    await db.collection("contests").updateMany(
      { matchId: m._id, status: { $in: ["CLOSED", "LIVE"] } },
      { $set: { status: "OPEN", updatedAt: new Date() } }
    );
    console.log(`  ✓ Rescheduled "${m.title}" -> ${startTime.toLocaleString("en-IN")}`);
  }

  // 2. Balance player credit distribution
  let creditUpdates = 0;
  for (const [name, credits] of Object.entries(BALANCED_CREDITS)) {
    const res = await db
      .collection("players")
      .updateMany({ name }, { $set: { credits, updatedAt: new Date() } });
    creditUpdates += res.modifiedCount;
  }
  console.log(`  ✓ Balanced credits for ${creditUpdates} players (6.5–10.0 Cr range).`);

  await client.close();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
