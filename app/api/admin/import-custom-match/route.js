import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { isAdminRole } from "@/lib/permissions";
import { importCustomMatch } from "@/lib/admin/import-custom-match";

export const dynamic = "force-dynamic";

function getFallbackSecret() {
  return (
    process.env.SESSION_SECRET ||
    process.env.FIREBASE_PRIVATE_KEY ||
    "cricket-mania-dev-fallback-secret-change-in-prod"
  );
}

export async function POST(request) {
  try {
    const token = request.headers.get("x-cm-cron-token") || "";
    let authorized = Boolean(token && token === getFallbackSecret());

    if (!authorized) {
      const user = await getCurrentUser();
      authorized = Boolean(user && isAdminRole(user.role));
    }
    if (!authorized) {
      return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const result = await importCustomMatch(body, { dryRun: Boolean(body?.dryRun) });
    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Custom match import failed." },
      { status: 500 }
    );
  }
}
