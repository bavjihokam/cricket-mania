import { getServerLang } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

export default async function PrivacyPolicyPage() {
  const { tx } = await getServerLang();

  return (
    <div className="cm-card p-6 sm:p-8 space-y-4">
      <h1 className="text-2xl font-black text-[#071B2D]">{tx("Privacy Policy", "गोपनीयता नीति")}</h1>
      <p className="text-xs text-slate-500">{tx("Effective Date: December 2026", "प्रभावी तिथि: दिसंबर 2026")}</p>
      <div className="space-y-3 text-sm text-slate-600 leading-relaxed">
        <p>
          {tx(
            "Cricket Mania collects only the information necessary to provide secure authentication, fantasy team persistence, INR wallet ledger accounting, KYC verification, and real-time leaderboards.",
            "क्रिकेट मेनिया केवल वही जानकारी एकत्र करता है जो सुरक्षित लॉगिन, फ़ैंटेसी टीम सेव करने, वॉलेट लेजर, KYC वेरिफिकेशन और लाइव लीडरबोर्ड के लिए आवश्यक है।"
          )}
        </p>
        <p>
          {tx(
            "Authentication tokens and HTTP-only session cookies are verified strictly on the server. Administrative actions affecting user accounts, payouts, or scoring records are logged in immutable security audit logs.",
            "ऑथेंटिकेशन टोकन और HTTP-only सेशन कुकीज़ पूरी तरह सर्वर पर सत्यापित होती हैं। यूज़र अकाउंट, भुगतान या स्कोरिंग से जुड़े सभी एडमिन बदलाव सुरक्षित ऑडिट लॉग्स में दर्ज होते हैं।"
          )}
        </p>
      </div>
    </div>
  );
}
