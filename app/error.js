"use client";

import Link from "next/link";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { useLang } from "@/components/common/LangProvider";

export default function GlobalError({ error, reset }) {
  const { tx } = useLang();

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F4F6F8] p-4">
      <div className="cm-card max-w-md w-full p-6 text-center space-y-4">
        <div className="mx-auto h-12 w-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <h2 className="text-lg font-extrabold text-[#071B2D]">
          {tx("Something went wrong", "कुछ गलत हो गया")}
        </h2>
        <p className="text-sm text-slate-600">
          {error?.message ||
            tx(
              "An unexpected error occurred while loading Cricket Mania.",
              "क्रिकेट मेनिया लोड करते समय एक अप्रत्याशित त्रुटि आई।"
            )}
        </p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <button onClick={() => reset()} className="cm-btn-primary">
            <RefreshCw className="h-4 w-4" /> {tx("Try Again", "फिर से प्रयास करें")}
          </button>
          <Link href="/" className="cm-btn-outline">
            {tx("Go Home", "होम पर जाएं")}
          </Link>
        </div>
      </div>
    </div>
  );
}
