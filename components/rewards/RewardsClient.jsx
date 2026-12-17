"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { redeemRewardPassAction } from "@/app/actions/dream11";
import { useUIStore } from "@/stores/useUIStore";
import { useLang } from "@/components/common/LangProvider";
import {
  Sparkles,
  Ticket,
  Gift,
  Copy,
  CheckCircle2,
  Loader2,
  ArrowRight,
  Tag,
} from "lucide-react";

const CATALOG_HI = {
  PASS_25_OFF: {
    title: "₹25 छूट कॉन्टेस्ट पास",
    subtitle: "₹49 या अधिक की किसी भी कॉन्टेस्ट एंट्री पर सीधी ₹25 छूट",
  },
  PASS_50_PCT: {
    title: "50% छूट मेगा पास",
    subtitle: "किसी भी पेड कॉन्टेस्ट पर 50% छूट (अधिकतम ₹75)",
  },
  CASH_BONUS_50: {
    title: "₹50 इंस्टेंट कैश बोनस",
    subtitle: "सीधे आपके कैश बोनस वॉलेट में जमा होगा",
  },
  PASS_100_MEGA: {
    title: "₹100 ग्रैंड लीग पास",
    subtitle: "₹150 या अधिक के हाई-स्टेक्स कॉन्टेस्ट पर सीधी ₹100 छूट",
  },
};

const COUPON_STATUS_HI = {
  ACTIVE: "सक्रिय",
  USED: "उपयोग हो चुका",
  EXPIRED: "समाप्त",
  CANCELLED: "रद्द",
};

const SCOPE_HI = {
  CONTEST: "कॉन्टेस्ट",
  DEPOSIT: "डिपॉज़िट",
  ALL: "सभी",
};

