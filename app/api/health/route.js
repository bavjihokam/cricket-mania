import { NextResponse } from "next/server";
import { getDb } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import { isFirebaseAdminConfigured } from "@/lib/firebase-admin";
import { resolveSportsProviderConfig } from "@/lib/sports/provider";
import { getIO } from "@/lib/realtime/emitter";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const db = await getDb();
    await db.command({ ping: 1 });
    const [collections, officialMatches, demoMatches, sportsApi] = await Promise.all([
      db.listCollections().toArray().then((arr) => arr.length),
      db.collection(COLLECTIONS.MATCHES).countDocuments({ isDemoData: { $ne: true } }),
      db.collection(COLLECTIONS.MATCHES).countDocuments({ isDemoData: true }),
      resolveSportsProviderConfig(),
    ]);
    return NextResponse.json({
      ok: true,
      app: "Cricket Mania",
      mode: "production",
      database: { connected: true, collections, officialMatches, demoMatches },
      firebaseAdminConfigured: isFirebaseAdminConfigured(),
      sportsApi: { configured: sportsApi.configured, providerLabel: sportsApi.providerLabel },
      socketIOActive: Boolean(getIO()),
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Health check failed" },
      { status: 500 }
    );
  }
}
