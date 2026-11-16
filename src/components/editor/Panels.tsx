"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowCounterClockwise, Pause, Play, Sparkle } from "@phosphor-icons/react";
import { BACKGROUNDS } from "@/engine/backgrounds";
import { styleById } from "@/engine/captions";
import type { Scene } from "@/engine/compose";
import { musicPreviewUrl, TRACKS } from "@/engine/music";
import type { ClipEdits, Clip, Format, Project } from "@/engine/types";
import { cn, fmt } from "@/lib/utils";
import { CaptionStylePicker } from "./CaptionStylePicker";

type SetEdits = (patch: Partial<ClipEdits>) => void;

function Section({ title, children, hint }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="border-b border-line px-4 py-5 last:border-b-0">
      <h3 className="text-[13px] font-semibold text-ink">{title}</h3>
      {hint && <p className="mt-0.5 text-xs text-ink-4">{hint}</p>}
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" onClick={() => onChange(!on)} className="flex w-full items-center justify-between gap-3 py-1.5 text-left text-sm text-ink-2" aria-pressed={on}>
      {label}
      <span className="toggle" data-on={on} />
    </button>
  );
}

function Slider({ label, value, min, max, step, onChange, format }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; format: (v: number) => string }) {
  return (
    <label className="block py-1.5">
      <span className="mb-2 flex justify-between text-sm text-ink-2">
        {label} <span className="font-mono text-xs text-ink-3">{format(value)}</span>
      </span>
      <input type="range" className="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}

function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { id: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="grid gap-1 rounded-xl bg-surface-2 p-1" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0,1fr))` }}>
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          onClick={() => onChange(o.id)}
          className={cn("rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors", value === o.id ? "bg-surface text-ink shadow-sm ring-1 ring-line-2" : "text-ink-3 hover:text-ink")}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function StylePanel({ edits, set }: { edits: ClipEdits; set: SetEdits }) {
  const style = styleById(edits.captionStyle);
  return (
    <>
      <Section title="Estilo da legenda" hint="A palavra falada acende no ritmo da voz">
        <CaptionStylePicker value={edits.captionStyle} onChange={(id) => set({ captionStyle: id, wordsPerPage: styleById(id).words })} compact />
      </Section>
      <Section title="Ajustes">
        <Slider label="Tamanho" value={edits.captionScale} min={0.6} max={1.5} step={0.05} onChange={(v) => set({ captionScale: v })} format={(v) => `${Math.round(v * 100)}%`} />
        <Slider label="Posição vertical" value={edits.captionY} min={0.12} max={0.92} step={0.01} onChange={(v) => set({ captionY: v })} format={(v) => `${Math.round(v * 100)}%`} />
        <Slider label="Palavras por vez" value={edits.wordsPerPage} min={1} max={7} step={1} onChange={(v) => set({ wordsPerPage: v })} format={(v) => String(v)} />
        <Toggle on={edits.uppercase && style.uppercase} onChange={(v) => set({ uppercase: v })} label="Caixa alta" />
        <Toggle on={edits.emojis} onChange={(v) => set({ emojis: v })} label="Emojis automáticos" />
      </Section>
    </>
  );
}

export function CaptionsPanel({ project, clip, scene, set, onSeekSource }: { project: Project; clip: Clip; scene: Scene | null; set: SetEdits; onSeekSource: (t: number) => void }) {
  const [editing, setEditing] = useState<number | null>(null);
  const hidden = new Set(clip.edits.hiddenWords);
  const fillers = new Set(project.settings.removeFillers ? project.fillers : []);
  const s0 = clip.start + clip.edits.trimStart;
  const e0 = clip.end + clip.edits.trimEnd;
  const words = project.words.map((w, i) => ({ ...w, i })).filter((w) => w.e >= s0 && w.s <= e0);

  if (!project.words.length)
    return (
      <Section title="Legendas">
        <p className="text-sm text-ink-3">Este projeto foi processado sem transcrição. Configure a chave da Groq e gere um novo projeto para ter legendas palavra por palavra.</p>
      </Section>
    );

  return (
    <Section title="Texto da legenda" hint="Clique numa palavra para corrigir. Duplo clique para esconder.">
      <div className="flex flex-wrap gap-1 leading-relaxed">
        {words.map((w) => {
          const text = clip.edits.wordEdits[w.i] ?? w.w;
          const isHidden = hidden.has(w.i);
          const isFiller = fillers.has(w.i);
          return editing === w.i ? (
            <input
              key={w.i}
              autoFocus
              defaultValue={text}
              className="input h-7 w-auto min-w-[3ch] rounded-md px-1.5 text-sm"
              style={{ width: `${Math.max(3, text.length + 1)}ch` }}
              onBlur={(e) => {
                const v = e.target.value.trim();
                set({ wordEdits: { ...clip.edits.wordEdits, [w.i]: v || w.w } });
                setEditing(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") (e.target as HTMLInputElement).blur();
                if (e.key === "Escape") setEditing(null);
              }}
            />
          ) : (
            <button
              key={w.i}
              type="button"
              onClick={() => {
                onSeekSource(w.s);
                setEditing(w.i);
              }}
              onDoubleClick={() => {
                const next = new Set(hidden);
                if (next.has(w.i)) next.delete(w.i);
                else next.add(w.i);
                set({ hiddenWords: [...next] });
                setEditing(null);
              }}
              className={cn(
                "rounded-md px-1 py-0.5 text-sm transition-colors hover:bg-surface-3",
                isHidden && "text-ink-4 line-through",
                isFiller && "text-ink-4 line-through decoration-butter",
                clip.edits.wordEdits[w.i] && "text-butter",
              )}
              title={isFiller ? "vício de linguagem — será cortado" : fmt.timecode(w.s)}
            >
              {text}
            </button>
          );
        })}
      </div>
      {scene && <p className="mt-4 text-xs text-ink-4">{scene.pages.length} blocos de legenda · {fmt.time(scene.timeline.duration)} de corte final</p>}
    </Section>
  );
}

const FORMATS: { id: Format; label: string }[] = [
  { id: "9:16", label: "9:16" },
  { id: "1:1", label: "1:1" },
  { id: "4:5", label: "4:5" },
  { id: "16:9", label: "16:9" },
];

export function FramePanel({ edits, set, hasFaces }: { edits: ClipEdits; set: SetEdits; hasFaces: boolean }) {
  return (
    <>
      <Section title="Formato">
        <Segmented value={edits.format} options={FORMATS} onChange={(v) => set({ format: v, captionY: v === "16:9" ? 0.8 : edits.captionY })} />
      </Section>
      <Section title="Layout" hint="Como o vídeo horizontal ocupa a tela vertical">
        <Segmented
          value={edits.layout}
          options={[
            { id: "fill", label: "Preencher" },
            { id: "blur", label: "Desfocado" },
            { id: "split", label: "Dividido" },
          ]}
          onChange={(v) => set({ layout: v, captionY: v === "split" ? 0.5 : edits.captionY === 0.5 ? 0.68 : edits.captionY })}
        />
        {edits.layout === "split" && (
          <div className="mt-3">
            <p className="mb-2 text-xs font-semibold text-ink-3">Fundo da metade de baixo · livre de direitos</p>
            <div className="grid grid-cols-2 gap-1.5">
              {BACKGROUNDS.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => set({ background: b.id })}
                  className={cn("rounded-xl border px-3 py-2 text-left text-[13px] font-medium transition-colors", (edits.background ?? "blur") === b.id ? "border-accent bg-accent-soft" : "border-line hover:border-line-3")}
                >
                  {b.name}
                </button>
              ))}
            </div>
          </div>
        )}
      </Section>
      <Section title="Enquadramento" hint={hasFaces ? "Rosto detectado — a câmera segue você" : "Nenhum rosto detectado neste trecho"}>
        <Segmented
          value={edits.reframe}
          options={[
            { id: "auto", label: "Seguir rosto" },
            { id: "center", label: "Centro" },
            { id: "manual", label: "Manual" },
          ]}
          onChange={(v) => set({ reframe: v })}
        />
        {edits.reframe === "manual" && (
          <Slider label="Posição horizontal" value={edits.manualX} min={0} max={1} step={0.01} onChange={(v) => set({ manualX: v })} format={(v) => `${Math.round(v * 100)}%`} />
        )}
        <div className="mt-2">
          <Toggle on={edits.zoomPunch} onChange={(v) => set({ zoomPunch: v })} label="Zoom dinâmico a cada frase" />
          <Toggle on={edits.progressBar} onChange={(v) => set({ progressBar: v })} label="Barra de progresso" />
        </div>
      </Section>
    </>
  );
}

const CTA_PRESETS = ["Siga para mais dicas", "Comente “EU QUERO”", "Salve para não esquecer", "Link na bio", "Inscreva-se no canal", "Manda para um amigo"];

function variations(clip: Clip, project: Project) {
  const base = clip.title.replace(/[.…]+$/, "");
  const firstWords = project.words.filter((w) => w.s >= clip.start && w.s <= clip.start + 12).map((w) => w.w).join(" ");
  const out = new Set<string>([clip.title]);
  if (!/\?$/.test(base)) out.add(`Você sabia? ${base}`);
  out.add(`Ninguém te conta isso: ${base.charAt(0).toLowerCase()}${base.slice(1)}`);
  out.add(`${base.toUpperCase()}`);
  if (firstWords) out.add(firstWords.length > 70 ? `${firstWords.slice(0, 67)}…` : firstWords);
  return [...out].slice(0, 5);
}

export function HookPanel({ project, clip, set, aiEnabled = false }: { project: Project; clip: Clip; set: SetEdits; aiEnabled?: boolean }) {
  const e = clip.edits;
  const [aiTitles, setAiTitles] = useState<string[]>([]);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const ideas = useMemo(() => [...aiTitles, ...variations(clip, project)].filter((t, i, a) => a.indexOf(t) === i).slice(0, 8), [clip, project, aiTitles]);

  async function generate() {
    setAiLoading(true);
    setAiError(null);
    const text = project.words
      .filter((w) => w.s >= clip.start + e.trimStart && w.e <= clip.end + e.trimEnd)
      .map((w) => w.w)
      .join(" ");
    const r = await fetch("/api/ai/copy", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ title: clip.title, text }) });
    const data = (await r.json().catch(() => ({}))) as { titles?: string[]; error?: string };
    setAiLoading(false);
    if (!r.ok || !data.titles) return setAiError(data.error ?? "A IA não respondeu.");
    setAiTitles(data.titles);
  }
  return (
    <>
      <Section title="Gancho na tela" hint="Título grande nos 3 primeiros segundos — o que para o scroll">
        <Toggle on={e.showHookTitle} onChange={(v) => set({ showHookTitle: v })} label="Mostrar gancho" />
        <textarea value={e.hookTitle} onChange={(ev) => set({ hookTitle: ev.target.value })} rows={3} className="input mt-2 h-auto resize-none py-2.5 text-sm" />
        <div className="mb-2 mt-4 flex items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-ink-3">
            <Sparkle weight="fill" className="size-3.5 text-butter" /> Variações para testar
          </p>
          {aiEnabled && (
            <button type="button" onClick={generate} disabled={aiLoading} className="btn btn-soft btn-sm h-7 px-2.5 text-xs">
              {aiLoading ? "Gerando…" : "Gerar com IA"}
            </button>
          )}
        </div>
        {aiError && <p className="mb-2 text-xs text-danger">{aiError}</p>}
        <div className="space-y-1.5">
          {ideas.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => set({ hookTitle: t, showHookTitle: true })}
              className={cn("w-full rounded-xl border px-3 py-2 text-left text-[13px] transition-colors", t === e.hookTitle ? "border-accent bg-accent-soft" : "border-line hover:border-line-3")}
            >
              {t}
            </button>
          ))}
        </div>
      </Section>
      <Section title="Chamada para ação (CTA)" hint="Aparece no final do corte">
        <Toggle on={e.cta.enabled} onChange={(v) => set({ cta: { ...e.cta, enabled: v } })} label="Mostrar CTA" />
        <input value={e.cta.text} onChange={(ev) => set({ cta: { ...e.cta, text: ev.target.value } })} className="input mt-2 text-sm" />
        <div className="mt-2 flex flex-wrap gap-1.5">
          {CTA_PRESETS.map((p) => (
            <button key={p} type="button" onClick={() => set({ cta: { ...e.cta, text: p, enabled: true } })} className="chip cursor-pointer hover:border-line-3">
              {p}
            </button>
          ))}
        </div>
        <div className="mt-3">
          <Segmented
            value={e.cta.style}
            options={[
              { id: "pill", label: "Seguir" },
              { id: "card", label: "Cartão" },
              { id: "arrow", label: "Seta" },
            ]}
            onChange={(v) => set({ cta: { ...e.cta, style: v } })}
          />
        </div>
      </Section>
    </>
  );
}

export function AudioPanel({ clip, set, duration }: { clip: Clip; set: SetEdits; duration: number }) {
  const e = clip.edits;
  const [previewing, setPreviewing] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => () => audioRef.current?.pause(), []);

  async function preview(id: string) {
    audioRef.current?.pause();
    if (previewing === id) {
      setPreviewing(null);
      return;
    }
    setPreviewing(id);
    const url = await musicPreviewUrl(id, 20);
    const a = new Audio(url);
    a.volume = 0.6;
    audioRef.current = a;
    a.onended = () => setPreviewing(null);
    void a.play();
  }

  return (
    <>
      <Section title="Cortes dinâmicos" hint="Remove as pausas para um ritmo de vídeo viral">
        <Toggle on={e.removeSilence} onChange={(v) => set({ removeSilence: v })} label="Cortar silêncios" />
        {e.removeSilence && (
          <Slider label="Cortar pausas maiores que" value={e.minSilence} min={0.2} max={1.5} step={0.05} onChange={(v) => set({ minSilence: v })} format={(v) => `${v.toFixed(2)} s`} />
        )}
      </Section>
      <Section title="Trilha de fundo" hint="Geradas pelo Clipo — livres de direitos autorais">
        <div className="space-y-1.5">
          <button
            type="button"
            onClick={() => set({ music: { ...e.music, track: null } })}
            className={cn("flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-sm", !e.music.track ? "border-accent bg-accent-soft" : "border-line hover:border-line-3")}
          >
            Sem música
          </button>
          {TRACKS.map((t) => (
            <div key={t.id} className={cn("flex items-center gap-2 rounded-xl border px-2 py-1.5", e.music.track === t.id ? "border-accent bg-accent-soft" : "border-line")}>
              <button type="button" onClick={() => preview(t.id)} className="btn btn-soft btn-icon btn-sm shrink-0" aria-label={`Ouvir ${t.name}`}>
                {previewing === t.id ? <Pause weight="fill" className="size-4" /> : <Play weight="fill" className="size-4" />}
              </button>
              <button type="button" onClick={() => set({ music: { ...e.music, track: t.id } })} className="min-w-0 flex-1 text-left">
                <span className="block text-sm font-semibold">{t.name}</span>
                <span className="block text-[11px] text-ink-4">
                  {t.mood} · {t.bpm} bpm
                </span>
              </button>
            </div>
          ))}
        </div>
        {e.music.track && (
          <div className="mt-3">
            <Slider label="Volume da música" value={e.music.volume} min={0.02} max={0.6} step={0.01} onChange={(v) => set({ music: { ...e.music, volume: v } })} format={(v) => `${Math.round(v * 100)}%`} />
            <Toggle on={e.music.duck} onChange={(v) => set({ music: { ...e.music, duck: v } })} label="Abaixar quando você fala" />
          </div>
        )}
        <p className="mt-3 text-[11px] text-ink-4">Corte final: {fmt.time(duration)}</p>
      </Section>
    </>
  );
}

export function TrimPanel({ clip, set }: { clip: Clip; set: SetEdits }) {
  const e = clip.edits;
  const nudge = (edge: "trimStart" | "trimEnd", d: number) => set({ [edge]: Math.round((e[edge] + d) * 100) / 100 } as Partial<ClipEdits>);
  return (
    <Section title="Início e fim" hint="Ajuste fino — ou arraste as alças amarelas na linha do tempo">
      {(["trimStart", "trimEnd"] as const).map((k) => (
        <div key={k} className="flex items-center justify-between py-2">
          <span className="text-sm text-ink-2">{k === "trimStart" ? "Início" : "Fim"}</span>
          <div className="flex items-center gap-1.5">
            <button type="button" className="btn btn-soft btn-sm" onClick={() => nudge(k, -0.5)}>
              −0,5s
            </button>
            <span className="w-16 text-center font-mono text-xs text-ink-3">{fmt.timecode((k === "trimStart" ? clip.start : clip.end) + e[k])}</span>
            <button type="button" className="btn btn-soft btn-sm" onClick={() => nudge(k, 0.5)}>
              +0,5s
            </button>
          </div>
        </div>
      ))}
      <button type="button" onClick={() => set({ trimStart: 0, trimEnd: 0 })} className="btn btn-ghost btn-sm mt-2">
        <ArrowCounterClockwise className="size-4" /> Restaurar sugestão do Clipo
      </button>
    </Section>
  );
}
