#!/usr/bin/env node
/**
 * Fetches free, real cricketer portrait thumbnails from the public Wikipedia REST API
 * (verifying each article is actually about a cricketer), saves them locally to
 * `public/images/players/` for fast, reliable, rate-limit-free loading, and updates
 * `players.avatarUrl` in MongoDB.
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

const USER_AGENT = "CricketManiaApp/1.0 (https://cricketmania.local; fantasy-cricket-project)";
const OUT_DIR = path.join(__dirname, "..", "public", "images", "players");
fs.mkdirSync(OUT_DIR, { recursive: true });

// Explicit Wikipedia page title hints for players whose plain name is ambiguous
const TITLE_OVERRIDES = {
  "Steve Smith": ["Steve Smith (cricketer)"],
  "Arshdeep Singh": ["Arshdeep Singh (cricketer)"],
  "David Miller": ["David Miller (cricketer)"],
  "Mark Wood": ["Mark Wood (cricketer)"],
  "Matt Henry": ["Matt Henry (cricketer)"],
  "Azam Khan": ["Azam Khan (cricketer)"],
  "Iftikhar Ahmed": ["Iftikhar Ahmed (cricketer, born 1990)", "Iftikhar Ahmed (cricketer)"],
  "Shaheen Afridi": ["Shaheen Afridi"],
  "Suryakumar Yadav": ["Suryakumar Yadav"],
  "Matthew Wade": ["Matthew Wade"],
  "Josh Inglis": ["Josh Inglis"],
  "Tim David": ["Tim David"],
  "Phil Salt": ["Phil Salt"],
  "Harry Brook": ["Harry Brook"],
  "Ben Duckett": ["Ben Duckett"],
  "Will Jacks": ["Will Jacks"],
  "Reece Topley": ["Reece Topley"],
  "Tristan Stubbs": ["Tristan Stubbs"],
  "Marco Jansen": ["Marco Jansen"],
  "Wiaan Mulder": ["Wiaan Mulder"],
  "Tabraiz Shamsi": ["Tabraiz Shamsi"],
  "Finn Allen": ["Finn Allen"],
  "Daryl Mitchell": ["Daryl Mitchell (cricketer)"],
  "Glenn Phillips": ["Glenn Phillips (cricketer)"],
  "Michael Bracewell": ["Michael Bracewell (cricketer)"],
  "Saim Ayub": ["Saim Ayub"],
  "Shadab Khan": ["Shadab Khan"],
  "Naseem Shah": ["Naseem Shah"],
  "Haris Rauf": ["Haris Rauf"],
};

function slugify(name) {
  return String(name || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function fetchWikiSummary(title) {
  const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
    title.replace(/\s+/g, "_")
  )}`;
  const res = await fetch(url, {
    headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
  });
  if (!res.ok) return null;
  const data = await res.json().catch(() => null);
  if (!data || data.type === "disambiguation") return null;

  const text = `${data.description || ""} ${data.extract || ""}`.toLowerCase();
  if (!text.includes("cricket")) return null;

  const thumbUrl = data.thumbnail?.source || data.originalimage?.source || null;
  if (!thumbUrl) return null;
  return { thumbUrl, wikiTitle: data.title };
}

async function searchWikiCricketer(name) {
  const q = `${name} cricketer`;
  const url = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
    q
  )}&srlimit=3&format=json`;
  const res = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
  if (!res.ok) return null;
  const json = await res.json().catch(() => null);
  const hits = json?.query?.search || [];
  for (const h of hits) {
    const found = await fetchWikiSummary(h.title);
    if (found) return found;
  }
  return null;
}

async function searchWikimediaCommons(name) {
  const url = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(
    `${name} cricket`
  )}&gsrlimit=4&prop=imageinfo&iiprop=url|mime&iiurlwidth=320&format=json`;
  const res = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
  if (!res.ok) return null;
  const json = await res.json().catch(() => null);
  const pages = Object.values(json?.query?.pages || {});
  const lname = name.toLowerCase().split(" ").slice(-1)[0];
  for (const p of pages) {
    const title = String(p.title || "").toLowerCase();
    const info = p.imageinfo?.[0];
    if (!info) continue;
    if (!/^image\/(jpeg|png|webp)$/.test(info.mime || "")) continue;
    if (!title.includes(lname)) continue;
    const thumbUrl = info.thumburl || info.url;
    if (thumbUrl) return { thumbUrl, wikiTitle: p.title };
  }
  return null;
}

async function findPlayerPhoto(name) {
  const candidates = [
    ...(TITLE_OVERRIDES[name] || []),
    name,
    `${name} (cricketer)`,
  ];
  const tried = new Set();
  for (const cand of candidates) {
    if (tried.has(cand)) continue;
    tried.add(cand);
    const hit = await fetchWikiSummary(cand);
    if (hit) return hit;
  }
  const searchHit = await searchWikiCricketer(name);
  if (searchHit) return searchHit;
  return await searchWikimediaCommons(name);
}

async function downloadImage(imageUrl, slug) {
  const res = await fetch(imageUrl, {
    headers: { "User-Agent": USER_AGENT, Accept: "image/*" },
  });
  if (!res.ok) return null;
  const ct = (res.headers.get("content-type") || "").toLowerCase();
  let ext = ".jpg";
  if (ct.includes("png")) ext = ".png";
  else if (ct.includes("webp")) ext = ".webp";

  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 1000) return null;

  const filename = `${slug}${ext}`;
  const fullPath = path.join(OUT_DIR, filename);
  fs.writeFileSync(fullPath, buf);
  return `/images/players/${filename}`;
}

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

  const players = await db.collection("players").find().sort({ teamShortName: 1, name: 1 }).toArray();
  console.log(`Syncing real portraits for ${players.length} players from Wikipedia/Wikimedia...`);

  let updated = 0;
  let missing = [];

  for (const player of players) {
    const slug = slugify(`${player.teamShortName || ""}-${player.name}`);
    // Skip if already locally cached & valid
    const existingLocal = [".jpg", ".png", ".webp"]
      .map((ext) => path.join(OUT_DIR, `${slug}${ext}`))
      .find((p) => fs.existsSync(p));

    if (existingLocal) {
      const localUrl = `/images/players/${path.basename(existingLocal)}`;
      if (player.avatarUrl !== localUrl) {
        await db
          .collection("players")
          .updateOne({ _id: player._id }, { $set: { avatarUrl: localUrl, updatedAt: new Date() } });
      }
      updated++;
      continue;
    }

    try {
      const hit = await findPlayerPhoto(player.name);
      if (hit?.thumbUrl) {
        const localUrl = await downloadImage(hit.thumbUrl, slug);
        if (localUrl) {
          await db
            .collection("players")
            .updateOne({ _id: player._id }, { $set: { avatarUrl: localUrl, updatedAt: new Date() } });
          updated++;
          console.log(`  ✓ ${player.name} (${player.teamShortName}) -> ${localUrl}`);
        } else {
          missing.push(player.name);
          console.log(`  - ${player.name}: download failed`);
        }
      } else {
        missing.push(player.name);
        console.log(`  - ${player.name}: no free Wikimedia portrait found (will use jersey fallback)`);
      }
    } catch (err) {
      missing.push(player.name);
      console.log(`  - ${player.name}: error (${err?.message})`);
    }
    await sleep(160);
  }

  console.log(`\nDone! Updated ${updated}/${players.length} players with real photos.`);
  if (missing.length) {
    console.log(`Fallback jersey avatars for (${missing.length}): ${missing.join(", ")}`);
  }
  await client.close();
}

run().catch((err) => {
  console.error("Photo sync failed:", err);
  process.exit(1);
});
