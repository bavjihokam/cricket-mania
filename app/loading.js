"use client";

import { useLang } from "@/components/common/LangProvider";

export default function Loading() {
  const { tx } = useLang();

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F4F6F8] p-6">
      <div className="flex flex-col items-center gap-4">
        <div className="h-12 w-12 rounded-2xl bg-[#071B2D] flex items-center justify-center animate-pulse shadow-glow">
          <img src="/images/logo-mark.svg" alt="Cricket Mania" className="h-8 w-8" />
        </div>
        <div className="space-y-2 text-center">
          <p className="text-sm font-bold text-[#071B2D]">
            {tx("Loading Cricket Mania...", "क्रिकेट मेनिया लोड हो रहा है...")}
          </p>
          <p className="text-xs text-slate-500">
            {tx("Fetching live match & contest data", "लाइव मैच और कॉन्टेस्ट डेटा लोड हो रहा है")}
          </p>
        </div>
      </div>
    </div>
  );
}
