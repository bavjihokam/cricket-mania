"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Languages } from "lucide-react";
import { createTranslator } from "@/lib/i18n/translations";
import { useLangStore } from "@/stores/useLangStore";
import { useUIStore } from "@/stores/useUIStore";

const LangContext = createContext(null);

export function LangProvider({ initialLang = "en", children }) {
  const router = useRouter();
  const [lang, setLangState] = useState(initialLang === "hi" ? "hi" : "en");
  const syncStore = useLangStore((s) => s.setLang);

  // Sync cookie/localStorage/store on mount
  useEffect(() => {
    syncStore(lang);
    try {
      document.documentElement.lang = lang;
    } catch {}
  }, [lang, syncStore]);

  const setLang = useCallback(
    (next) => {
      const valid = next === "hi" ? "hi" : "en";
      setLangState(valid);
      syncStore(valid);
      router.refresh();
      return valid;
    },
    [router, syncStore]
  );

  const toggleLang = useCallback(() => {
    const next = lang === "en" ? "hi" : "en";
    return setLang(next);
  }, [lang, setLang]);

  const value = useMemo(() => {
    const tr = createTranslator(lang);
    return {
      ...tr,
      setLang,
      toggleLang,
    };
  }, [lang, setLang, toggleLang]);

  return <LangContext.Provider value={value}>{children}</LangContext.Provider>;
}

export function useLang() {
  const ctx = useContext(LangContext);
  const storeLang = useLangStore((s) => s.lang);
  const storeSet = useLangStore((s) => s.setLang);
  const storeToggle = useLangStore((s) => s.toggleLang);

  if (ctx) return ctx;
  const tr = createTranslator(storeLang);
  return {
    ...tr,
    setLang: storeSet,
    toggleLang: storeToggle,
  };
}

export function LangToggleButton({ className = "", showFullLabel = false }) {
  const { lang, toggleLang } = useLang();
  const addToast = useUIStore((s) => s.addToast);

  function handleClick() {
    const next = toggleLang();
    addToast(
      next === "hi"
        ? "भाषा हिंदी में बदल गई! पूरा ऐप अब हिंदी में है।"
        : "Language switched to English!",
      "success"
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      className={
        className ||
        "inline-flex items-center gap-1 rounded-lg bg-white/10 hover:bg-white/20 px-2.5 py-1 text-[11px] font-black text-white transition"
      }
      title={lang === "en" ? "Switch to Hindi" : "Switch to English"}
    >
      <Languages className="h-3.5 w-3.5 text-[#00D97E]" />
      <span>
        {showFullLabel
          ? lang === "hi"
            ? "हिंदी → English"
            : "English → हिंदी"
          : lang === "en"
          ? "हिंदी"
          : "EN"}
      </span>
    </button>
  );
}
