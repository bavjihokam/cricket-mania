import crypto from "crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDb, toObjectId, serializeDoc } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import { isAdminRole, hasPermission } from "@/lib/permissions";
import { generateCode, getAppSettings } from "@/lib/utils/helpers";
import { creditVirtualCoins, ensureVirtualWallet } from "@/lib/wallet/ledger";

export const SESSION_COOKIE_NAME = "cm_session";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

function getSessionSecret() {
  return (
    process.env.SESSION_SECRET ||
    process.env.FIREBASE_PRIVATE_KEY ||
    "cricket-mania-dev-fallback-secret-change-in-prod"
  );
}

export function signSessionToken(payload) {
  const data = {
    uid: String(payload.userId),
    ver: Number(payload.sessionVersion || 1),
    exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS,
  };
  const encoded = Buffer.from(JSON.stringify(data)).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token) {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expected = crypto
    .createHmac("sha256", getSessionSecret())
    .update(encoded)
    .digest("base64url");

  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return null;
    }
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    if (!parsed?.uid || !parsed?.exp || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function setSessionCookie(user) {
  const token = signSessionToken({
    userId: user._id.toString(),
    sessionVersion: user.sessionVersion || 1,
  });
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
  return token;
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function hashPassword(password) {
  return await bcrypt.hash(password, 10);
}

export async function verifyPassword(password, hash) {
  if (!hash) return false;
  return await bcrypt.compare(password, hash);
}

/**
 * Reads HTTP-only session cookie, verifies signature, and loads authoritative
 * user + role + status + wallet directly from MongoDB. Never trusts client claims.
 */
export async function getCurrentUser() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!token) return null;

    const decoded = verifySessionToken(token);
    if (!decoded) return null;

    const uid = toObjectId(decoded.uid);
    if (!uid) return null;

    const db = await getDb();
    const user = await db.collection(COLLECTIONS.USERS).findOne({ _id: uid });
    if (!user) return null;
    if (user.status === "SUSPENDED" || user.status === "BANNED") return null;
    if ((user.sessionVersion || 1) !== (decoded.ver || 1)) return null;

    const [profile, wallet, unreadNotifications] = await Promise.all([
      db.collection(COLLECTIONS.USER_PROFILES).findOne({ userId: uid }),
      db.collection(COLLECTIONS.VIRTUAL_WALLETS).findOne({ userId: uid }),
      db.collection(COLLECTIONS.NOTIFICATIONS).countDocuments({
        userId: uid,
        isRead: false,
      }),
    ]);

    const { passwordHash, resetToken, resetTokenExp, ...safeUser } = user;
    return serializeDoc({
      ...safeUser,
      profile: profile || null,
      wallet: wallet || {
        availableCoins: 0,
        promotionalCoins: 0,
        totalCoins: 0,
      },
      unreadNotifications,
    });
  } catch (err) {
    console.error("[CricketMania getCurrentUser Error]", err?.message);
    return null;
  }
}

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  return user;
}

export async function requireAdmin(requiredPermission = null) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/admin");
  }
  if (!isAdminRole(user.role)) {
    redirect("/home");
  }
  if (requiredPermission && !hasPermission(user.role, requiredPermission)) {
    redirect("/admin?error=forbidden");
  }
  return user;
}

export async function assertServerActionUser() {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error("Authentication required. Please log in.");
  }
  return user;
}

export async function assertServerActionAdmin(requiredPermission = null) {
  const user = await assertServerActionUser();
  if (!isAdminRole(user.role)) {
    throw new Error("Forbidden: Admin access required.");
  }
  if (requiredPermission && !hasPermission(user.role, requiredPermission)) {
    throw new Error(`Forbidden: Missing permission ${requiredPermission}`);
  }
  return user;
}

/**
 * Creates a full Cricket Mania user account, profile, unique referral code,
 * virtual wallet with welcome bonus, optional referral bonus, and welcome notification.
 */
