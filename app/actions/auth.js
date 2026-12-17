"use server";

import crypto from "crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb, toObjectId } from "@/lib/mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import {
  hashPassword,
  verifyPassword,
  setSessionCookie,
  clearSessionCookie,
  provisionNewUser,
  assertServerActionUser,
} from "@/lib/auth";
import { registerSchema, loginSchema, profileUpdateSchema } from "@/lib/validations/schemas";
import { checkRateLimit } from "@/lib/utils/rate-limit";
import { logAuditEvent } from "@/lib/utils/audit";
import { getAppSettings } from "@/lib/utils/helpers";

export async function registerAction(payload) {
  try {
    const settings = await getAppSettings();
    if (settings.allowNewRegistrations === false) {
      return { ok: false, error: "New registrations are temporarily paused by administrators." };
    }

    const parsed = registerSchema.safeParse(payload);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message || "Please check all registration fields.",
      };
    }

    const { email, password, displayName, username, mobile, referralCode } = parsed.data;
    const rl = checkRateLimit(`register:${email.toLowerCase()}`, 5, 10 * 60_000);
    if (!rl.allowed) {
      return {
        ok: false,
        error: `Too many registration attempts. Try again in ${rl.retryAfterSec}s.`,
      };
    }

    const passwordHash = await hashPassword(password);
    const user = await provisionNewUser({
      email,
      passwordHash,
      authProvider: "local",
      displayName,
      username,
      mobile,
      referralCodeUsed: referralCode,
    });

    await setSessionCookie(user);
    revalidatePath("/");
    revalidatePath("/home");
    return { ok: true, redirectTo: "/home" };
  } catch (err) {
    return { ok: false, error: err?.message || "Registration failed." };
  }
}

export async function loginAction(payload) {
  try {
    const parsed = loginSchema.safeParse(payload);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message || "Invalid email or password.",
      };
    }

    const email = parsed.data.email.toLowerCase();
    const rl = checkRateLimit(`login:${email}`, 8, 5 * 60_000);
    if (!rl.allowed) {
      return {
        ok: false,
        error: `Too many login attempts. Please wait ${rl.retryAfterSec} seconds.`,
      };
    }

    const db = await getDb();
    const user = await db.collection(COLLECTIONS.USERS).findOne({ email });
    if (!user || !user.passwordHash) {
      return { ok: false, error: "Invalid email or password." };
    }

    if (user.status === "SUSPENDED" || user.status === "BANNED") {
      return {
        ok: false,
        error: "Your account is currently suspended. Contact Cricket Mania support.",
      };
    }

    const valid = await verifyPassword(parsed.data.password, user.passwordHash);
    if (!valid) {
      return { ok: false, error: "Invalid email or password." };
    }

    await db.collection(COLLECTIONS.USERS).updateOne(
      { _id: user._id },
      { $set: { lastLoginAt: new Date(), updatedAt: new Date() } }
    );

    await setSessionCookie(user);
    revalidatePath("/");
    revalidatePath("/home");

    const isAdmin = user.role && user.role !== "USER";
    return {
      ok: true,
      role: user.role,
      redirectTo: payload?.next || (isAdmin ? "/admin" : "/home"),
    };
  } catch (err) {
    return { ok: false, error: err?.message || "Login failed." };
  }
}

export async function logoutAction() {
  await clearSessionCookie();
  revalidatePath("/");
  redirect("/login");
}

export async function requestPasswordResetAction({ email }) {
  try {
    const cleanEmail = String(email || "").trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      return { ok: false, error: "Please enter a valid email address." };
    }
    const rl = checkRateLimit(`reset:${cleanEmail}`, 4, 15 * 60_000);
    if (!rl.allowed) {
      return { ok: false, error: `Please wait ${rl.retryAfterSec}s before trying again.` };
    }

    const db = await getDb();
    const user = await db.collection(COLLECTIONS.USERS).findOne({ email: cleanEmail });
    if (!user) {
      // Do not leak account existence
      return {
        ok: true,
        message: "If an account exists for this email, reset instructions have been prepared.",
      };
    }

    const resetToken = crypto.randomBytes(16).toString("hex");
    const resetTokenExp = new Date(Date.now() + 30 * 60 * 1000);
    await db.collection(COLLECTIONS.USERS).updateOne(
      { _id: user._id },
      { $set: { resetToken, resetTokenExp, updatedAt: new Date() } }
    );

    return {
      ok: true,
      message:
        "Password reset token generated. When Firebase Auth is enabled, Firebase sends an automatic reset email; in local fallback mode, use the reset code below to complete your reset.",
      devResetToken: process.env.NODE_ENV !== "production" ? resetToken : undefined,
    };
  } catch (err) {
    return { ok: false, error: err?.message || "Unable to initiate password reset." };
  }
}