export default function RewardsClient({
  dreamCoins = 0,
  catalog = [],
  myCoupons = [],
  activePromos = [],
}) {
  const router = useRouter();
  const addToast = useUIStore((s) => s.addToast);
  const { tx, isHi, translateStatus } = useLang();
  const [redeemingKey, setRedeemingKey] = useState(null);

  async function handleRedeem(item) {
    setRedeemingKey(item.key);
    try {
      const res = await redeemRewardPassAction({ rewardKey: item.key });
      addToast(
        res.ok
          ? res.message || tx("Reward redeemed!", "रिवॉर्ड रिडीम हो गया!")
          : res.error || tx("Could not redeem reward", "रिवॉर्ड रिडीम नहीं हो सका"),
        res.ok ? "success" : "error"
      );
      if (res.ok) router.refresh();
    } finally {
      setRedeemingKey(null);
    }
  }

  function copyCode(code) {
    navigator.clipboard?.writeText(code);
    addToast(
      tx(`Copied promo code ${code}!`, `प्रोमो कोड ${code} कॉपी हो गया!`),
      "success"
    );
  }

  function formatCouponStatus(status) {
    if (!status) return "";
    const key = String(status).toUpperCase();
    return isHi ? COUPON_STATUS_HI[key] || translateStatus(status) : status;
  }

  function formatScope(scope) {
    if (!scope) return "";
    const key = String(scope).toUpperCase();
    return isHi ? SCOPE_HI[key] || scope : scope;
  }

  return (
    <div className="space-y-6">
      {/* DreamCoins Balance Header */}
      <div className="rounded-3xl bg-gradient-to-br from-[#071321] via-[#071B2D] to-[#183856] text-white p-6 shadow-xl flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1.5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 border border-amber-400/40 px-3 py-1 text-[11px] font-black text-[#FFB020]">
            <Sparkles className="h-3.5 w-3.5" /> {tx("DREAMCOINS REWARDS SHOP", "ड्रीमकॉइन्स रिवॉर्ड्स शॉप")}
          </span>
          <div className="flex items-baseline gap-2">
            <span className="text-4xl font-black tabular-nums text-[#FFB020]">
              {dreamCoins.toLocaleString("en-IN")}
            </span>
            <span className="text-sm font-bold text-slate-300">
              {tx("DreamCoins Balance", "ड्रीमकॉइन्स बैलेंस")}
            </span>
          </div>
          <p className="text-xs text-slate-300">
            {tx(
              "Earn DreamCoins automatically every time you join a contest. Redeem them for instant Discount Passes & Cash Bonus!",
              "हर कॉन्टेस्ट में जुड़ने पर अपने आप ड्रीमकॉइन्स कमाएं। इन्हें तुरंत डिस्काउंट पास और कैश बोनस के लिए रिडीम करें!"
            )}
          </p>
        </div>
        <Link href="/home" className="cm-btn-primary text-xs">
          {tx("Join Contests to Earn More", "और कमाने के लिए कॉन्टेस्ट खेलें")} <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {/* Rewards Store Catalog */}
      <section className="space-y-3">
        <h2 className="text-base font-black text-[#071B2D] flex items-center gap-2">
          <Gift className="h-4 w-4 text-[#00B86B]" /> {tx("Redeem Discount Passes & Cash Bonus", "डिस्काउंट पास और कैश बोनस रिडीम करें")}
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {catalog.map((item) => {
            const canAfford = dreamCoins >= item.costDreamCoins;
            const hiItem = CATALOG_HI[item.key];
            const title = isHi && hiItem ? hiItem.title : item.title;
            const subtitle = isHi && hiItem ? hiItem.subtitle : item.subtitle;
            return (
              <div key={item.key} className="cm-card p-5 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[10px] font-black text-amber-800">
                    <Sparkles className="h-3 w-3 text-[#FFB020]" /> {item.costDreamCoins} {tx("DreamCoins", "ड्रीमकॉइन्स")}
                  </span>
                  <h3 className="text-sm font-black text-[#071B2D]">{title}</h3>
                  <p className="text-xs text-slate-500">{subtitle}</p>
                </div>

                <button
                  type="button"
                  disabled={!canAfford || redeemingKey === item.key}
                  onClick={() => handleRedeem(item)}
                  className="cm-btn-primary w-full py-2.5 text-xs disabled:opacity-50"
                >
                  {redeemingKey === item.key ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : canAfford ? (
                    tx(`Redeem (${item.costDreamCoins} DC)`, `रिडीम करें (${item.costDreamCoins} DC)`)
                  ) : (
                    tx(`Need ${item.costDreamCoins - dreamCoins} more DC`, `${item.costDreamCoins - dreamCoins} DC और चाहिए`)
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* My Redeemed Passes */}
      <section className="cm-card overflow-hidden">
        <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-sm font-black text-[#071B2D] flex items-center gap-2">
            <Ticket className="h-4 w-4 text-[#00B86B]" /> {tx("My Redeemed Passes", "मेरे रिडीम किए गए पास")} ({myCoupons.length})
          </h2>
          <span className="text-[11px] font-semibold text-slate-500">
            {tx("Apply inside Join Contest modal", "कॉन्टेस्ट जॉइन करते समय लागू करें")}
          </span>
        </div>
        <div className="divide-y divide-slate-100">
          {myCoupons.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              {tx(
                "No redeemed passes yet. Redeem a pass above using your DreamCoins!",
                "अभी तक कोई पास रिडीम नहीं किया गया है। ऊपर अपने ड्रीमकॉइन्स से पास रिडीम करें!"
              )}
            </div>
          ) : (
            myCoupons.map((c) => (
              <div key={c._id} className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-black text-[#071B2D] flex items-center gap-2">
                    {c.title}
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                        c.status === "ACTIVE"
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {formatCouponStatus(c.status)}
                    </span>
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {tx("Code:", "कोड:")} <strong className="font-mono text-[#071B2D]">{c.code}</strong> • {tx("Min", "न्यूनतम")} ₹{c.minAmount || 0}
                  </p>
                </div>
                {c.status === "ACTIVE" && (
                  <button
                    type="button"
                    onClick={() => copyCode(c.code)}
                    className="cm-btn-outline py-1.5 px-3 text-[11px]"
                  >
                    <Copy className="h-3.5 w-3.5" /> {tx("Copy Code", "कोड कॉपी करें")}
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </section>

      {/* Live Global Promo Codes */}
      <section className="space-y-3">
        <h2 className="text-base font-black text-[#071B2D] flex items-center gap-2">
          <Tag className="h-4 w-4 text-[#FFB020]" /> {tx("Active Platform Promo Codes", "सक्रिय प्लेटफ़ॉर्म प्रोमो कोड्स")}
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {activePromos.map((p) => (
            <div key={p._id} className="cm-card p-4 border-dashed border-2 border-emerald-200 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-sm font-black text-[#009656]">{p.code}</span>
                <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                  {formatScope(p.scope)}
                </span>
              </div>
              <p className="text-xs font-bold text-[#071B2D]">{p.title}</p>
              <p className="text-[11px] text-slate-500">{tx("Min", "न्यूनतम")} ₹{p.minAmount || 0}</p>
              <button
                type="button"
                onClick={() => copyCode(p.code)}
                className="cm-btn-outline w-full py-1.5 text-[11px]"
              >
                <CheckCircle2 className="h-3.5 w-3.5 text-[#00B86B]" /> {tx("Copy & Use", "कॉपी और उपयोग करें")}
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