export async function provisionNewUser({
  email,
  passwordHash = null,
  firebaseUid = null,
  authProvider = "local",
  displayName,
  username,
  mobile = "",
  referralCodeUsed = "",
  role = "USER",
  avatarUrl = "",
}) {
  const db = await getDb();
  const normalizedEmail = String(email).trim().toLowerCase();
  const cleanUsername = String(username)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "");

  const existing = await db.collection(COLLECTIONS.USERS).findOne({
    $or: [
      { email: normalizedEmail },
      { username: cleanUsername },
      ...(firebaseUid ? [{ firebaseUid }] : []),
    ],
  });

  if (existing) {
    if (existing.email === normalizedEmail) {
      throw new Error("An account with this email already exists.");
    }
    if (existing.username === cleanUsername) {
      throw new Error("This username is already taken. Choose another.");
    }
    throw new Error("Account already registered.");
  }

  let myReferralCode = generateCode("CM", 6);
  for (let i = 0; i < 5; i++) {
    const clash = await db
      .collection(COLLECTIONS.USERS)
      .findOne({ referralCode: myReferralCode });
    if (!clash) break;
    myReferralCode = generateCode("CM", 7);
  }

  const now = new Date();
  const palette = ["#00B86B", "#0EA5E9", "#F59E0B", "#8B5CF6", "#EC4899", "#14B8A6"];
  const avatarColor = palette[Math.floor(Math.random() * palette.length)];

  const userDoc = {
    email: normalizedEmail,
    username: cleanUsername,
    displayName: String(displayName || cleanUsername).trim(),
    mobile: String(mobile || "").trim(),
    passwordHash,
    ...(firebaseUid ? { firebaseUid } : {}),
    authProvider,
    role,
    status: "ACTIVE",
    referralCode: myReferralCode,
    referredByUserId: null,
    sessionVersion: 1,
    lastLoginAt: now,
    createdAt: now,
    updatedAt: now,
  };

  const insertRes = await db.collection(COLLECTIONS.USERS).insertOne(userDoc);
  const newUserId = insertRes.insertedId;

  await db.collection(COLLECTIONS.USER_PROFILES).insertOne({
    userId: newUserId,
    displayName: userDoc.displayName,
    avatarUrl: avatarUrl || "",
    avatarColor,
    bio: "",
    favoriteTeam: "",
    notificationPrefs: {
      matchReminders: true,
      playingXI: true,
      leaderboardUpdates: true,
      contestResults: true,
      announcements: true,
      pushEnabled: false,
    },
    stats: {
      matchesPlayed: 0,
      contestsJoined: 0,
      teamsCreated: 0,
      contestsWon: 0,
      totalFantasyPoints: 0,
    },
    createdAt: now,
    updatedAt: now,
  });

  await ensureVirtualWallet(newUserId);

  const settings = await getAppSettings();
  const welcomeCoins = Number(settings.welcomeBonusCoins ?? 0);
  const promoCoins = Number(settings.promotionalWelcomeCoins ?? 100);

  if (welcomeCoins > 0) {
    await creditVirtualCoins({
      userId: newUserId,
      amount: welcomeCoins,
      coinBucket: "depositBalance",
      type: "WELCOME_BONUS",
      description: "Welcome to Cricket Mania — Starter Balance",
      idempotencyKey: `welcome:${newUserId.toString()}`,
    });
  }

  if (promoCoins > 0) {
    await creditVirtualCoins({
      userId: newUserId,
      amount: promoCoins,
      coinBucket: "promotionalCoins",
      type: "WELCOME_BONUS",
      description: "Welcome Cash Bonus",
      idempotencyKey: `welcome_promo:${newUserId.toString()}`,
    });
  }

  // Handle referral code safely (prevent self-referral, duplicate reward, invalid codes)
  const cleanRef = String(referralCodeUsed || "").trim().toUpperCase();
  if (cleanRef && cleanRef !== myReferralCode) {
    const referrer = await db.collection(COLLECTIONS.USERS).findOne({
      referralCode: cleanRef,
      status: "ACTIVE",
    });

    if (referrer && referrer._id.toString() !== newUserId.toString()) {
      const existingRef = await db.collection(COLLECTIONS.REFERRALS).findOne({
        refereeId: newUserId,
      });

      if (!existingRef) {
        const refRewardReferrer = Number(settings.referralRewardReferrer ?? 150);
        const refRewardReferee = Number(settings.referralRewardReferee ?? 100);

        await db.collection(COLLECTIONS.USERS).updateOne(
          { _id: newUserId },
          { $set: { referredByUserId: referrer._id } }
        );

        await db.collection(COLLECTIONS.REFERRALS).insertOne({
          referrerId: referrer._id,
          referrerUsername: referrer.username,
          refereeId: newUserId,
          refereeUsername: userDoc.username,
          referralCode: cleanRef,
          referrerRewardCoins: refRewardReferrer,
          refereeRewardCoins: refRewardReferee,
          status: "REWARDED",
          createdAt: now,
        });

        await creditVirtualCoins({
          userId: referrer._id,
          amount: refRewardReferrer,
          coinBucket: "promotionalCoins",
          type: "REFERRAL_BONUS",
          description: `Referral reward for inviting @${userDoc.username}`,
          idempotencyKey: `ref_referrer:${referrer._id.toString()}:${newUserId.toString()}`,
          referenceType: "referral",
          referenceId: newUserId.toString(),
        });

        await creditVirtualCoins({
          userId: newUserId,
          amount: refRewardReferee,
          coinBucket: "promotionalCoins",
          type: "REFERRAL_BONUS",
          description: `Referral signup bonus via code ${cleanRef}`,
          idempotencyKey: `ref_referee:${newUserId.toString()}`,
          referenceType: "referral",
          referenceId: referrer._id.toString(),
        });

        await db.collection(COLLECTIONS.NOTIFICATIONS).insertOne({
          userId: referrer._id,
          category: "REWARD",
          title: "Referral Bonus Credited!",
          message: `@${userDoc.username} joined Cricket Mania with your code. You earned ₹${refRewardReferrer} Cash Bonus!`,
          link: "/referrals",
          isRead: false,
          createdAt: now,
        });
      }
    }
  }

  await db.collection(COLLECTIONS.NOTIFICATIONS).insertOne({
    userId: newUserId,
    category: "ANNOUNCEMENT",
    title: "Welcome to Cricket Mania!",
    message: `Your account is live with ₹${welcomeCoins + promoCoins} Welcome Cash Bonus. Build your first Fantasy XI and join a contest!`,
    link: "/home",
    isRead: false,
    createdAt: now,
  });

  return await db.collection(COLLECTIONS.USERS).findOne({ _id: newUserId });
}
