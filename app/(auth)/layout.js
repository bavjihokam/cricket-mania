import Link from "next/link";
import { getServerLang } from "@/lib/i18n/server";
import { LangToggleButton } from "@/components/common/LangProvider";

export const dynamic = "force-dynamic";

export default async function AuthLayout({ children }) {
  const { tx } = await getServerLang();

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#071321] via-[#071B2D] to-[#0E314E] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md flex items-center justify-between mb-6">
        <Link href="/">
          <img src="/images/logo.svg" alt="Cricket Mania" className="h-9 w-auto" />
        </Link>
        <LangToggleButton showFullLabel />
      </div>
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-200/80 p-6 sm:p-8">
        {children}
      </div>
      <p className="mt-6 text-[11px] text-slate-400 text-center max-w-sm">
        {tx(
          "Cricket Mania • 100% Fair Play Skill-Based Fantasy Cricket.",
          "क्रिकेट मेनिया • 100% फ़ेयर प्ले स्किल-आधारित फ़ैंटेसी क्रिकेट।"
        )}
      </p>
    </div>
  );
}
