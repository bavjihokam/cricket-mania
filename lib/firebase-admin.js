import admin from "firebase-admin";

export function isFirebaseAdminConfigured() {
  return Boolean(
    process.env.FIREBASE_PROJECT_ID &&
      process.env.FIREBASE_CLIENT_EMAIL &&
      process.env.FIREBASE_PRIVATE_KEY
  );
}

export function getFirebaseAdminApp() {
  if (!isFirebaseAdminConfigured()) {
    return null;
  }

  if (admin.apps.length > 0) {
    return admin.apps[0];
  }

  const privateKey = process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, "\n");

  return admin.initializeApp({
    credential: admin.credential.cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey,
    }),
  });
}

/**
 * Verifies a Firebase ID token strictly on the server using Firebase Admin SDK.
 * Never trusts client-provided UID or role claims without server signature verification.
 */
export async function verifyFirebaseIdToken(idToken) {
  if (!idToken || typeof idToken !== "string") {
    throw new Error("Missing Firebase ID token");
  }
  const app = getFirebaseAdminApp();
  if (!app) {
    throw new Error(
      "Firebase Admin SDK is not configured on the server (set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY)"
    );
  }
  const decoded = await admin.auth(app).verifyIdToken(idToken, true);
  return {
    uid: decoded.uid,
    email: decoded.email || "",
    emailVerified: Boolean(decoded.email_verified),
    name: decoded.name || "",
    picture: decoded.picture || "",
    provider: decoded.firebase?.sign_in_provider || "password",
  };
}
