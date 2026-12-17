"use client";

import { useEffect, useState } from "react";
import { Clock } from "lucide-react";
import { useLang } from "@/components/common/LangProvider";

export default function CountdownBadge({ targetDate, compact = false }) {
  const { isHi } = useLang();
  const [label, setLabel] = useState("");

  useEffect(() => {
    function compute() {
      if (!targetDate) return setLabel("");
      const diff = new Date(targetDate).getTime() - Date.now();
      if (diff <= 0) return setLabel(isHi ? "शुरू हो गया" : "Started");
      const sec = Math.floor(diff / 1000);
      const d = Math.floor(sec / 86400);
      const h = Math.floor((sec % 86400) / 3600);
      const m = Math.floor((sec % 3600) / 60);
      const s = sec % 60;
      if (isHi) {
        if (d > 0) setLabel(`${d}दि ${h}घं ${m}मि`);
        else if (h > 0) setLabel(`${h}घं ${m}मि ${s}से`);
        else setLabel(`${m}मि ${s}से`);
      } else {
        if (d > 0) setLabel(`${d}d ${h}h ${m}m`);
        else if (h > 0) setLabel(`${h}h ${m}m ${s}s`);
        else setLabel(`${m}m ${s}s`);
      }
    }
    compute();
    const timer = setInterval(compute, 1000);
    return () => clearInterval(timer);
  }, [targetDate, isHi]);

  if (!label) return null;

  return (
    <span
      className={`inline-flex items-center gap-1 font-bold tabular-nums ${
        compact
          ? "text-[11px] text-rose-600"
          : "rounded-full bg-rose-50 border border-rose-200 px-2.5 py-0.5 text-xs text-rose-600"
      }`}
    >
      <Clock className="h-3 w-3" />
      {label}
    </span>
  );
}
