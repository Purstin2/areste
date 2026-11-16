"use client";

import { useState } from "react";
import { CAPTION_STYLES, type CaptionStyle } from "@/engine/captions";
import { CAPTION_FONT_VARS } from "@/engine/captionFonts";
import { cn } from "@/lib/utils";

const TAGS = ["Todos", "Destaque", "Clássico", "Divertido", "Story"] as const;

export function StyleSwatch({ style, sample = "Seu gancho aqui" }: { style: CaptionStyle; sample?: string }) {
  const words = (style.uppercase ? sample.toUpperCase() : sample).split(" ");
  const active = Math.min(1, words.length - 1);
  return (
    <span
      className="inline-flex flex-wrap justify-center gap-x-[0.28em] leading-[1.05]"
      style={{
        fontFamily: `var(${CAPTION_FONT_VARS[style.font]})`,
        fontWeight: style.weight,
        fontSize: style.font === "bebas" || style.font === "anton" ? "1.15em" : "1em",
        color: style.color,
        textShadow: style.shadow ? `0 ${style.shadow.y * 20}px ${style.shadow.blur * 20}px ${style.shadow.color}` : undefined,
        WebkitTextStroke: style.stroke ? `${Math.max(1, style.stroke.width * 9)}px ${style.stroke.color}` : undefined,
        paintOrder: "stroke fill",
        background: style.block ? style.block.color : undefined,
        padding: style.block ? "0.1em 0.35em" : undefined,
        borderRadius: style.block ? "0.3em" : undefined,
      }}
    >
      {words.map((w, i) => {
        const isActive = i === active;
        return (
          <span
            key={i}
            style={{
              color: isActive && style.active.kind === "color" ? style.active.color : isActive && style.active.kind === "box" ? style.active.text : style.dim && i > active ? style.dim : undefined,
              background: isActive && style.active.kind === "box" ? style.active.color : undefined,
              WebkitTextStroke: isActive && style.active.kind === "box" ? "0" : undefined,
              padding: isActive && style.active.kind === "box" ? "0 0.12em" : undefined,
              borderRadius: "0.15em",
              textDecoration: isActive && style.active.kind === "underline" ? `underline ${style.active.color} 0.12em` : undefined,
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
  const [tag, setTag] = useState<(typeof TAGS)[number]>("Todos");
  const list = CAPTION_STYLES.filter((s) => tag === "Todos" || s.tag === tag);
  return (
    <div>
      <div className="no-scrollbar -mx-1 mb-3 flex gap-1.5 overflow-x-auto px-1">
        {TAGS.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTag(t)}
            className={cn("chip shrink-0 cursor-pointer transition-colors", tag === t ? "border-transparent bg-ink text-bg" : "hover:border-line-3")}
          >
            {t}
          </button>
        ))}
      </div>
      <div className={cn("grid gap-2", compact ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-3")}>
        {list.map((s) => {
          const on = s.id === value;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => onChange(s.id)}
              className={cn(
                "group relative grid h-[76px] place-items-center overflow-hidden rounded-2xl border px-2 text-[15px] transition-all",
                on ? "border-accent ring-2 ring-accent/40" : "border-line hover:border-line-3",
              )}
              style={{ background: "radial-gradient(120% 120% at 30% 0%, #5a463a 0%, #2a211c 55%, #171210 100%)" }}
              aria-pressed={on}
            >
              <StyleSwatch style={s} sample={s.name} />
              {s.isNew && <span className="absolute left-1.5 top-1.5 rounded-full bg-accent px-1.5 text-[9px] font-bold uppercase text-accent-ink">novo</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