export async function completePasswordResetAction({ email, resetToken, newPassword }) {
  try {
    const cleanEmail = String(email || "").trim().toLowerCase();
    if (!newPassword || newPassword.length < 6) {
      return { ok: false, error: "New password must be at least 6 characters." };
    }
    const db = await getDb();
    const user = await db.collection(COLLECTIONS.USERS).findOne({
      email: cleanEmail,
      resetToken: String(resetToken || "").trim(),
      resetTokenExp: { $gt: new Date() },
    });
    if (!user) {
      return { ok: false, error: "Invalid or expired reset code." };
    }

    const passwordHash = await hashPassword(newPassword);
    await db.collection(COLLECTIONS.USERS).updateOne(
      { _id: user._id },
      {
        $set: {
          passwordHash,
          updatedAt: new Date(),
        },
        $inc: { sessionVersion: 1 },
        $unset: { resetToken: "", resetTokenExp: "" },
      }
    );

    return { ok: true, message: "Password updated successfully. You can now sign in." };
  } catch (err) {
    return { ok: false, error: err?.message || "Password reset failed." };
  }
}

export async function updateProfileAction(payload) {
  try {
    const user = await assertServerActionUser();
    const parsed = profileUpdateSchema.safeParse(payload);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message || "Invalid profile inputs." };
    }

    const db = await getDb();
    const uid = toObjectId(user._id);
    const cleanUsername = parsed.data.username.toLowerCase();

    if (cleanUsername !== user.username) {
      const clash = await db.collection(COLLECTIONS.USERS).findOne({
        username: cleanUsername,
        _id: { $ne: uid },
      });
      if (clash) {
        return { ok: false, error: "Username is already taken." };
      }
    }

    const now = new Date();
    await db.collection(COLLECTIONS.USERS).updateOne(
      { _id: uid },
      {
        $set: {
          displayName: parsed.data.displayName,
          username: cleanUsername,
          mobile: parsed.data.mobile || "",
          updatedAt: now,
        },
      }
    );

    await db.collection(COLLECTIONS.USER_PROFILES).updateOne(
      { userId: uid },
      {
        $set: {
          displayName: parsed.data.displayName,
          bio: parsed.data.bio || "",
          favoriteTeam: parsed.data.favoriteTeam || "",
          avatarColor: parsed.data.avatarColor || user.profile?.avatarColor || "#00B86B",
          updatedAt: now,
        },
      },
      { upsert: true }
    );

    revalidatePath("/profile");
    revalidatePath("/home");
    return { ok: true, message: "Profile saved successfully." };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to update profile." };
  }
}

export async function updateNotificationPrefsAction(prefs) {
  try {
    const user = await assertServerActionUser();
    const db = await getDb();
    const uid = toObjectId(user._id);
    await db.collection(COLLECTIONS.USER_PROFILES).updateOne(
      { userId: uid },
      {
        $set: {
          notificationPrefs: {
            matchReminders: Boolean(prefs.matchReminders),
            playingXI: Boolean(prefs.playingXI),
            leaderboardUpdates: Boolean(prefs.leaderboardUpdates),
            contestResults: Boolean(prefs.contestResults),
            announcements: Boolean(prefs.announcements),
            pushEnabled: Boolean(prefs.pushEnabled),
          },
          updatedAt: new Date(),
        },
      },
      { upsert: true }
    );
    revalidatePath("/settings");
    return { ok: true, message: "Preferences updated." };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to update preferences." };
  }
}

export async function changePasswordAction({ currentPassword, newPassword }) {
  try {
    const user = await assertServerActionUser();
    if (!newPassword || newPassword.length < 6) {
      return { ok: false, error: "New password must be at least 6 characters." };
    }
    const db = await getDb();
    const uid = toObjectId(user._id);
    const fullUser = await db.collection(COLLECTIONS.USERS).findOne({ _id: uid });
    if (fullUser?.passwordHash) {
      const ok = await verifyPassword(currentPassword || "", fullUser.passwordHash);
      if (!ok) return { ok: false, error: "Current password is incorrect." };
    }

    const passwordHash = await hashPassword(newPassword);
    await db.collection(COLLECTIONS.USERS).updateOne(
      { _id: uid },
      { $set: { passwordHash, updatedAt: new Date() } }
    );
    await logAuditEvent({
      actorId: user._id,
      actorUsername: user.username,
      actorRole: user.role,
      action: "USER_PASSWORD_CHANGED",
      entityType: "user",
      entityId: user._id,
    });
    return { ok: true, message: "Password updated successfully." };
  } catch (err) {
    return { ok: false, error: err?.message || "Unable to change password." };
  }
}
