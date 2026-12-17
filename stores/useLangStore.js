"use client";

import { create } from "zustand";
import { createTranslator } from "@/lib/i18n/translations";

function persistLang(next) {
  try {
    localStorage.setItem("cm_lang", next);
  } catch {}
  try {
    document.cookie = `cm_lang=${next}; path=/; max-age=31536000; samesite=lax`;
    document.documentElement.lang = next;
  } catch {}
}

function readPersistedLang() {
  try {
    const match = document.cookie.match(/(?:^|;\s*)cm_lang=(hi|en)(?:;|$)/);
    if (match?.[1]) return match[1];
  } catch {}
  try {
    const saved = localStorage.getItem("cm_lang");
    if (saved === "hi" || saved === "en") return saved;
  } catch {}
  return null;
}

export const useLangStore = create((set, get) => ({
  lang: "en",
  setLang: (next) => {
    const valid = next === "hi" ? "hi" : "en";
    set({ lang: valid });
    persistLang(valid);
    return valid;
  },
  initLang: (serverLang) => {
    if (serverLang === "hi" || serverLang === "en") {
      set({ lang: serverLang });
      persistLang(serverLang);
      return;
    }
    const saved = readPersistedLang();
    if (saved) set({ lang: saved });
  },
  toggleLang: () => {
    const next = get().lang === "en" ? "hi" : "en";
    set({ lang: next });
    persistLang(next);
    return next;
  },
  t: (key) => createTranslator(get().lang).t(key),
  tx: (en, hi) => (get().lang === "hi" ? hi : en),
}));
