import { FacebookLogo, InstagramLogo, TiktokLogo, YoutubeLogo } from "@phosphor-icons/react/dist/ssr";
import type { Platform } from "@/lib/social";
import { PLATFORMS } from "@/lib/social";
import { cn } from "@/lib/utils";

const ICONS = { youtube: YoutubeLogo, tiktok: TiktokLogo, instagram: InstagramLogo, facebook: FacebookLogo };

export function PlatformIcon({ platform, className, tinted = true }: { platform: Platform; className?: string; tinted?: boolean }) {
  const Icon = ICONS[platform];
  return (
    <span
      className={cn("inline-grid size-7 shrink-0 place-items-center rounded-lg", className)}
      style={tinted ? { background: `color-mix(in oklab, ${PLATFORMS[platform].color} 16%, transparent)`, color: PLATFORMS[platform].color } : undefined}
      title={PLATFORMS[platform].label}
    >
      <Icon weight="fill" className="size-[60%]" />
    </span>
  );
}
