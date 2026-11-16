import type { Platform } from "@/lib/social";
import { PLATFORMS } from "@/lib/social";
import { cn } from "@/lib/utils";
import { BrandLogo } from "./BrandLogo";

export function PlatformIcon({ platform, className }: { platform: Platform; className?: string; tinted?: boolean }) {
  return (
    <span className={cn("inline-grid size-7 shrink-0 place-items-center overflow-hidden rounded-lg", className)} title={PLATFORMS[platform].label}>
      <BrandLogo brand={platform} className="size-full" />
    </span>
  );
}
