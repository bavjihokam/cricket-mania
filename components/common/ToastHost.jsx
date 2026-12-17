"use client";

import { useUIStore } from "@/stores/useUIStore";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";

export default function ToastHost() {
  const { toasts, removeToast } = useUIStore();
  if (!toasts.length) return null;

  return (
    <div className="fixed bottom-20 md:bottom-6 right-4 z-[90] flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)]">
      {toasts.map((t) => {
        const style =
          t.type === "success"
            ? "bg-[#071B2D] text-white border-emerald-400/50"
            : t.type === "error"
            ? "bg-rose-600 text-white border-rose-400"
            : "bg-[#071B2D] text-white border-slate-700";
        const Icon =
          t.type === "success"
            ? CheckCircle2
            : t.type === "error"
            ? AlertCircle
            : Info;
        return (
          <div
            key={t.id}
            className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 shadow-xl animate-slideUp ${style}`}
          >
            <Icon className="h-4 w-4 shrink-0 mt-0.5 text-[#00D97E]" />
            <p className="text-xs font-medium flex-1 leading-relaxed">{t.message}</p>
            <button
              onClick={() => removeToast(t.id)}
              className="opacity-70 hover:opacity-100"
              aria-label="Close notification"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
