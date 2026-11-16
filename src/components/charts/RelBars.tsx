"use client";

import { useState } from "react";
import { fmt } from "@/lib/utils";

export type RelBar = { key: string; label: string; rel: number; n: number; detail?: string; reliable?: boolean };

/** Horizontal bars of "x your median", with a reference rule at 1.0x. */
export function RelBars({ rows, max: maxProp }: { rows: RelBar[]; max?: number }) {
  const [hover, setHover] = useState<string | null>(null);
  const max = Math.max(maxProp ?? 0, 2, ...rows.map((r) => r.rel)) * 1.08;
  const pct = (v: number) => `${(v / max) * 100}%`;

  return (
    <div className="relative" role="list">
      {/* reference rule at 1.0x = your median */}
      <div className="pointer-events-none absolute inset-y-0 left-[132px] right-14 sm:left-[168px]">
        <div className="absolute inset-y-0 w-px bg-line-3" style={{ left: pct(1) }} />
        <span className="absolute -top-5 -translate-x-1/2 font-mono text-[10px] text-ink-4" style={{ left: pct(1) }}>
          sua média
        </span>
      </div>
      <div className="space-y-2.5 pt-5">
        {rows.map((r) => {
          const above = r.rel >= 1;
          return (
            <div
              key={r.key}
              role="listitem"
              className="group relative flex items-center gap-3"
              onPointerEnter={() => setHover(r.key)}
              onPointerLeave={() => setHover(null)}
            >
              <span className="w-[120px] shrink-0 truncate text-[13px] font-medium text-ink-2 sm:w-[156px]">{r.label}</span>
              <div className="relative h-6 flex-1">
                <div
                  className="absolute inset-y-0 left-0 rounded-r-[4px] transition-[width] duration-700 ease-[var(--ease-spring)]"
                  style={{
                    width: pct(r.rel),
                    maxHeight: 24,
                    background: above ? "var(--series-1)" : "var(--surface-3)",
                    opacity: r.reliable === false ? 0.45 : hover && hover !== r.key ? 0.55 : 1,
                    backgroundImage:
                      r.reliable === false
                        ? "repeating-linear-gradient(45deg, transparent 0 4px, color-mix(in oklab, var(--surface) 55%, transparent) 4px 6px)"
                        : undefined,
                  }}
                />
              </div>
              <span className="w-12 shrink-0 text-right text-[13px] font-semibold tabular text-ink">{fmt.mult(r.rel)}</span>

              {hover === r.key && (
                <div className="pointer-events-none absolute left-[132px] top-8 z-10 rounded-xl border border-line-2 bg-surface-2/95 px-3 py-2 text-xs shadow-[var(--shadow-md)] backdrop-blur-md sm:left-[168px]">
                  <p className="font-semibold text-ink">{r.label}</p>
                  <p className="text-ink-3">
                    {fmt.mult(r.rel)} a sua mediana · {r.n} {r.n === 1 ? "vídeo" : "vídeos"}
                    {r.detail ? ` · ${r.detail}` : ""}
                  </p>
                  {r.reliable === false && <p className="mt-1 text-warning">Amostra pequena — ainda não conclusivo</p>}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
