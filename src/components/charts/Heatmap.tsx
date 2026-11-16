"use client";

import { useState } from "react";
import { HOUR_BLOCKS, WEEKDAYS } from "@/lib/analytics";
import { fmt } from "@/lib/utils";

type Cell = { n: number; rel: number | null };

/** Sequential, single hue (tomato) mixed into the surface — never a rainbow. */
export function Heatmap({ grid }: { grid: Cell[][] }) {
  const [hover, setHover] = useState<{ wd: number; b: number } | null>(null);
  const values = grid.flat().filter((c) => c.rel !== null).map((c) => c.rel as number);
  const min = Math.min(...values, 0.5);
  const max = Math.max(...values, 1.5);

  const fill = (c: Cell) => {
    if (c.rel === null) return "transparent";
    const t = (c.rel - min) / (max - min || 1);
    const pct = Math.round(10 + t * 82);
    return `color-mix(in oklab, var(--series-1) ${pct}%, var(--surface-2))`;
  };

  const h = hover ? grid[hover.wd][hover.b] : null;

  return (
    <div className="relative">
      <div className="grid grid-cols-[38px_repeat(6,minmax(0,1fr))] gap-[3px]">
        <span />
        {HOUR_BLOCKS.map((b) => (
          <span key={b.short} className="pb-1 text-center font-mono text-[10px] text-ink-4">
            {b.short}
          </span>
        ))}
        {grid.map((row, wd) => (
          <div key={wd} className="contents">
            <span className="flex items-center text-[11px] font-medium text-ink-3">{WEEKDAYS[wd]}</span>
            {row.map((c, b) => (
              <button
                key={b}
                type="button"
                aria-label={`${WEEKDAYS[wd]} ${HOUR_BLOCKS[b].label}: ${c.rel === null ? "sem posts" : `${fmt.mult(c.rel)} a média, ${c.n} posts`}`}
                onPointerEnter={() => setHover({ wd, b })}
                onPointerLeave={() => setHover(null)}
                onFocus={() => setHover({ wd, b })}
                onBlur={() => setHover(null)}
                className="h-7 rounded-[6px] outline-offset-1 transition-transform hover:scale-[1.06] sm:h-8"
                style={{
                  background: fill(c),
                  border: c.rel === null ? "1px dashed var(--line-2)" : "none",
                }}
              />
            ))}
          </div>
        ))}
      </div>

      <div className="mt-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-[11px] text-ink-4">
          <span>menos</span>
          <span className="h-2 w-24 rounded-full bg-[linear-gradient(90deg,color-mix(in_oklab,var(--series-1)_10%,var(--surface-2)),var(--series-1))]" />
          <span>mais views</span>
        </div>
        <p className="min-h-[1.25rem] text-right text-[12px] text-ink-2">
          {hover && h
            ? h.rel === null
              ? `${WEEKDAYS[hover.wd]}, ${HOUR_BLOCKS[hover.b].label.toLowerCase()}: sem posts ainda`
              : `${WEEKDAYS[hover.wd]}, ${HOUR_BLOCKS[hover.b].label.toLowerCase()}: ${fmt.mult(h.rel)} · ${h.n} posts`
            : "Passe o mouse para ver detalhes"}
        </p>
      </div>
    </div>
  );
}
