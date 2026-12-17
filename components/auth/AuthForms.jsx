"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  sendPasswordResetEmail,
  RecaptchaVerifier,
  signInWithPhoneNumber,
} from "firebase/auth";
import {
  getFirebaseAuth,
  getGoogleAuthProvider,
  isFirebaseClientConfigured,
} from "@/lib/firebase";
import {
  loginAction,
  registerAction,
  requestPasswordResetAction,
  completePasswordResetAction,
} from "@/app/actions/auth";
import { Loader2, Mail, Lock, User, Phone, Gift, Chrome, ShieldCheck, AlertCircle } from "lucide-react";
import { useLang } from "@/components/common/LangProvider";

async function exchangeFirebaseToken(firebaseUser, extra = {}) {
  const idToken = await firebaseUser.getIdToken();
  const res = await fetch("/api/auth/firebase-session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ idToken, ...extra }),
  });
  const data = await res.json();
  if (!res.ok || !data.ok) {
    throw new Error(data.error || "Unable to verify Firebase session on server.");
  }
  return data;
}

export function LoginForm() {
  const { tx } = useLang();
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "";

  const [loginMode, setLoginMode] = useState("email"); // "email" | "otp"
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("+91");
  const [otpCode, setOtpCode] = useState("");
  const [otpConfirmation, setOtpConfirmation] = useState(null);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSendOtp(e) {
    e.preventDefault();
    setError("");
    if (!isFirebaseClientConfigured) {
      setError(
        "Mobile OTP requires Firebase Auth keys in .env.local (enable Phone sign-in in Firebase Console). Use Email/Password login in local mode."
      );
      return;
    }
    setLoading(true);
    try {
      const auth = getFirebaseAuth();
      if (!window.__cmRecaptcha) {
        window.__cmRecaptcha = new RecaptchaVerifier(auth, "cm-recaptcha-box", {
          size: "normal",
        });
      }
      const confirmation = await signInWithPhoneNumber(auth, phone.trim(), window.__cmRecaptcha);
      setOtpConfirmation(confirmation);
    } catch (err) {
      setError(err?.message || "Failed to send OTP. Ensure phone number uses +91 format.");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e) {
    e.preventDefault();
    if (!otpConfirmation) return;
    setError("");
    setLoading(true);
    try {
      const cred = await otpConfirmation.confirm(otpCode.trim());
      const data = await exchangeFirebaseToken(cred.user);
      router.push(nextPath || data.redirectTo || "/home");
      router.refresh();
    } catch (err) {
      setError(err?.message || "Invalid OTP code.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (isFirebaseClientConfigured) {
        const auth = getFirebaseAuth();
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        const data = await exchangeFirebaseToken(cred.user);
        router.push(nextPath || data.redirectTo || "/home");
        router.refresh();
        return;
      }

      const res = await loginAction({ email, password, next: nextPath });
      if (!res.ok) {
        setError(res.error || "Invalid credentials.");
        return;
      }
      router.push(res.redirectTo || "/home");
      router.refresh();
    } catch (err) {
      setError(err?.message || "Unable to sign in.");
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleLogin() {
    setError("");
    if (!isFirebaseClientConfigured) {
      setError(
        "Google Sign-In requires Firebase Client & Admin credentials in .env.local. Use Email/Password login in local fallback mode."
      );
      return;
    }
    setGoogleLoading(true);
    try {
      const auth = getFirebaseAuth();
      const cred = await signInWithPopup(auth, getGoogleAuthProvider());
      const data = await exchangeFirebaseToken(cred.user);
      router.push(nextPath || data.redirectTo || "/home");
      router.refresh();
    } catch (err) {
      setError(err?.message || "Google login cancelled or failed.");
    } finally {
      setGoogleLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-black text-[#071B2D]">{tx("Welcome Back", "वापसी पर स्वागत है")}</h1>
        <p className="text-xs text-slate-500 mt-1">
          {tx(
            "Sign in to manage your Fantasy XI, contests, and wallet.",
            "अपनी फ़ैंटेसी XI, कॉन्टेस्ट और वॉलेट मैनेज करने के लिए लॉग इन करें।"
          )}
        </p>
      </div>

      <div className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-[11px] text-slate-600 flex items-center gap-2">
        <ShieldCheck className="h-4 w-4 text-[#00B86B] shrink-0" />
        <span>
          {isFirebaseClientConfigured
            ? tx("Firebase Authentication active (server-verified tokens).", "फ़ायरबेस ऑथेंटिकेशन सक्रिय है।")
            : tx("Secure Session Authentication active.", "सुरक्षित सेशन लॉगिन सक्रिय है।")}
        </span>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700 flex items-start gap-2">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Login Mode Toggle: Email vs Mobile OTP */}
      <div className="grid grid-cols-2 rounded-xl bg-slate-100 p-1 text-xs font-bold">
        <button
          type="button"
          onClick={() => {
            setLoginMode("email");
            setError("");
          }}
          className={`py-2 rounded-lg transition ${
            loginMode === "email" ? "bg-[#071B2D] text-white shadow-sm" : "text-slate-600"
          }`}
        >
          {tx("Email & Password", "ईमेल और पासवर्ड")}
        </button>
        <button
          type="button"
          onClick={() => {
            setLoginMode("otp");
            setError("");
          }}
          className={`py-2 rounded-lg transition ${
            loginMode === "otp" ? "bg-[#071B2D] text-white shadow-sm" : "text-slate-600"
          }`}
        >
          {tx("Mobile OTP", "मोबाइल OTP")}
        </button>
      </div>

      {loginMode === "email" ? (
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="cm-label">{tx("Email Address", "ईमेल पता")}</label>
          <div className="relative">
            <Mail className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="cm-input pl-10"
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="cm-label mb-0">{tx("Password", "पासवर्ड")}</label>
            <Link href="/forgot-password" className="text-xs font-bold text-[#00B86B] hover:underline">
              {tx("Forgot Password?", "पासवर्ड भूल गए?")}
            </Link>
          </div>
          <div className="relative">
            <Lock className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={tx("Enter password", "पासवर्ड दर्ज करें")}
              className="cm-input pl-10"
            />
          </div>
        </div>

        <button type="submit" disabled={loading} className="cm-btn-primary w-full py-3">
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          {tx("Sign In to Cricket Mania", "क्रिकेट मेनिया में लॉग इन करें")}
        </button>
      </form>
      ) : (
      <form onSubmit={otpConfirmation ? handleVerifyOtp : handleSendOtp} className="space-y-4">
        <div>
          <label className="cm-label">{tx("Mobile Number (with +91)", "मोबाइल नंबर (+91 के साथ)")}</label>
          <div className="relative">
            <Phone className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="tel"
              required
              disabled={Boolean(otpConfirmation)}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+919876543210"
              className="cm-input pl-10 font-mono"
            />
          </div>
        </div>

        <div id="cm-recaptcha-box" />

        {otpConfirmation && (
          <div>
            <label className="cm-label">{tx("Enter 6-Digit SMS OTP", "6-अंकों का SMS OTP डालें")}</label>
            <input
              type="text"
              required
              maxLength={6}
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value)}
              placeholder="123456"
              className="cm-input font-mono text-center tracking-widest text-base"
            />
          </div>
        )}

        <button type="submit" disabled={loading} className="cm-btn-primary w-full py-3">
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          {otpConfirmation
            ? tx("Verify OTP & Sign In", "OTP सत्यापित करें और लॉग इन करें")
            : tx("Send Verification OTP", "वेरिफिकेशन OTP भेजें")}
        </button>
      </form>
      )}

      <div className="relative flex items-center py-1">
        <div className="flex-grow border-t border-slate-200" />
        <span className="px-3 text-[11px] font-bold uppercase text-slate-400">{tx("OR", "या")}</span>
        <div className="flex-grow border-t border-slate-200" />
      </div>

      <button
        type="button"
        onClick={handleGoogleLogin}
        disabled={googleLoading}
        className="cm-btn-outline w-full py-2.5"
      >
        {googleLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Chrome className="h-4 w-4 text-[#071B2D]" />}
        {tx("Continue with Google", "Google से जारी रखें")}
      </button>

      <p className="text-center text-xs text-slate-600">
        {tx("New to Cricket Mania?", "क्रिकेट मेनिया पर नए हैं?")}{" "}
        <Link href="/register" className="font-bold text-[#00B86B] hover:underline">
          {tx("Create Free Account", "फ़्री अकाउंट बनाएं")}
        </Link>
      </p>
    </div>
  );
}

export function RegisterForm() {
  const { tx } = useLang();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [form, setForm] = useState({
    displayName: "",
    username: "",
    email: "",
    mobile: "",
    password: "",
    referralCode: searchParams.get("ref") || "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (isFirebaseClientConfigured) {
        const auth = getFirebaseAuth();
        const cred = await createUserWithEmailAndPassword(auth, form.email.trim(), form.password);
        const data = await exchangeFirebaseToken(cred.user, {
          username: form.username,
          displayName: form.displayName,
          mobile: form.mobile,
          referralCode: form.referralCode,
        });
        router.push(data.redirectTo || "/home");
        router.refresh();
        return;
      }

      const res = await registerAction(form);
      if (!res.ok) {
        setError(res.error || "Registration failed.");
        return;
      }
      router.push(res.redirectTo || "/home");
      router.refresh();
    } catch (err) {
      setError(err?.message || "Registration failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-black text-[#071B2D]">{tx("Create Account", "नया अकाउंट बनाएं")}</h1>
        <p className="text-xs text-slate-500 mt-1">
          {tx(
            "Join Cricket Mania and get instant welcome bonus to play Fantasy Cricket.",
            "क्रिकेट मेनिया से जुड़ें और तुरंत वेलकम बोनस के साथ फ़ैंटेसी क्रिकेट खेलें।"
          )}
        </p>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700 flex items-start gap-2">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="cm-label">{tx("Full Name", "पूरा नाम")}</label>
            <div className="relative">
              <User className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                required
                value={form.displayName}
                onChange={(e) => setForm({ ...form, displayName: e.target.value })}
                placeholder="Aarav Sharma"
                className="cm-input pl-9"
              />
            </div>
          </div>
          <div>
            <label className="cm-label">{tx("Unique Username", "यूनिक यूज़रनेम")}</label>
            <input
              type="text"
              required
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              placeholder="cricket_star"
              className="cm-input"
            />
          </div>
        </div>

        <div>
          <label className="cm-label">{tx("Email Address", "ईमेल पता")}</label>
          <div className="relative">
            <Mail className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="you@example.com"
              className="cm-input pl-9"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="cm-label">{tx("Mobile Number", "मोबाइल नंबर")}</label>
            <div className="relative">
              <Phone className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="tel"
                value={form.mobile}
                onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                placeholder="+91 9876543210"
                className="cm-input pl-9"
              />
            </div>
          </div>
          <div>
            <label className="cm-label">{tx("Referral Code (Optional)", "रेफ़रल कोड (वैकल्पिक)")}</label>
            <div className="relative">
              <Gift className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                value={form.referralCode}
                onChange={(e) => setForm({ ...form, referralCode: e.target.value.toUpperCase() })}
                placeholder="CMPRO777"
                className="cm-input pl-9 uppercase"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="cm-label">{tx("Password (min 6 chars)", "पासवर्ड (कम से कम 6 अक्षर)")}</label>
          <div className="relative">
            <Lock className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="password"
              required
              minLength={6}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder={tx("Create a strong password", "मज़बूत पासवर्ड बनाएं")}
              className="cm-input pl-9"
            />
          </div>
        </div>

        <button type="submit" disabled={loading} className="cm-btn-primary w-full py-3 mt-1">
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          {tx("Create Free Account", "फ़्री अकाउंट बनाएं")}
        </button>
      </form>

      <p className="text-center text-xs text-slate-600">
        {tx("Already have an account?", "पहले से अकाउंट है?")}{" "}
        <Link href="/login" className="font-bold text-[#00B86B] hover:underline">
          {tx("Sign In", "लॉग इन करें")}
        </Link>
      </p>
    </div>
  );
}

export function ForgotPasswordForm() {
  const { tx } = useLang();
  const [email, setEmail] = useState("");
  const [step, setStep] = useState("REQUEST");
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleRequest(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);
    try {
      if (isFirebaseClientConfigured) {
        const auth = getFirebaseAuth();
        await sendPasswordResetEmail(auth, email.trim());
        setMessage("Password reset link sent via Firebase Auth. Check your inbox.");
        return;
      }
      const res = await requestPasswordResetAction({ email });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setMessage(res.message);
      if (res.devResetToken) {
        setResetToken(res.devResetToken);
        setStep("COMPLETE");
      } else {
        setStep("COMPLETE");
      }
    } catch (err) {
      setError(err?.message || "Failed to initiate reset.");
    } finally {
      setLoading(false);
    }
  }

  async function handleComplete(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await completePasswordResetAction({ email, resetToken, newPassword });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setMessage(res.message);
      setStep("DONE");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-black text-[#071B2D]">{tx("Reset Password", "पासवर्ड रीसेट करें")}</h1>
        <p className="text-xs text-slate-500 mt-1">
          {tx("Recover access to your Cricket Mania account securely.", "अपने क्रिकेट मेनिया अकाउंट का पासवर्ड सुरक्षित रूप से रीसेट करें।")}
        </p>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700">
          {error}
        </div>
      )}
      {message && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-800">
          {message}
        </div>
      )}

      {step === "REQUEST" && (
        <form onSubmit={handleRequest} className="space-y-4">
          <div>
            <label className="cm-label">{tx("Registered Email", "पंजीकृत ईमेल")}</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="cm-input"
            />
          </div>
          <button type="submit" disabled={loading} className="cm-btn-primary w-full py-3">
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {tx("Send Reset Instructions", "रीसेट निर्देश भेजें")}
          </button>
        </form>
      )}

      {step === "COMPLETE" && (
        <form onSubmit={handleComplete} className="space-y-4">
          <div>
            <label className="cm-label">{tx("Reset Code", "रीसेट कोड")}</label>
            <input
              type="text"
              required
              value={resetToken}
              onChange={(e) => setResetToken(e.target.value)}
              className="cm-input font-mono text-xs"
            />
          </div>
          <div>
            <label className="cm-label">{tx("New Password", "नया पासवर्ड")}</label>
            <input
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder={tx("Minimum 6 characters", "कम से कम 6 अक्षर")}
              className="cm-input"
            />
          </div>
          <button type="submit" disabled={loading} className="cm-btn-primary w-full py-3">
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {tx("Update Password", "पासवर्ड अपडेट करें")}
          </button>
        </form>
      )}

      <p className="text-center text-xs text-slate-600 pt-2">
        <Link href="/login" className="font-bold text-[#00B86B] hover:underline">
          {tx("Back to Sign In", "लॉग इन पर वापस जाएं")}
        </Link>
      </p>
    </div>
  );
}
