"use client";

import Link from "next/link";
import { useLang } from "@/components/common/LangProvider";

export default function NotFound() {
  const { tx, t } = useLang();

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F4F6F8] p-4">
      <div className="cm-card max-w-md w-full p-8 text-center space-y-4">
        <p className="text-5xl font-black text-[#00B86B]">404</p>
        <h1 className="text-xl font-extrabold text-[#071B2D]">
          {tx("Hit for Six — Page Not Found", "छक्का लग गया — पेज नहीं मिला")}
        </h1>
        <p className="text-sm text-slate-600">
          {tx(
            "The match, contest, or screen you are looking for is outside the boundary rope.",
            "आप जो मैच, कॉन्टेस्ट या पेज खोज रहे हैं, वह बाउंड्री के बाहर है।"
          )}
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <Link href="/home" className="cm-btn-primary">
            {t("openLobby")}
          </Link>
          <Link href="/" className="cm-btn-outline">
            {tx("Landing Page", "मुख्य पेज")}
          </Link>
        </div>
      </div>
    </div>
  );
}
