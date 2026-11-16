"use client";

import { useState } from "react";
import { CAPTION_STYLES, CAPTION_TAGS, type CaptionStyle, type CaptionTag } from "@/engine/captions";
import { CAPTION_FONT_VARS } from "@/engine/captionFonts";
import { cn } from "@/lib/utils";

/** A CSS approximation of the canvas caption, good enough to choose a style. */
export function StyleSwatch({ style, sample = "Seu gancho aqui" }: { style: CaptionStyle; sample?: string }) {
  const words = (style.uppercase ? sample.toUpperCase() : sample).split(" ");
  const active = Math.min(1, words.length - 1);
  const fx = style.active.kind;
  const strokeW = style.stroke ? Math.max(1, style.stroke.width * 9) : 0;
  return (
    <span
      className="inline-flex flex-wrap items-center justify-center gap-x-[0.28em] gap-y-[0.12em] leading-[1.08]"
      style={{
        fontFamily: `var(${CAPTION_FONT_VARS[style.font]})`,
        fontWeight: style.weight,
        fontStyle: style.italic ? "italic" : undefined,
        letterSpacing: style.spacing ? `${style.spacing}em` : undefined,
        fontSize: ["bebas", "anton", "teko", "oswald", "bangers"].includes(style.font) ? "1.15em" : "1em",
        color: style.color,
        textShadow: style.glow
          ? `0 0 10px ${style.glow}, 0 0 2px ${style.glow}`
          : style.shadow
            ? `${(style.shadow.x ?? 0) * 20}px ${style.shadow.y * 20}px ${style.shadow.blur * 20}px ${style.shadow.color}`
            : undefined,
        WebkitTextStroke: strokeW ? `${strokeW}px ${style.stroke!.color}` : undefined,
        paintOrder: "stroke fill",
        background: style.block ? style.block.color : undefined,
        padding: style.block ? "0.1em 0.35em" : undefined,
        borderRadius: style.block ? `${style.block.radius}em` : undefined,
        transform: style.rotate ? `rotate(${style.rotate}deg)` : undefined,
      }}
    >
      {words.map((w, i) => {
        const on = i === active;
        const boxed = on && (fx === "box" || fx === "invert" || fx === "pill" || fx === "marker");
        const color = on
          ? fx === "color" || fx === "glow"
            ? style.active.color
            : boxed
              ? (style.active.text ?? "#000")
              : fx === "fill"
                ? style.active.color
                : undefined
          : style.dim && i > active
            ? style.dim
            : undefined;
        return (
          <span
            key={i}
            style={{
              color,
              background: boxed ? (fx === "pill" ? style.active.color : style.active.color) : fx === "gradient" && on ? `linear-gradient(90deg, ${style.active.color}, ${style.active.color2 ?? style.active.color})` : undefined,
              WebkitBackgroundClip: fx === "gradient" && on ? "text" : undefined,
              WebkitTextFillColor: fx === "gradient" && on ? "transparent" : undefined,
              WebkitTextStroke: boxed ? "0" : fx === "outline" && on ? `${Math.max(2, strokeW + 2)}px ${style.active.color}` : undefined,
              textShadow: fx === "glow" && on ? `0 0 12px ${style.active.color}` : undefined,
              padding: boxed ? "0 0.14em" : undefined,
              borderRadius: fx === "pill" ? "999px" : fx === "marker" ? "0.08em" : "0.15em",
              transform: on && style.active.scale > 1 ? `scale(${Math.min(1.15, style.active.scale)})` : fx === "marker" && on ? "rotate(-2deg)" : undefined,
              display: "inline-block",
              textDecoration: fx === "underline" && on ? `underline ${style.active.color} 0.12em` : undefined,
              textUnderlineOffset: "0.18em",
            }}
          >
            {w}
          </span>
        );
      })}
    </span>
  );
}

export function CaptionStylePicker({ value, onChange, compact = false }: { value: string; onChange: (id: string) => void; compact?: boolean }) {
  const [tag, setTag] = useState<"Todos" | CaptionTag>("Todos");
  const [all, setAll] = useState(false);
  const filtered = CAPTION_STYLES.filter((s) => tag === "Todos" || s.tag === tag);
  // a long grid is hard to scan on a phone: show a first batch (always including the chosen one)
  const cap = compact ? 10 : 16;
  const head = filtered.slice(0, cap);
  const chosen = filtered.find((s) => s.id === value);
  const list = all || filtered.length <= cap ? filtered : chosen && !head.includes(chosen) ? [...head.slice(0, cap - 1), chosen] : head;
  return (
    <div className="min-w-0">
      <div className="mb-3 flex flex-wrap gap-1.5">
        {(["Todos", ...CAPTION_TAGS] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => {
              setTag(t);
              setAll(false);
            }}
            aria-pressed={tag === t}
            className={cn("chip h-7 cursor-pointer px-2.5 text-[12px] transition-colors", tag === t ? "border-transparent bg-ink text-bg" : "hover:border-line-3")}
          >
            {t}
            {t === "Todos" && <span className="ml-1 font-mono text-[10px] opacity-60">{CAPTION_STYLES.length}</span>}
          </button>
        ))}
      </div>
      <div className={cn("grid gap-2", compact ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4")}>
        {list.map((s) => {
          const on = s.id === value;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => onChange(s.id)}
              className={cn(
                "group relative grid h-[78px] place-items-center overflow-hidden rounded-2xl border px-2 text-[15px] transition-all",
                on ? "border-accent ring-2 ring-accent/40" : "border-line hover:border-line-3",
              )}
              style={{ background: "radial-gradient(120% 120% at 30% 0%, #5a463a 0%, #2a211c 55%, #171210 100%)" }}
              aria-pressed={on}
              title={s.name}
            >
              <StyleSwatch style={s} sample={s.name} />
              {s.isNew && <span className="absolute left-1.5 top-1.5 rounded-full bg-accent px-1.5 text-[9px] font-bold uppercase text-accent-ink">novo</span>}
            </button>
          );
        })}
      </div>
      {!all && filtered.length > list.length && (
        <button type="button" onClick={() => setAll(true)} className="btn btn-soft btn-sm mt-2 w-full">
          Ver todos os {filtered.length} estilos
        </button>
      )}
    </div>
  );
}
