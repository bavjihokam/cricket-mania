"use client";

import { useState } from "react";

const TEAM_COLORS = {
  IND: "bg-[#1D4ED8] text-white border-[#F97316]",
  AUS: "bg-[#EAB308] text-[#071B2D] border-[#15803D]",
  ENG: "bg-[#0F172A] text-white border-[#DC2626]",
  SA: "bg-[#15803D] text-white border-[#FACC15]",
  NZ: "bg-[#111827] text-white border-[#38BDF8]",
  PAK: "bg-[#047857] text-white border-[#A7F3D0]",
};

export default function PlayerAvatar({
  name = "Player",
  avatarUrl = "",
  teamShortName = "",
  size = "md", // "sm" | "md" | "lg"
  ringClass = "",
}) {
  const [imgFailed, setImgFailed] = useState(false);

  const initials = String(name || "P")
    .split(" ")
    .filter(Boolean)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const sizeCls =
    size === "sm"
      ? "h-8 w-8 text-[10px]"
      : size === "lg"
      ? "h-12 w-12 text-xs"
      : "h-10 w-10 text-xs";

  const fallbackPalette =
    TEAM_COLORS[String(teamShortName || "").toUpperCase()] ||
    "bg-[#071B2D] text-white border-emerald-400";

  if (avatarUrl && !imgFailed) {
    return (
      <div
        className={`${sizeCls} rounded-full overflow-hidden shrink-0 border-2 bg-slate-200 shadow-sm ${
          ringClass || "border-white/90"
        }`}
      >
        <img
          src={avatarUrl}
          alt={name}
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover object-top"
        />
      </div>
    );
  }

  return (
    <div
      className={`${sizeCls} rounded-full flex items-center justify-center font-black shrink-0 border-2 shadow-sm ${fallbackPalette} ${ringClass}`}
      aria-label={name}
    >
      {initials}
    </div>
  );
}
