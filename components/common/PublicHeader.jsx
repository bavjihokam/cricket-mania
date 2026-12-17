import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { getServerLang } from "@/lib/i18n/server";
import { LangToggleButton } from "@/components/common/LangProvider";

export default async function PublicHeader() {
  const user = await getCurrentUser();
  const { t } = await getServerLang();

  return (
    <header className="sticky top-0 z-40 bg-[#071B2D]/95 backdrop-blur border-b border-slate-800 text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        <Link href="/" className="flex items-center gap-2 shrink-0">
          <img src="/images/logo.svg" alt="Cricket Mania" className="h-8 sm:h-9 w-auto" />
        </Link>

        <nav className="hidden md:flex items-center gap-6 text-sm font-semibold text-slate-300">
          <Link href="/how-to-play" className="hover:text-[#00D97E] transition">{t("howToPlay")}</Link>
          <Link href="/points-system" className="hover:text-[#00D97E] transition">{t("pointsSystem")}</Link>
          <Link href="/about" className="hover:text-[#00D97E] transition">{t("about")}</Link>
          <Link href="/contact" className="hover:text-[#00D97E] transition">{t("contact")}</Link>
        </nav>

        <div className="flex items-center gap-2">
          <LangToggleButton />
          {user ? (
            <Link href="/home" className="cm-btn-primary text-xs sm:text-sm">
              {t("openLobby")}
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className="rounded-xl px-3 py-2 text-xs sm:text-sm font-bold text-slate-200 hover:bg-white/10 transition"
              >
                {t("signIn")}
              </Link>
              <Link href="/register" className="cm-btn-primary text-xs sm:text-sm">
                {t("playFree")}
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
