"use client";

import { useMemo, useRef } from "react";
import { ClosedCaptioning, FilmStrip, MusicNotes, Shapes } from "@phosphor-icons/react";
import type { Scene } from "@/engine/compose";
import { TRACKS } from "@/engine/music";
import type { Clip, Project } from "@/engine/types";
import { useSize } from "@/components/charts/useSize";
import { cn, fmt } from "@/lib/utils";

// HyperFrames-style timeline: one row per kind (video, captions, graphics,
// audio). Captions live on a single track. Trim handles edit the clip edges.

const ROW = 34;
const LABEL_W = 92;

export function Timeline({
  project,
  clip,
  scene,
  tOut,
  onSeekSource,
  onTrim,
}: {
  project: Project;
  clip: Clip;
  scene: Scene | null;
  tOut: number;
  onSeekSource: (tSrc: number) => void;
  onTrim: (edge: "start" | "end", tSrc: number) => void;
}) {
  const [ref, { width }] = useSize<HTMLDivElement>();
  const drag = useRef<null | "start" | "end" | "seek">(null);

  const s0 = clip.start + clip.edits.trimStart;
  const e0 = clip.end + clip.edits.trimEnd;
  const winS = Math.max(0, s0 - 4);
  const winE = Math.min(project.file.duration, e0 + 4);
  const innerW = Math.max(0, width - LABEL_W - 12);
  const x = (t: number) => LABEL_W + ((t - winS) / (winE - winS || 1)) * innerW;
  const tAt = (px: number) => winS + ((px - LABEL_W) / (innerW || 1)) * (winE - winS);

  const playhead = scene ? scene.timeline.toSource(tOut) : s0;

  const bars = useMemo(() => {
    const out: { t: number; v: number }[] = [];
    const a = Math.floor(winS * 10);
    const b = Math.ceil(winE * 10);
    const step = Math.max(1, Math.round((b - a) / 220));
    for (let i = a; i < b; i += step) {
      const db = project.energy[i] ?? -70;
      out.push({ t: i / 10, v: Math.max(0.04, Math.min(1, (db + 62) / 50)) });
    }
    return out;
  }, [project.energy, winS, winE]);

  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    if (px < LABEL_W) return;
    const t = tAt(px);
    const near = (edge: number) => Math.abs(x(edge) - px) < 10;
    drag.current = near(s0) ? "start" : near(e0) ? "end" : "seek";
    e.currentTarget.setPointerCapture(e.pointerId);
    if (drag.current === "seek") onSeekSource(t);
  }
  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!drag.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const t = Math.max(winS, Math.min(winE, tAt(e.clientX - rect.left)));
    if (drag.current === "seek") onSeekSource(t);
    else onTrim(drag.current, t);
  }
  const onPointerUp = () => {
    drag.current = null;
  };

  const ticks = useMemo(() => {
    const span = winE - winS;
    const step = span > 120 ? 20 : span > 60 ? 10 : 5;
    const out: number[] = [];
    for (let t = Math.ceil(winS / step) * step; t <= winE; t += step) out.push(t);
    return out;
  }, [winS, winE]);

  const music = TRACKS.find((m) => m.id === clip.edits.music.track);
  const hookEnd = scene ? scene.timeline.toSource(Math.min(3.2, scene.timeline.duration)) : s0;
  const ctaStart = scene ? scene.timeline.toSource(Math.max(0, scene.timeline.duration - 2.8)) : e0;

  const rows = [
    { key: "video", label: "Vídeo", icon: FilmStrip },
    { key: "captions", label: "Legendas", icon: ClosedCaptioning },
    { key: "graphics", label: "Gráficos", icon: Shapes },
    { key: "audio", label: "Áudio", icon: MusicNotes },
  ];

  return (
    <div
      ref={ref}
      className="relative select-none touch-none"
      style={{ height: 22 + rows.length * (ROW + 6) + 8 }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      role="slider"
      aria-label="Linha do tempo"
      aria-valuemin={0}
      aria-valuemax={Math.round(scene?.timeline.duration ?? 0)}
      aria-valuenow={Math.round(tOut)}
    >
      {width > 0 && (
        <>
          {/* ruler */}
          <div className="absolute inset-x-0 top-0 h-5">
            {ticks.map((t) => (
              <span key={t} className="absolute top-0 -translate-x-1/2 font-mono text-[10px] text-ink-4" style={{ left: x(t) }}>
                {fmt.time(t)}
              </span>
            ))}
          </div>

          {rows.map((r, i) => {
            const Icon = r.icon;
            const top = 22 + i * (ROW + 6);
            return (
              <div key={r.key} className="absolute inset-x-0" style={{ top, height: ROW }}>
                <div className="absolute left-0 top-0 flex h-full w-[84px] items-center gap-1.5 rounded-lg bg-surface-2 px-2 text-[11px] font-medium text-ink-3">
                  <Icon className="size-3.5" /> {r.label}
                </div>
                <div className="absolute top-0 h-full rounded-lg bg-surface-2/50" style={{ left: LABEL_W, right: 12 }} />

                {r.key === "video" && (
                  <>
                    {/* the clip span, hatched: anything not covered by a kept block is cut */}
                    <div
                      className="absolute top-0 h-full rounded-md"
                      style={{
                        left: x(s0),
                        width: x(e0) - x(s0),
                        backgroundImage: "repeating-linear-gradient(135deg, transparent 0 5px, color-mix(in oklab, var(--text) 12%, transparent) 5px 7px)",
                      }}
                    />
                    {scene?.timeline.ranges.map((k, j) => (
                      <div
                        key={j}
                        className="absolute top-0 h-full rounded-md bg-[color-mix(in_oklab,var(--accent)_38%,var(--surface-3))] ring-1 ring-inset ring-accent/50"
                        style={{ left: x(k.s), width: Math.max(2, x(k.e) - x(k.s)) }}
                      />
                    ))}
                  </>
                )}

                {r.key === "captions" &&
                  scene?.pages.map((p, j) => (
                    <div
                      key={j}
                      className="absolute top-1 bottom-1 overflow-hidden rounded-[5px] bg-butter/85 px-1 text-[10px] font-semibold leading-[26px] text-[#120d07]"
                      style={{ left: x(p.s), width: Math.max(3, x(p.e) - x(p.s) - 1) }}
                      title={p.words.map((w) => w.text).join(" ")}
                    >
                      {p.words.map((w) => w.text).join(" ")}
                    </div>
                  ))}

                {r.key === "graphics" && (
                  <>
                    {clip.edits.showHookTitle && (
                      <div className="absolute top-1 bottom-1 truncate rounded-[5px] bg-lilac/80 px-1.5 text-[10px] font-semibold leading-[26px] text-[#140d2b]" style={{ left: x(s0), width: Math.max(4, x(hookEnd) - x(s0)) }}>
                        Gancho
                      </div>
                    )}
                    {clip.edits.cta.enabled && (
                      <div className="absolute top-1 bottom-1 truncate rounded-[5px] bg-mint/80 px-1.5 text-[10px] font-semibold leading-[26px] text-[#062b1d]" style={{ left: x(ctaStart), width: Math.max(4, x(e0) - x(ctaStart)) }}>
                        CTA
                      </div>
                    )}
                  </>
                )}

                {r.key === "audio" && (
                  <>
                    <div className="absolute inset-y-1 flex items-center gap-px" style={{ left: LABEL_W, right: 12 }}>
                      {bars.map((b, j) => (
                        <span
                          key={j}
                          className={cn("flex-1 rounded-full", b.t >= s0 && b.t <= e0 ? "bg-ink-3" : "bg-line-3")}
                          style={{ height: `${b.v * 100}%` }}
                        />
                      ))}
                    </div>
                    {music && (
                      <div className="absolute bottom-0.5 h-2 rounded-full bg-accent/70" style={{ left: x(s0), width: x(e0) - x(s0) }} title={music.name} />
                    )}
                  </>
                )}
              </div>
            );
          })}

          {/* outside the clip */}
          <div className="pointer-events-none absolute bottom-0 top-5 bg-bg/55" style={{ left: LABEL_W, width: Math.max(0, x(s0) - LABEL_W) }} />
          <div className="pointer-events-none absolute bottom-0 top-5 bg-bg/55" style={{ left: x(e0), right: 12 }} />

          {/* trim handles */}
          {(["start", "end"] as const).map((edge) => (
            <div
              key={edge}
              className="absolute top-5 bottom-0 w-3 -translate-x-1/2 cursor-ew-resize"
              style={{ left: x(edge === "start" ? s0 : e0) }}
              aria-hidden="true"
            >
              <div className="mx-auto h-full w-[4px] rounded-full bg-butter shadow-[0_0_0_2px_var(--bg)]" />
            </div>
          ))}

          {/* playhead */}
          <div className="pointer-events-none absolute bottom-0 top-0 w-px bg-ink" style={{ left: x(playhead) }}>
            <span className="absolute -top-0.5 left-1/2 size-2.5 -translate-x-1/2 rotate-45 rounded-[2px] bg-ink" />
          </div>
        </>
      )}
    </div>
  );
}
