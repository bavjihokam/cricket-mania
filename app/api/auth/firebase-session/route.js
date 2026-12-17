import { NextResponse } from "next/server";
import { verifyFirebaseIdToken, isFirebaseAdminConfigured } from "@/lib/firebase-admin";
import { getDb } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import { provisionNewUser, setSessionCookie } from "@/lib/auth";
import { checkRateLimit } from "@/lib/utils/rate-limit";

/**
 * Verifies a Firebase Auth ID token strictly on the server via Firebase Admin SDK,
 * reconciles or provisions the MongoDB user + virtual wallet, and sets the
 * HTTP-only signed session cookie.
 */
export async function POST(request) {
  try {
    if (!isFirebaseAdminConfigured()) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Firebase Admin SDK is not configured on the server. Add FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY to .env.local.",
        },
        { status: 503 }
      );
    }

    const ip = request.headers.get("x-forwarded-for") || "local";
    const rl = checkRateLimit(`fb_session:${ip}`, 20, 60_000);
    if (!rl.allowed) {
      return NextResponse.json({ ok: false, error: "Too many auth requests." }, { status: 429 });
    }

    const body = await request.json();
    const { idToken, username, displayName, mobile, referralCode } = body || {};
    const decoded = await verifyFirebaseIdToken(idToken);

    const db = await getDb();
    let user = await db.collection(COLLECTIONS.USERS).findOne({
      $or: [
        { firebaseUid: decoded.uid },
        ...(decoded.email ? [{ email: decoded.email.toLowerCase() }] : []),
      ],
    });

    if (!user) {
      const baseUsername =
        username ||
        (decoded.email ? decoded.email.split("@")[0] : `player_${decoded.uid.slice(0, 6)}`)
          .replace(/[^a-zA-Z0-9_]/g, "")
          .slice(0, 18) + Math.floor(10 + Math.random() * 89);

      user = await provisionNewUser({
        email: decoded.email || `${decoded.uid}@firebase.cricketmania.local`,
        firebaseUid: decoded.uid,
        authProvider: decoded.provider || "firebase",
        displayName: displayName || decoded.name || baseUsername,
        username: baseUsername,
        mobile: mobile || "",
        referralCodeUsed: referralCode || "",
        avatarUrl: decoded.picture || "",
      });
    } else {
      if (user.status === "SUSPENDED" || user.status === "BANNED") {
        return NextResponse.json(
          { ok: false, error: "Account is suspended. Contact support." },
          { status: 403 }
        );
      }
      await db.collection(COLLECTIONS.USERS).updateOne(
        { _id: user._id },
        {
          $set: {
            firebaseUid: decoded.uid,
            lastLoginAt: new Date(),
            updatedAt: new Date(),
          },
        }
      );
    }

    await setSessionCookie(user);
    return NextResponse.json({
      ok: true,
      role: user.role,
      redirectTo: user.role !== "USER" ? "/admin" : "/home",
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Firebase token verification failed." },
      { status: 401 }
    );
  }
}
