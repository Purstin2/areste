"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";
import { BRAND_PATHS } from "./brandPaths";

export type Brand = "youtube" | "tiktok" | "instagram" | "facebook" | "x" | "threads" | "pinterest" | "linkedin" | "kwai" | "google" | "whatsapp";

/** Maps a platform id from the publishing API to its logo. */
export function brandOf(platform: string): Brand {
  if (platform === "twitter") return "x";
  return (["youtube", "tiktok", "instagram", "facebook", "threads", "pinterest", "linkedin", "kwai"] as const).find((b) => b === platform) ?? "google";
}

export const PLATFORM_NAMES: Record<string, string> = {
  tiktok: "TikTok",
  instagram: "Instagram",
  youtube: "YouTube",
  facebook: "Facebook",
  linkedin: "LinkedIn",
  twitter: "X (Twitter)",
  threads: "Threads",
  pinterest: "Pinterest",
  kwai: "Kwai",
};

/** Official-looking app icons (rounded squares) for each network. */
export function BrandLogo({ brand, size = 28, className, flat = false }: { brand: Brand; size?: number; className?: string; flat?: boolean }) {
  const gid = useId().replace(/:/g, "");
  const r = flat ? 0 : 7;
  const glyph = (d: string, fill = "#fff", scale = 0.62) => {
    const s = 24 * scale;
    const o = (24 - s) / 2;
    return <path d={d} fill={fill} transform={`translate(${o} ${o}) scale(${scale})`} />;
  };

  let body: React.ReactNode;
  switch (brand) {
    case "instagram":
      body = (
        <>
          <defs>
            <radialGradient id={`ig${gid}`} cx="30%" cy="107%" r="150%">
              <stop offset="0%" stopColor="#fdf497" />
              <stop offset="5%" stopColor="#fdf497" />
              <stop offset="45%" stopColor="#fd5949" />
              <stop offset="60%" stopColor="#d6249f" />
              <stop offset="90%" stopColor="#285AEB" />
            </radialGradient>
          </defs>
          <rect width="24" height="24" rx={r} fill={`url(#ig${gid})`} />
          {glyph(BRAND_PATHS.instagram)}
        </>
      );
      break;
    case "tiktok":
      body = (
        <>
          <rect width="24" height="24" rx={r} fill="#010101" />
          <g transform="translate(-0.7 -0.5)">{glyph(BRAND_PATHS.tiktok, "#25F4EE")}</g>
          <g transform="translate(0.7 0.5)">{glyph(BRAND_PATHS.tiktok, "#FE2C55")}</g>
          {glyph(BRAND_PATHS.tiktok, "#fff")}
        </>
      );
      break;
    case "youtube":
      body = (
        <>
          <rect width="24" height="24" rx={r} fill="#fff" />
          <rect x="8" y="8" width="8" height="8" fill="#fff" />
          {glyph(BRAND_PATHS.youtube, "#FF0000", 0.78)}
        </>
      );
      break;
    case "facebook":
      body = (
        <>
          <rect width="24" height="24" rx={r} fill="#0866FF" />
          <circle cx="12" cy="12" r="7.4" fill="#fff" />
          {glyph(BRAND_PATHS.facebook, "#0866FF", 0.66)}
        </>
      );
      break;
    case "x":
      body = (
        <>
          <rect width="24" height="24" rx={r} fill="#000" />
          {glyph(BRAND_PATHS.x, "#fff", 0.5)}
        </>
      );
      break;
    case "threads":
      body = (
        <>
          <rect width="24" height="24" rx={r} fill="#000" />
          {glyph(BRAND_PATHS.threads, "#fff", 0.56)}
        </>
      );
      break;
    case "pinterest":
      body = (
        <>
          <rect width="24" height="24" rx={r} fill="#fff" />
          {glyph(BRAND_PATHS.pinterest, "#BD081C", 0.74)}
        </>
      );
      break;
    case "kwai":
      body = (
        <>
          <rect width="24" height="24" rx={r} fill="#FF7A00" />
          {glyph(BRAND_PATHS.kwai, "#fff", 0.6)}
        </>
      );
      break;
    case "linkedin":
      body = (
        <>
          <rect width="24" height="24" rx={r} fill="#0A66C2" />
          <rect x="5.6" y="9.6" width="2.6" height="8.4" fill="#fff" />
          <circle cx="6.9" cy="6.9" r="1.55" fill="#fff" />
          <path d="M10.4 9.6h2.5v1.2c.4-.7 1.4-1.4 2.8-1.4 2.6 0 3 1.7 3 3.9V18h-2.6v-4.2c0-1-.1-2.2-1.4-2.2-1.4 0-1.7 1-1.7 2.1V18h-2.6z" fill="#fff" />
        </>
      );
      break;
    case "whatsapp":
      body = (
        <>
          <rect width="24" height="24" rx={r} fill="#25D366" />
          {glyph(BRAND_PATHS.whatsapp, "#fff", 0.62)}
        </>
      );
      break;
    default:
      body = (
        <>
          <rect width="24" height="24" rx={r} fill="#fff" />
          {glyph(BRAND_PATHS.google, "#4285F4", 0.6)}
        </>
      );
  }

  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={cn("shrink-0", className)} role="img" aria-label={brand}>
      {body}
    </svg>
  );
}
