import Image from "next/image";
import { cn } from "@/lib/utils";

/** Compact transparent Clipo symbol for collapsed navigation. */
export function LogoMark({ size = 28, className }: { size?: number; className?: string }) {
  return (
    <Image
      src="/brand/clipo-mark.png"
      width={size}
      height={size}
      className={cn("shrink-0 object-contain", className)}
      alt=""
      aria-hidden="true"
    />
  );
}

/** Full transparent wordmark, including the original tagline. */
export function Logo({ className, size = 28 }: { className?: string; size?: number }) {
  return (
    <span className={cn("inline-flex shrink-0 items-center", className)}>
      <Image
        src="/brand/clipo-logo.png"
        width={1000}
        height={357}
        alt="Clipo - Crie, edite e publique."
        className="h-auto object-contain drop-shadow-[0_1px_1px_rgba(0,0,0,0.6)]"
        style={{ width: size * 6 }}
      />
    </span>
  );
}
