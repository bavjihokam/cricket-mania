import crypto from "crypto";
import { getDb, serializeDoc } from "@/lib/mongodb";
import { COLLECTIONS, DEFAULT_APP_SETTINGS } from "@/lib/db/collections";

/**
 * Escapes user input for safe MongoDB $regex searches to prevent ReDoS / regex injection.
 */
export function escapeRegex(str) {
  return String(str || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Generates an alphanumeric code suitable for referrals or private contest invites.
 */
export function generateCode(prefix = "CM", length = 6) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i++) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return prefix ? `${prefix}${out}` : out;
}

export function generateTxId(prefix = "TXN") {
  const ts = Date.now().toString(36).toUpperCase();
  const rnd = crypto.randomBytes(4).toString("hex").toUpperCase();
  return `${prefix}-${ts}-${rnd}`;
}

export function formatCoins(amount) {
  const num = Number(amount || 0);
  return `₹${num.toLocaleString("en-IN")}`;
}

export function formatNumber(amount) {
  return Number(amount || 0).toLocaleString("en-IN");
}

export function formatMatchDate(isoOrDate) {
  if (!isoOrDate) return "TBD";
  const d = new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return "TBD";
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

export function getCountdownText(targetDate) {
  if (!targetDate) return "";
  const diffMs = new Date(targetDate).getTime() - Date.now();
  if (diffMs <= 0) return "Started";
  const totalSec = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSec / 86400);
  const hrs = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (days > 0) return `${days}d ${hrs}h`;
  if (hrs > 0) return `${hrs}h ${mins}m`;
  return `${mins}m ${secs}s`;
}

export function sanitizeString(val, maxLen = 200) {
  return String(val || "")
    .replace(/[<>]/g, "")
    .trim()
    .slice(0, maxLen);
}

/**
 * Loads global application settings from MongoDB, merging defaults safely.
 */
export async function getAppSettings() {
  try {
    const db = await getDb();
    const doc = await db.collection(COLLECTIONS.APP_SETTINGS).findOne({ key: "global" });
    if (!doc) return DEFAULT_APP_SETTINGS;
    return serializeDoc({
      ...DEFAULT_APP_SETTINGS,
      ...doc,
      teamRules: {
        ...DEFAULT_APP_SETTINGS.teamRules,
        ...(doc.teamRules || {}),
        categories: {
          ...DEFAULT_APP_SETTINGS.teamRules.categories,
          ...(doc.teamRules?.categories || {}),
        },
      },
    });
  } catch {
    return DEFAULT_APP_SETTINGS;
  }
}

export function isMatchDeadlinePassed(match, deadlineOffsetMinutes = 5) {
  if (!match) return true;
  if (match.status && match.status !== "UPCOMING") return true;
  const deadline = match.deadlineAt
    ? new Date(match.deadlineAt).getTime()
    : new Date(match.startTime).getTime() - deadlineOffsetMinutes * 60 * 1000;
  return Date.now() >= deadline;
}
