import { NextResponse } from "next/server";
import { getAppSettings } from "@/lib/utils/helpers";
import { resolveSportsProviderConfig } from "@/lib/sports/provider";
import { syncMatchesFromSportsApi } from "@/lib/sports/matches";
import { syncLiveScorecardsFromSportsApi } from "@/lib/sports/scorecard";
import { runAutoLifecycleTasks } from "@/lib/scoring/auto-settle";
import { getCurrentUser } from "@/lib/auth";
import { isAdminRole } from "@/lib/permissions";

export const dynamic = "force-dynamic";

async function handleSyncRequest(request) {
  // Allow Vercel Cron (Authorization: Bearer CRON_SECRET), internal server.js token, or logged-in Admin
  const authHeader = request.headers.get("authorization") || "";
  const internalToken = request.headers.get("x-cm-cron-token") || "";
  const expectedToken =
    process.env.SESSION_SECRET ||
    process.env.FIREBASE_PRIVATE_KEY ||
    "cricket-mania-dev-fallback-secret-change-in-prod";
  const cronSecret = process.env.CRON_SECRET || expectedToken;

  let authorized =
    (internalToken && internalToken === expectedToken) ||
    (cronSecret && authHeader === `Bearer ${cronSecret}`);

  if (!authorized) {
    const user = await getCurrentUser();
    authorized = Boolean(user && isAdminRole(user.role));
  }
  if (!authorized) {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }

  const force = new URL(request.url).searchParams.get("force") === "1";
  const [settings, provider] = await Promise.all([
    getAppSettings(),
    resolveSportsProviderConfig(),
  ]);

  if (!provider.configured) {
    return NextResponse.json({ ok: false, skipped: true, reason: "Sports API unconfigured" });
  }
  if (!force && !settings.autoSyncEnabled) {
    return NextResponse.json({ ok: false, skipped: true, reason: "Auto-sync disabled in settings" });
  }

  // Free-tier quota guard: avoid exhausting daily 100 hits on background ticks
  if (!force) {
    const { getDb } = await import("@/lib/mongodb");
    const { COLLECTIONS } = await import("@/lib/db/collections");
    const db = await getDb();
    const lastLog = await db
      .collection(COLLECTIONS.SPORTS_API_LOGS)
      .findOne({ hitsToday: { $type: "number" } }, { sort: { createdAt: -1 } });
    if (
      lastLog &&
      new Date(lastLog.createdAt).toDateString() === new Date().toDateString() &&
      lastLog.hitsLimit &&
      lastLog.hitsToday >= lastLog.hitsLimit - 8
    ) {
      return NextResponse.json({
        ok: true,
        skipped: true,
        reason: `Daily free quota guard reached (${lastLog.hitsToday}/${lastLog.hitsLimit} hits)`,
      });
    }
  }

  const [matchesRes, scorecardsRes, lifecycleRes] = await Promise.all([
    syncMatchesFromSportsApi(),
    syncLiveScorecardsFromSportsApi(),
    runAutoLifecycleTasks(),
  ]);

  return NextResponse.json({
    ok: matchesRes.ok || scorecardsRes.ok,
    matches: matchesRes,
    scorecards: scorecardsRes,
    lifecycle: lifecycleRes,
    syncedAt: new Date().toISOString(),
  });
}

export async function GET(request) {
  return handleSyncRequest(request);
}

export async function POST(request) {
  return handleSyncRequest(request);
}
