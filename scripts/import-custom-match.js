#!/usr/bin/env node
/**
 * Import a fully custom cricket match from a JSON file into Cricket Mania.
 *
 * Usage:
 *   pnpm import:match scripts/custom-match.example.json --dry-run
 *   pnpm import:match scripts/custom-match.example.json
 *
 * The app server must be running (local: http://localhost:3000). Set
 * IMPORT_BASE_URL to target another deployment, e.g. the production URL.
 */
const fs = require("fs");
const path = require("path");

function loadEnv() {
  for (const file of [".env.local", ".env"]) {
    const p = path.join(__dirname, "..", file);
    if (!fs.existsSync(p)) continue;
    for (const raw of fs.readFileSync(p, "utf8").split(/\r?\n/)) {
      const line = raw.trim();
      if (!line || line.startsWith("#")) continue;
      const eq = line.indexOf("=");
      if (eq === -1) continue;
      const key = line.slice(0, eq).trim();
      const value = line
        .slice(eq + 1)
        .trim()
        .replace(/^["']|["']$/g, "");
      if (!(key in process.env)) process.env[key] = value;
    }
  }
}

loadEnv();

const dryRun = process.argv.includes("--dry-run");
const fileArg = process.argv.find((a) => a.endsWith(".json"));
const jsonPath = fileArg
  ? path.resolve(fileArg)
  : path.join(__dirname, "custom-match.json");

if (!fs.existsSync(jsonPath)) {
  console.error(`JSON file not found: ${jsonPath}`);
  console.error("Copy scripts/custom-match.example.json to scripts/custom-match.json and edit it.");
  process.exit(1);
}

let payload;
try {
  payload = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
} catch (err) {
  console.error(`Invalid JSON: ${err.message}`);
  process.exit(1);
}

const baseUrl = (
  process.env.IMPORT_BASE_URL ||
  "http://localhost:3000"
).replace(/\/$/, "");
const token =
  process.env.SESSION_SECRET ||
  process.env.FIREBASE_PRIVATE_KEY ||
  "cricket-mania-dev-fallback-secret-change-in-prod";

async function main() {
  const res = await fetch(`${baseUrl}/api/admin/import-custom-match`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-cm-cron-token": token,
    },
    body: JSON.stringify({ ...payload, dryRun }),
  });
  const data = await res.json();
  console.log(JSON.stringify(data, null, 2));
  if (!res.ok || !data.ok) process.exitCode = 1;
}

main().catch((err) => {
  console.error(`Import request failed: ${err.message}`);
  console.error(`Is the app running at ${baseUrl}?`);
  process.exit(1);
});
