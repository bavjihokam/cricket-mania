"use client";

import { useEffect, useState } from "react";
import { Download, X } from "lucide-react";
import { useLang } from "@/components/common/LangProvider";

export default function PwaInstallBanner() {
  const { tx } = useLang();
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    const onBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    return () => window.removeEventListener("beforeinstallprompt", onBeforeInstall);
  }, []);

  if (!deferredPrompt || dismissed) return null;

  async function handleInstall() {
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === "accepted") {
      setDeferredPrompt(null);
    }
    setDismissed(true);
  }

  return (
    <div className="fixed bottom-20 md:bottom-5 left-3 right-3 sm:left-auto sm:right-5 sm:max-w-sm z-40 rounded-2xl bg-[#071B2D] text-white border border-emerald-500/40 shadow-2xl p-3.5 flex items-center justify-between gap-3">
      <div className="flex items-center gap-2.5 min-w-0">
        <img src="/icons/icon-192.png" alt="Cricket Mania" className="h-9 w-9 rounded-xl shrink-0" />
        <div className="min-w-0">
          <p className="text-xs font-black truncate">{tx("Install Cricket Mania App", "क्रिकेट मेनिया ऐप इंस्टॉल करें")}</p>
          <p className="text-[10px] text-slate-300 truncate">{tx("Full-screen Dream11-like mobile experience", "फ़ुल-स्क्रीन Dream11 जैसा मोबाइल अनुभव")}</p>
        </div>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={handleInstall}
          className="rounded-xl bg-[#00B86B] hover:bg-[#009656] px-3 py-1.5 text-[11px] font-black text-white inline-flex items-center gap-1"
        >
          <Download className="h-3.5 w-3.5" /> {tx("Install", "इंस्टॉल")}
        </button>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-300"
          aria-label="Dismiss install banner"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
