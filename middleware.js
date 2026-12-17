import { NextResponse } from "next/server";

const PROTECTED_USER_PREFIXES = [
  "/home",
  "/matches",
  "/match",
  "/create-team",
  "/my-teams",
  "/contests",
  "/contest",
  "/my-contests",
  "/my-matches",
  "/leaderboard",
  "/wallet",
  "/deposit",
  "/withdraw",
  "/transactions",
  "/profile",
  "/notifications",
  "/referrals",
  "/settings",
  "/winners",
  "/rewards",
  "/kyc",
  "/groups",
  "/support",
  "/feed",
  "/series",
];

function decodeBase64Url(str) {
  const pad = str.length % 4 === 0 ? "" : "=".repeat(4 - (str.length % 4));
  const base64 = str.replace(/-/g, "+").replace(/_/g, "/") + pad;
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

async function verifyEdgeSessionToken(token) {
  try {
    if (!token || typeof token !== "string") return null;
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const [encoded, sig] = parts;
    const secret =
      process.env.SESSION_SECRET ||
      process.env.FIREBASE_PRIVATE_KEY ||
      "cricket-mania-dev-fallback-secret-change-in-prod";

    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey(
      "raw",
      enc.encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );
    const macBuf = await crypto.subtle.sign("HMAC", key, enc.encode(encoded));
    const macBytes = new Uint8Array(macBuf);
    let bin = "";
    for (let i = 0; i < macBytes.length; i++) {
      bin += String.fromCharCode(macBytes[i]);
    }
    const expectedSig = btoa(bin)
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/g, "");

    if (expectedSig !== sig) return null;
    const payload = JSON.parse(decodeBase64Url(encoded));
    if (!payload?.uid || !payload?.exp) return null;
    if (payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

export async function middleware(request) {
  const { pathname } = request.nextUrl;

  const isAdminPath = pathname === "/admin" || pathname.startsWith("/admin/");
  const isProtectedUserPath = PROTECTED_USER_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  if (!isAdminPath && !isProtectedUserPath) {
    return NextResponse.next();
  }

  const token = request.cookies.get("cm_session")?.value;
  const verified = await verifyEdgeSessionToken(token);

  if (!verified) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Note: Authoritative role & suspension verification happens in Node runtime
  // against MongoDB inside `requireUser()` / `requireAdmin()`.
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/home/:path*",
    "/matches/:path*",
    "/match/:path*",
    "/create-team/:path*",
    "/my-teams/:path*",
    "/contests/:path*",
    "/contest/:path*",
    "/my-contests/:path*",
    "/my-matches/:path*",
    "/leaderboard/:path*",
    "/wallet/:path*",
    "/deposit/:path*",
    "/withdraw/:path*",
    "/transactions/:path*",
    "/profile/:path*",
    "/notifications/:path*",
    "/referrals/:path*",
    "/settings/:path*",
    "/winners/:path*",
    "/rewards/:path*",
    "/kyc/:path*",
    "/groups/:path*",
    "/support/:path*",
    "/feed/:path*",
    "/series/:path*",
    "/admin/:path*",
  ],
};
