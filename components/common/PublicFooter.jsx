import Link from "next/link";
import { getServerLang } from "@/lib/i18n/server";

export default async function PublicFooter() {
  const { t, tx } = await getServerLang();

  return (
    <footer className="bg-[#071321] text-slate-300 border-t border-slate-800 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
        <div className="space-y-3 md:col-span-2">
          <img src="/images/logo.svg" alt="Cricket Mania" className="h-9 w-auto" />
          <p className="text-xs text-slate-400 leading-relaxed max-w-md">
            {tx(
              "Cricket Mania is a skill-based Fantasy Cricket platform with Auto-Backup swaps, live ball-by-ball commentary, Champions Club rewards, and audited INR wallet.",
              "क्रिकेट मेनिया एक स्किल-आधारित फ़ैंटेसी क्रिकेट प्लेटफ़ॉर्म है जिसमें ऑटो-बैकअप स्वैप, लाइव कमेंट्री, चैंपियंस क्लब रिवॉर्ड्स और सुरक्षित INR वॉलेट मिलता है।"
            )}
          </p>
        </div>

        <div className="space-y-2.5 text-xs">
          <h4 className="font-extrabold uppercase tracking-wider text-white">
            {tx("Platform", "प्लेटफ़ॉर्म")}
          </h4>
          <ul className="space-y-2 text-slate-400">
            <li><Link href="/how-to-play" className="hover:text-[#00D97E]">{t("howToPlay")}</Link></li>
            <li><Link href="/points-system" className="hover:text-[#00D97E]">{t("drawerPoints")}</Link></li>
            <li><Link href="/about" className="hover:text-[#00D97E]">{tx("About Cricket Mania", "क्रिकेट मेनिया के बारे में")}</Link></li>
            <li><Link href="/contact" className="hover:text-[#00D97E]">{tx("Support & Contact", "सपोर्ट और संपर्क")}</Link></li>
          </ul>
        </div>

        <div className="space-y-2.5 text-xs">
          <h4 className="font-extrabold uppercase tracking-wider text-white">
            {tx("Legal & Trust", "नियम और भरोसा")}
          </h4>
          <ul className="space-y-2 text-slate-400">
            <li><Link href="/privacy-policy" className="hover:text-[#00D97E]">{tx("Privacy Policy", "गोपनीयता नीति")}</Link></li>
            <li><Link href="/terms" className="hover:text-[#00D97E]">{tx("Terms of Service", "सेवा की शर्तें")}</Link></li>
            <li><Link href="/login" className="hover:text-[#00D97E]">{t("signIn")}</Link></li>
            <li><Link href="/register" className="hover:text-[#00D97E]">{tx("Create Free Account", "फ़्री अकाउंट बनाएं")}</Link></li>
          </ul>
        </div>
      </div>

      <div className="border-t border-slate-800/80 py-4 text-center text-[11px] text-slate-500 px-4">
        © {new Date().getFullYear()} Cricket Mania.{" "}
        {tx("Original Fantasy Cricket Experience.", "ओरिजिनल फ़ैंटेसी क्रिकेट अनुभव।")}
      </div>
    </footer>
  );
}
