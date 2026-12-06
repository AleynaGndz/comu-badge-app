"use client";

import { useState } from "react";
import Image from "next/image";
import { Award } from "lucide-react";

interface BadgeImageProps {
  uri?: string | null;
  alt: string;
  badgeKey?: string;
  isDark?: boolean;
  size?: "xs" | "sm" | "md" | "lg";
  alwaysCircle?: boolean;
  className?: string;
}

const SIZE_CONFIG = {
  xs: { box: "w-14 h-14", px: 56, icon: "w-6 h-6" },
  sm: { box: "w-16 h-16", px: 64, icon: "w-7 h-7" },
  md: { box: "w-24 h-24", px: 96, icon: "w-9 h-9" },
  lg: { box: "w-28 h-28", px: 112, icon: "w-10 h-10" },
} as const;

export function resolveBadgeImageSrc(uri?: string | null): string | null {
  if (!uri) return null;
  const trimmed = uri.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("data:") || trimmed.startsWith("/")) {
    return trimmed;
  }
  return `/api/badge-image?uri=${encodeURIComponent(trimmed)}`;
}

export default function BadgeImage({
  uri,
  alt,
  badgeKey,
  isDark = true,
  size = "md",
  alwaysCircle = false,
  className = "",
}: BadgeImageProps) {
  const src = resolveBadgeImageSrc(uri);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const cfg = SIZE_CONFIG[size];

  const isFailed = !src || failedSrc === src;
  const isDev3pack =
    (badgeKey || alt).toLowerCase().includes("dev3pack");

  if (isFailed) {
    return (
      <div
        className={`${cfg.box} bg-purple-500/20 text-purple-400 rounded-full flex items-center justify-center shrink-0 ${className}`}
      >
        <Award className={cfg.icon} />
      </div>
    );
  }

  const circleStyle = alwaysCircle
    ? "rounded-full bg-slate-900 p-2 shadow-md"
    : isDark
    ? ""
    : "rounded-full bg-slate-900 p-2 shadow-md ring-2 ring-purple-200";

  return (
    <div
      className={`${cfg.box} flex items-center justify-center overflow-hidden shrink-0 transition-all ${circleStyle} ${className}`}
    >
      <Image
        unoptimized
        width={cfg.px}
        height={cfg.px}
        src={src}
        alt={alt}
        onError={() => setFailedSrc(src)}
        className={`w-full h-full object-contain ${
          src.startsWith("data:") ? "" : "mix-blend-lighten"
        } ${isDev3pack ? "scale-125" : "scale-100"}`}
      />
    </div>
  );
}
