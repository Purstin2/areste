import { cn } from "@/lib/utils";

/** Horizontal frame becoming a vertical one: the product in one glyph. */
export function LogoMark({ size = 28, className }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} className={className} aria-hidden="true">
      <rect x="2" y="9.5" width="19" height="13" rx="3.6" fill="none" stroke="currentColor" strokeWidth="2.3" />
      <rect x="14.6" y="3" width="14.4" height="26" rx="4.4" fill="var(--accent)" />
      <path d="M19.4 12.6c0-.8.86-1.3 1.55-.9l5.1 3.05c.67.4.67 1.36 0 1.76l-5.1 3.06c-.69.4-1.55-.1-1.55-.9z" fill="var(--accent-ink)" />
      <circle cx="6" cy="5" r="2.1" fill="var(--butter)" />
    </svg>
  );
}

export function Logo({ className, size = 28 }: { className?: string; size?: number }) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-ink", className)}>
      <LogoMark size={size} />
      <span className="font-display text-[1.45rem] font-extrabold leading-none tracking-[-0.055em]">
        clipo
      </span>
    </span>
  );
}
