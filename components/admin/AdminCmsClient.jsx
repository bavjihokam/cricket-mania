"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { adminSaveCmsAndFlagsAction } from "@/app/actions/admin-deep";
import { useUIStore } from "@/stores/useUIStore";
import { Wrench, Megaphone, Sliders, Sparkles, Plus, Trash2, Loader2, Save } from "lucide-react";

const DEFAULT_BANNERS = [
  {
    badge: "DEPOSIT OFFER • CODE: WELCOME50",
    badgeHi: "डिपॉज़िट ऑफ़र • कोड: WELCOME50",
    title: "Add ₹100+ via UPI & Get ₹50 Extra Cash Bonus!",
    titleHi: "UPI से ₹100+ जोड़ें और ₹50 एक्स्ट्रा कैश बोनस पाएं!",
    subtitle: "Scan instant UPI QR, submit UTR, and unlock bonus cash for Mega Contests.",
    subtitleHi: "तुरंत UPI QR स्कैन करें, UTR सबमिट करें और मेगा कॉन्टेस्ट के लिए बोनस कैश अनलॉक करें।",
    cta: "Add Cash Now",
    ctaHi: "अभी पैसे जोड़ें",
    href: "/deposit",
    grad: "from-[#071B2D] via-[#0B3542] to-[#007B4B]",
  },
];

const GRADIENT_OPTIONS = [
  { label: "Emerald Stadium", val: "from-[#071B2D] via-[#0B3542] to-[#007B4B]" },
  { label: "Royal Gold", val: "from-[#1A1334] via-[#071B2D] to-[#7A4B00]" },
  { label: "Champions Navy", val: "from-[#071B2D] via-[#1B2B4B] to-[#0E4A36]" },
  { label: "Ocean Club", val: "from-[#0B2239] via-[#071B2D] to-[#0B4D6C]" },
  { label: "Dream11 Crimson", val: "from-[#4A0404] via-[#7A0A0A] to-[#C61017]" },
];

