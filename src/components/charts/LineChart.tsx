"use client";

import { useMemo, useState } from "react";
import { fmt } from "@/lib/utils";
import { niceTicks, useSize } from "./useSize";

export type Series = { key: string; label: string; color: string; values: number[] };

const PAD = { top: 16, right: 92, bottom: 28, left: 48 };

export function LineChart({
  series,
  dates,
  height = 280,
  format = fmt.compact,
  ariaLabel,
}: {
  series: Series[];
  dates: string[];
  height?: number;
  format?: (v: number) => string;
  ariaLabel: string;
}) {
  const [ref, { width }] = useSize<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const [hidden, setHidden] = useState<Set<string>>(new Set());

  const visible = series.filter((s) => !hidden.has(s.key));
  const n = dates.length;
  const innerW = Math.max(0, width - PAD.left - PAD.right);
  const innerH = height - PAD.top - PAD.bottom;

  const { ticks, lo, hi } = useMemo(() => {
    const all = visible.flatMap((s) => s.values);
    return niceTicks(Math.min(0, ...all), Math.max(1, ...all), 4);
  }, [visible]);

  const x = (i: number) => PAD.left + (n <= 1 ? 0 : (i / (n - 1)) * innerW);
  const y = (v: number) => PAD.top + innerH - ((v - lo) / (hi - lo || 1)) * innerH;

  const paths = visible.map((s) => {
    const d = s.values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("");
    const area = `${d}L${x(n - 1).toFixed(1)},${y(lo).toFixed(1)}L${x(0).toFixed(1)},${y(lo).toFixed(1)}Z`;
    return { ...s, d, area };
  });

  // end labels, nudged apart so they never collide
  const ends = paths
    .map((p) => ({ key: p.key, label: p.label, color: p.color, value: p.values[n - 1], y: y(p.values[n - 1]) }))
    .sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 30) ends[i].y = ends[i - 1].y + 30;

  const xTicks = n > 1 ? [0, Math.round((n - 1) / 3), Math.round(((n - 1) * 2) / 3), n - 1] : [0];

  function onMove(e: React.PointerEvent<SVGRectElement>) {
    const rect = (e.currentTarget as SVGRectElement).getBoundingClientRect();
    const px = e.clientX - rect.left;
    const i = Math.round((px / rect.width) * (n - 1));
    setHover(Math.max(0, Math.min(n - 1, i)));
  }

  const dateLabel = (iso: string, long = false) =>
    new Date(`${iso}T12:00:00`).toLocaleDateString("pt-BR", long ? { day: "2-digit", month: "long" } : { day: "2-digit", month: "short" }).replace(".", "");

  return (
    <div className="w-full">
      {/* legend (always present for 2+ series); also toggles visibility */}
      <div className="mb-3 flex flex-wrap gap-x-4 gap-y-2">
        {series.map((s) => {
          const off = hidden.has(s.key);
          return (
            <button
              key={s.key}
              type="button"
              onClick={() =>
                setHidden((h) => {
                  const next = new Set(h);
                  if (next.has(s.key)) next.delete(s.key);
                  else if (series.length - next.size > 1) next.add(s.key);
                  return next;
                })
              }
              className="flex items-center gap-2 text-[13px] font-medium text-ink-2 transition-opacity"
              style={{ opacity: off ? 0.4 : 1 }}
              aria-pressed={!off}
            >
              <span className="h-[3px] w-4 rounded-full" style={{ background: s.color }} />
              {s.label}
            </button>
          );
        })}
      </div>

      <div ref={ref} className="relative w-full" style={{ height }}>
        {width > 0 && (
          <svg width={width} height={height} role="img" aria-label={ariaLabel} className="overflow-visible">
            {ticks.map((t) => (
              <g key={t}>
                <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} stroke="var(--chart-grid)" strokeWidth={1} />
                <text x={PAD.left - 10} y={y(t)} dy="0.32em" textAnchor="end" className="fill-[var(--chart-axis)] font-mono text-[10.5px]">
                  {format(t)}
                </text>
              </g>
            ))}
            {xTicks.map((i) => (
              <text key={i} x={x(i)} y={height - 8} textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"} className="fill-[var(--chart-axis)] font-mono text-[10.5px]">
                {dateLabel(dates[i])}
              </text>
            ))}

            {paths.map((p) => (
              <path key={`${p.key}-a`} d={p.area} fill={p.color} opacity={0.08} />
            ))}
            {paths.map((p) => (
              <path
                key={p.key}
                d={p.d}
                fill="none"
                stroke={p.color}
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
                pathLength={1}
                style={{ strokeDasharray: 1, strokeDashoffset: 0, animation: "draw 1.1s var(--ease-spring) both" }}
              />
            ))}

            {/* end dots + direct labels */}
            {paths.map((p) => (
              <circle key={`${p.key}-e`} cx={x(n - 1)} cy={y(p.values[n - 1])} r={4} fill={p.color} stroke="var(--surface)" strokeWidth={2} />
            ))}
            {ends.map((e) => (
              <g key={`${e.key}-l`} transform={`translate(${x(n - 1) + 12},${e.y})`}>
                <text dy="-0.15em" className="fill-[var(--text)] text-[12px] font-semibold tabular">
                  {format(e.value)}
                </text>
                <text dy="1.1em" className="fill-[var(--text-3)] text-[10.5px]">
                  {e.label}
                </text>
              </g>
            ))}

            {hover !== null && (
              <g pointerEvents="none">
                <line x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={PAD.top + innerH} stroke="var(--line-3)" strokeWidth={1} />
                {paths.map((p) => (
                  <circle key={p.key} cx={x(hover)} cy={y(p.values[hover])} r={4.5} fill={p.color} stroke="var(--surface)" strokeWidth={2} />
                ))}
              </g>
            )}

            <rect
              x={PAD.left}
              y={PAD.top}
              width={innerW}
              height={innerH}
              fill="transparent"
              onPointerMove={onMove}
              onPointerDown={onMove}
              onPointerLeave={() => setHover(null)}
              style={{ touchAction: "pan-y" }}
            />
          </svg>
        )}

        {hover !== null && width > 0 && (
          <div
            className="pointer-events-none absolute top-2 z-10 min-w-[170px] rounded-xl border border-line-2 bg-surface-2/95 p-3 shadow-[var(--shadow-md)] backdrop-blur-md"
            style={{
              left: Math.min(Math.max(x(hover) + 14, 0), width - 190),
            }}
          >
            <p className="mb-2 font-mono text-[11px] text-ink-3">{dateLabel(dates[hover], true)}</p>
            {[...paths]
              .sort((a, b) => b.values[hover] - a.values[hover])
              .map((p) => (
                <div key={p.key} className="flex items-center justify-between gap-4 py-0.5 text-[13px]">
                  <span className="flex items-center gap-2 text-ink-2">
                    <span className="size-2 rounded-full" style={{ background: p.color }} />
                    {p.label}
                  </span>
                  <span className="font-semibold tabular text-ink">{format(p.values[hover])}</span>
                </div>
              ))}
          </div>
        )}
      </div>
    </div>
  );
}
