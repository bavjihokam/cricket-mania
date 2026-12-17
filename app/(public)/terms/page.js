import { getServerLang } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";

export default async function TermsPage() {
  const { tx } = await getServerLang();

  return (
    <div className="cm-card p-6 sm:p-8 space-y-4">
      <h1 className="text-2xl font-black text-[#071B2D]">{tx("Terms of Service", "सेवा की शर्तें")}</h1>
      <div className="space-y-3 text-sm text-slate-600 leading-relaxed">
        <p>
          <strong>1. {tx("Fair Play & Deadlines:", "फ़ेयर प्ले और डेडलाइन:")}</strong>{" "}
          {tx(
            "Fantasy teams lock strictly at the match deadline. Attempting to manipulate client state, abuse referral rewards, or create duplicate abusive accounts will result in immediate account suspension.",
            "मैच की डेडलाइन पर फ़ैंटेसी टीमें लॉक हो जाती हैं। किसी भी प्रकार की धोखाधड़ी, रेफ़रल दुरुपयोग या डुप्लिकेट अकाउंट बनाने पर अकाउंट निलंबित किया जा सकता है।"
          )}
        </p>
        <p>
          <strong>2. {tx("Scoring Integrity:", "स्कोरिंग पारदर्शिता:")}</strong>{" "}
          {tx(
            "Points are calculated strictly on our server using the published scoring version pinned to each match. Verified official corrections trigger audited score recalculations.",
            "अंक पूरी तरह हमारे सर्वर पर मैच के वर्ज़न्ड स्कोरिंग नियमों से कैलकुलेट होते हैं। आधिकारिक सुधार होने पर ऑडिटेड री-कैलकुलेशन किया जाता है।"
          )}
        </p>
        <p>
          <strong>3. {tx("Wallet & KYC Rules:", "वॉलेट और KYC नियम:")}</strong>{" "}
          {tx(
            "Unutilized deposits are playable in contests; only verified Winnings balance is eligible for withdrawal subject to PAN & Bank KYC verification.",
            "जमा की गई राशि कॉन्टेस्ट खेलने के लिए है; केवल सत्यापित जीत की राशि (Winnings) PAN और बैंक KYC के बाद निकासी के लिए योग्य है।"
          )}
        </p>
      </div>
    </div>
  );
}