export default function AdminCmsClient({ settings }) {
  const router = useRouter();
  const addToast = useUIStore((s) => s.addToast);
  const [busy, setBusy] = useState(false);

  const [maintenanceMode, setMaintenanceMode] = useState(Boolean(settings.maintenanceMode));
  const [maintenanceMessage, setMaintenanceMessage] = useState(
    settings.maintenanceMessage || "Cricket Mania is undergoing scheduled maintenance. Please check back shortly."
  );
  const [announcementBar, setAnnouncementBar] = useState(settings.announcementBar || "");
  const [flags, setFlags] = useState({
    enableMultiSport: settings.featureFlags?.enableMultiSport !== false,
    enable2ndInnings: settings.featureFlags?.enable2ndInnings !== false,
    enableGuruTeams: settings.featureFlags?.enableGuruTeams !== false,
    enableSocialFeed: settings.featureFlags?.enableSocialFeed !== false,
    enableGroups: settings.featureFlags?.enableGroups !== false,
    enableRewardsShop: settings.featureFlags?.enableRewardsShop !== false,
    enableDailyQuests: settings.featureFlags?.enableDailyQuests !== false,
    enablePrivateContests: settings.featureFlags?.enablePrivateContests !== false,
  });
  const [banners, setBanners] = useState(
    Array.isArray(settings.promoBanners) && settings.promoBanners.length > 0
      ? settings.promoBanners
      : DEFAULT_BANNERS
  );
  const [reason, setReason] = useState("");

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await adminSaveCmsAndFlagsAction({
        maintenanceMode,
        maintenanceMessage,
        announcementBar,
        featureFlags: flags,
        promoBanners: banners,
        reason: reason || "Updated live CMS & feature flags",
      });
      addToast(res.ok ? res.message : res.error, res.ok ? "success" : "error");
      if (res.ok) {
        setReason("");
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="space-y-6 max-w-5xl">
      <div>
        <h1 className="text-2xl font-black text-[#071B2D]">Live CMS, Promo Banners &amp; Feature Flags</h1>
        <p className="text-xs text-slate-500">
          Control Maintenance Mode, live global announcement bar, feature modules, and Home Promo Banner slider in real time without redeploying!
        </p>
      </div>

      {/* Maintenance Kill Switch & Global Announcement */}
      <div className="grid md:grid-cols-2 gap-4">
        <div className={`cm-card p-5 space-y-3 ${maintenanceMode ? "border-amber-400 bg-amber-50/40" : ""}`}>
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-[#071B2D] flex items-center gap-2">
              <Wrench className="h-4 w-4 text-amber-600" /> Maintenance Mode Kill Switch
            </h2>
            <label className="inline-flex items-center gap-2 text-xs font-black cursor-pointer">
              <input
                type="checkbox"
                checked={maintenanceMode}
                onChange={(e) => setMaintenanceMode(e.target.checked)}
                className="accent-rose-600 h-4 w-4"
              />
              {maintenanceMode ? "ACTIVE" : "OFF"}
            </label>
          </div>
          <p className="text-[11px] text-slate-500">
            When active, regular players see the Maintenance Screen while Admins keep full access.
          </p>
          <textarea
            rows={2}
            value={maintenanceMessage}
            onChange={(e) => setMaintenanceMessage(e.target.value)}
            className="cm-input text-xs"
            placeholder="Custom maintenance message..."
          />
        </div>

        <div className="cm-card p-5 space-y-3">
          <h2 className="text-sm font-black text-[#071B2D] flex items-center gap-2">
            <Megaphone className="h-4 w-4 text-[#00B86B]" /> Global Top Announcement Bar
          </h2>
          <p className="text-[11px] text-slate-500">
            Shown at the top of the player app across all pages. Leave blank to hide.
          </p>
          <textarea
            rows={2}
            value={announcementBar}
            onChange={(e) => setAnnouncementBar(e.target.value)}
            className="cm-input text-xs"
            placeholder="e.g., IPL Mega Contest is LIVE! Use code MEGA25 for ₹25 OFF!"
          />
        </div>
      </div>

      {/* Live Feature Flags */}
      <div className="cm-card p-5 space-y-3">
        <h2 className="text-sm font-black text-[#071B2D] flex items-center gap-2">
          <Sliders className="h-4 w-4 text-indigo-600" /> Live Platform Feature Flags
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-bold">
          {[
            ["enableMultiSport", "Multi-Sport Tabs"],
            ["enable2ndInnings", "2nd Innings Fantasy"],
            ["enableGuruTeams", "Guru Expert Teams"],
            ["enableSocialFeed", "Social Feed & Polls"],
            ["enableGroups", "Private Groups & Chat"],
            ["enableRewardsShop", "Rewards Store"],
            ["enableDailyQuests", "Daily Bonus Quests"],
            ["enablePrivateContests", "Private Contests"],
          ].map(([k, lbl]) => (
            <label key={k} className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={flags[k]}
                onChange={(e) => setFlags({ ...flags, [k]: e.target.checked })}
                className="accent-[#00B86B]"
              />
              <span>{lbl}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Dynamic Home Promo Banner Slider Editor */}
      <div className="cm-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-black text-[#071B2D] flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#FFB020]" /> Dynamic Home Promo Banners ({banners.length})
          </h2>
          <button
            type="button"
            onClick={() =>
              setBanners([
                ...banners,
                {
                  badge: "NEW OFFER",
                  badgeHi: "नया ऑफ़र",
                  title: "Enter Today's Mega Contest!",
                  titleHi: "आज के मेगा कॉन्टेस्ट में जुड़ें!",
                  subtitle: "Pick your XI & climb to Rank #1.",
                  subtitleHi: "अपनी XI चुनें और रैंक #1 पर पहुंचें।",
                  cta: "Play Now",
                  ctaHi: "अभी खेलें",
                  href: "/matches",
                  grad: GRADIENT_OPTIONS[0].val,
                },
              ])
            }
            className="cm-btn-outline py-1.5 px-3 text-xs"
          >
            <Plus className="h-3.5 w-3.5" /> Add Banner Slide
          </button>
        </div>

        <div className="space-y-4">
          {banners.map((b, idx) => (
            <div key={idx} className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-[#071B2D]">Slide #{idx + 1}</span>
                <button
                  type="button"
                  onClick={() => setBanners(banners.filter((_, i) => i !== idx))}
                  className="text-xs font-bold text-rose-600 inline-flex items-center gap-1 hover:underline"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Remove
                </button>
              </div>
              <div className="grid sm:grid-cols-2 gap-2.5">
                <input
                  value={b.badge}
                  onChange={(e) => {
                    const next = [...banners];
                    next[idx] = { ...next[idx], badge: e.target.value };
                    setBanners(next);
                  }}
                  placeholder="Badge (EN)"
                  className="cm-input text-xs"
                />
                <input
                  value={b.badgeHi || ""}
                  onChange={(e) => {
                    const next = [...banners];
                    next[idx] = { ...next[idx], badgeHi: e.target.value };
                    setBanners(next);
                  }}
                  placeholder="Badge (Hindi)"
                  className="cm-input text-xs"
                />
                <input
                  required
                  value={b.title}
                  onChange={(e) => {
                    const next = [...banners];
                    next[idx] = { ...next[idx], title: e.target.value };
                    setBanners(next);
                  }}
                  placeholder="Headline (EN)"
                  className="cm-input text-xs"
                />
                <input
                  value={b.titleHi || ""}
                  onChange={(e) => {
                    const next = [...banners];
                    next[idx] = { ...next[idx], titleHi: e.target.value };
                    setBanners(next);
                  }}
                  placeholder="Headline (Hindi)"
                  className="cm-input text-xs"
                />
                <input
                  value={b.subtitle || ""}
                  onChange={(e) => {
                    const next = [...banners];
                    next[idx] = { ...next[idx], subtitle: e.target.value };
                    setBanners(next);
                  }}
                  placeholder="Subtitle (EN)"
                  className="cm-input text-xs"
                />
                <input
                  value={b.subtitleHi || ""}
                  onChange={(e) => {
                    const next = [...banners];
                    next[idx] = { ...next[idx], subtitleHi: e.target.value };
                    setBanners(next);
                  }}
                  placeholder="Subtitle (Hindi)"
                  className="cm-input text-xs"
                />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <input
                  value={b.cta || ""}
                  onChange={(e) => {
                    const next = [...banners];
                    next[idx] = { ...next[idx], cta: e.target.value };
                    setBanners(next);
                  }}
                  placeholder="Button (EN)"
                  className="cm-input text-xs"
                />
                <input
                  value={b.ctaHi || ""}
                  onChange={(e) => {
                    const next = [...banners];
                    next[idx] = { ...next[idx], ctaHi: e.target.value };
                    setBanners(next);
                  }}
                  placeholder="Button (Hindi)"
                  className="cm-input text-xs"
                />
                <input
                  value={b.href || "/home"}
                  onChange={(e) => {
                    const next = [...banners];
                    next[idx] = { ...next[idx], href: e.target.value };
                    setBanners(next);
                  }}
                  placeholder="Link (/deposit)"
                  className="cm-input text-xs font-mono"
                />
                <select
                  value={b.grad || GRADIENT_OPTIONS[0].val}
                  onChange={(e) => {
                    const next = [...banners];
                    next[idx] = { ...next[idx], grad: e.target.value };
                    setBanners(next);
                  }}
                  className="cm-input text-xs"
                >
                  {GRADIENT_OPTIONS.map((g) => (
                    <option key={g.val} value={g.val}>{g.label}</option>
                  ))}
                </select>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="cm-card p-4 flex flex-wrap items-end gap-3">
        <div className="flex-1 min-w-[240px]">
          <label className="cm-label">Mandatory Audit Reason</label>
          <input
            required
            minLength={4}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g., Published new tournament promo banner"
            className="cm-input text-xs"
          />
        </div>
        <button type="submit" disabled={busy} className="cm-btn-primary text-xs h-10 px-6">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Publish Live CMS Changes
        </button>
      </div>
    </form>
  );
}
