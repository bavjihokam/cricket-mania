"use client";

import { useState } from "react";
import { Mail, MessageSquare, CheckCircle2 } from "lucide-react";
import { useLang } from "@/components/common/LangProvider";

export default function ContactPage() {
  const { tx } = useLang();
  const [submitted, setSubmitted] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", subject: "", message: "" });

  function handleSubmit(e) {
    e.preventDefault();
    setSubmitted(true);
  }

  return (
    <div className="grid md:grid-cols-12 gap-6">
      <div className="md:col-span-5 cm-card p-6 space-y-4 h-fit">
        <span className="cm-badge-upcoming">{tx("Support Desk", "सपोर्ट डेस्क")}</span>
        <h1 className="text-2xl font-black text-[#071B2D]">
          {tx("Contact Cricket Mania", "क्रिकेट मेनिया से संपर्क करें")}
        </h1>
        <p className="text-xs text-slate-600 leading-relaxed">
          {tx(
            "Have a question about scoring rules, private contests, deposits, or account recovery? Reach out to our operations team.",
            "स्कोरिंग नियमों, प्राइवेट कॉन्टेस्ट, डिपॉज़िट या अकाउंट रिकवरी के बारे में कोई सवाल है? हमारी सपोर्ट टीम से संपर्क करें।"
          )}
        </p>
        <div className="space-y-3 pt-2 text-xs text-slate-700">
          <div className="flex items-center gap-2.5">
            <Mail className="h-4 w-4 text-[#00B86B]" />
            <span>support@cricketmania.app</span>
          </div>
          <div className="flex items-center gap-2.5">
            <MessageSquare className="h-4 w-4 text-[#00B86B]" />
            <span>{tx("Response SLA: Under 24 hours", "उत्तर समय: 24 घंटे के भीतर")}</span>
          </div>
        </div>
      </div>

      <div className="md:col-span-7 cm-card p-6">
        {submitted ? (
          <div className="py-10 text-center space-y-3">
            <CheckCircle2 className="h-10 w-10 text-[#00B86B] mx-auto" />
            <h2 className="text-lg font-extrabold text-[#071B2D]">
              {tx("Message Received!", "संदेश प्राप्त हो गया!")}
            </h2>
            <p className="text-xs text-slate-600">
              {tx(
                `Thanks, ${form.name}. Our Cricket Mania support team will reply to ${form.email}.`,
                `धन्यवाद, ${form.name}। हमारी क्रिकेट मेनिया सपोर्ट टीम ${form.email} पर उत्तर देगी।`
              )}
            </p>
            <button
              onClick={() => {
                setSubmitted(false);
                setForm({ name: "", email: "", subject: "", message: "" });
              }}
              className="cm-btn-outline text-xs"
            >
              {tx("Send Another Message", "एक और संदेश भेजें")}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <h2 className="text-lg font-extrabold text-[#071B2D]">
              {tx("Send a Support Inquiry", "सपोर्ट संदेश भेजें")}
            </h2>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="cm-label">{tx("Your Name", "आपका नाम")}</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="cm-input"
                  placeholder="Aarav Sharma"
                />
              </div>
              <div>
                <label className="cm-label">{tx("Email Address", "ईमेल पता")}</label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="cm-input"
                  placeholder="you@example.com"
                />
              </div>
            </div>
            <div>
              <label className="cm-label">{tx("Subject", "विषय")}</label>
              <input
                required
                value={form.subject}
                onChange={(e) => setForm({ ...form, subject: e.target.value })}
                className="cm-input"
                placeholder={tx("Match scoring or account question", "मैच स्कोरिंग या अकाउंट से जुड़ा सवाल")}
              />
            </div>
            <div>
              <label className="cm-label">{tx("Message", "संदेश")}</label>
              <textarea
                required
                rows={4}
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
                className="cm-input"
                placeholder={tx("Describe how we can help...", "बताएं कि हम आपकी क्या मदद कर सकते हैं...")}
              />
            </div>
            <button type="submit" className="cm-btn-primary">
              {tx("Submit Inquiry", "संदेश भेजें")}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
