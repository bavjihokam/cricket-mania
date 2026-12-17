import VirtualCoinBanner from "@/components/common/VirtualCoinBanner";
import Link from "next/link";
import { getServerLang } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

export default async function AboutPage() {
  const { tx } = await getServerLang();

  return (
    <div className="space-y-6">
      <div className="cm-card p-6 sm:p-8 space-y-4">
        <span className="cm-badge-upcoming">{tx("About Cricket Mania", "क्रिकेट मेनिया के बारे में")}</span>
        <h1 className="text-3xl font-black text-[#071B2D]">
          {tx("Pure Cricket Strategy. Transparent Live Scoring.", "असली क्रिकेट रणनीति। पारदर्शी लाइव स्कोरिंग।")}
        </h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          {tx(
            "Cricket Mania is built for cricket enthusiasts who love analyzing pitch reports, squad matchups, powerplay dynamics, and death-over specialists. Pick 11 cricketers within a 100-credit cap, pick your Captain (2x) and Vice-Captain (1.5x), add 4 Auto-Backups, and compete across Mega, Head-to-Head, Small League, 2nd Innings, and Private contests.",
            "क्रिकेट मेनिया उन क्रिकेट प्रेमियों के लिए बना है जो पिच रिपोर्ट, स्क्वाड मैचअप और डेथ-ओवर स्पेशलिस्ट का विश्लेषण करना पसंद करते हैं। 100 क्रेडिट में 11 खिलाड़ी चुनें, कप्तान (2x) और उप-कप्तान (1.5x) चुनें, 4 ऑटो-बैकअप जोड़ें और मेगा, हेड-टू-हेड, दूसरी पारी व प्राइवेट कॉन्टेस्ट खेलें।"
          )}
        </p>
        <div className="grid sm:grid-cols-3 gap-4 pt-2">
          {[
            {
              title: tx("Server-Verified Engine", "सर्वर-वेरिफ़ाइड इंजन"),
              desc: tx(
                "Every fantasy point, rank movement, and wallet entry is computed strictly on the backend.",
                "हर फ़ैंटेसी पॉइंट, रैंक बदलाव और वॉलेट एंट्री पूरी तरह सर्वर पर कैलकुलेट होती है।"
              ),
            },
            {
              title: tx("Versioned Scoring Rules", "वर्ज़न्ड स्कोरिंग नियम"),
              desc: tx(
                "T20, ODI, and Test rules are versioned so historical finalized results remain tamper-proof.",
                "T20, ODI और Test नियम वर्ज़न्ड हैं ताकि फ़ाइनल रिज़ल्ट पूरी तरह सुरक्षित रहें।"
              ),
            },
            {
              title: tx("Audited INR Wallet & Fair Play", "सुरक्षित INR वॉलेट और फ़ेयर प्ले"),
              desc: tx(
                "Transparent 3-bucket wallet ledger with PAN/Bank KYC verification and immutable audit logs.",
                "PAN/बैंक KYC वेरिफिकेशन और सुरक्षित ऑडिट लॉग्स के साथ पारदर्शी 3-बकेट वॉलेट।"
              ),
            },
          ].map((c) => (
            <div key={c.title} className="rounded-xl bg-slate-50 border border-slate-200 p-4">
              <h3 className="text-sm font-extrabold text-[#071B2D]">{c.title}</h3>
              <p className="text-xs text-slate-600 mt-1">{c.desc}</p>
            </div>
          ))}
        </div>
        <div className="pt-2">
          <Link href="/register" className="cm-btn-primary">
            {tx("Join Cricket Mania Free", "क्रिकेट मेनिया से मुफ़्त जुड़ें")}
          </Link>
        </div>
      </div>
      <VirtualCoinBanner />
    </div>
  );
}
