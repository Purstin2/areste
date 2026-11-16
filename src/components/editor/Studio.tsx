"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowClockwise,
  ArrowCounterClockwise,
  ArrowLeft,
  Check,
  ClosedCaptioning,
  CropIcon,
  DeviceMobile,
  Export,
  FrameCorners,
  MusicNotes,
  Pause,
  Play,
  Scissors,
  SpeakerHigh,
  SpeakerSlash,
  TextAa,
  Lightning,
} from "@phosphor-icons/react";
import { useSize } from "@/components/charts/useSize";
import { useProject } from "@/components/projects/useProjects";
import { useToast } from "@/components/ui/Toast";
import { captionFontClass } from "@/engine/captionFonts";
import type { CaptionFont } from "@/engine/captions";
import { outputSize, resolveFonts } from "@/engine/compose";
import { musicPreviewUrl } from "@/engine/music";
import type { Clip, ClipEdits } from "@/engine/types";
import { cn, fmt } from "@/lib/utils";
import { ExportDialog } from "./ExportDialog";
import { AudioPanel, CaptionsPanel, FramePanel, HookPanel, StylePanel, TrimPanel } from "./Panels";
import { Timeline } from "./Timeline";
import { useClipPlayer } from "./useClipPlayer";

const TABS = [
  { id: "style", label: "Estilo", icon: TextAa },
  { id: "captions", label: "Legendas", icon: ClosedCaptioning },
  { id: "frame", label: "Enquadrar", icon: CropIcon },
  { id: "hook", label: "Gancho", icon: Lightning },
  { id: "audio", label: "Áudio", icon: MusicNotes },
  { id: "trim", label: "Corte", icon: Scissors },
] as const;
type Tab = (typeof TABS)[number]["id"];

export function Studio({ projectId, clipId }: { projectId: string; clipId: string }) {
  const { project, fileUrl, updateClip } = useProject(projectId);
  const clip = project?.clips.find((c) => c.id === clipId);
  const rootRef = useRef<HTMLDivElement>(null);
  const [fonts, setFonts] = useState<Record<CaptionFont, string> | null>(null);

  useEffect(() => {
    if (!rootRef.current) return;
    const el = rootRef.current;
    // next/font variables are ready once the stylesheet is applied
    const t = setTimeout(() => setFonts(resolveFonts(el)), 0);
    return () => clearTimeout(t);
  }, [project?.id]);

  if (project === undefined) return <StudioSkeleton />;
  if (!project || !clip)
    return (
      <div className="grid min-h-dvh place-items-center p-6 text-center">
        <div>
          <h1 className="text-2xl font-bold">Corte não encontrado</h1>
          <Link href="/projetos" className="btn btn-primary mt-5">
            Voltar aos projetos
          </Link>
        </div>
      </div>
    );

  return (
    <div ref={rootRef} className={cn("min-h-dvh", captionFontClass)}>
      <StudioInner project={project} clip={clip} fileUrl={fileUrl} fonts={fonts} updateClip={updateClip} />
    </div>
  );
}

function StudioSkeleton() {
  return (
    <div className="grid min-h-dvh grid-rows-[56px_1fr_200px] gap-3 p-3">
      <div className="skeleton rounded-2xl" />
      <div className="skeleton rounded-2xl" />
      <div className="skeleton rounded-2xl" />
    </div>
  );
}

function StudioInner({
  project,
  clip,
  fileUrl,
  fonts,
  updateClip,
}: {
  project: NonNullable<ReturnType<typeof useProject>["project"]>;
  clip: Clip;
  fileUrl: string | null;
  fonts: Record<CaptionFont, string> | null;
  updateClip: ReturnType<typeof useProject>["updateClip"];
}) {
  const toast = useToast();
  const search = useSearchParams();
  const [tab, setTab] = useState<Tab>("style");
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  const [safe, setSafe] = useState(false);
  const [uiOverlay, setUiOverlay] = useState(false);
  const [muted, setMuted] = useState(false);
  const [exportOpen, setExportOpen] = useState(search.get("exportar") === "1");
  const [saved, setSaved] = useState(true);
  const [aiEnabled, setAiEnabled] = useState(false);
  useEffect(() => {
    fetch("/api/config")
      .then((r) => (r.ok ? r.json() : null))
      .then((c: { claude?: boolean } | null) => setAiEnabled(!!c?.claude))
      .catch(() => {});
  }, []);
  const undo = useRef<ClipEdits[]>([]);
  const redo = useRef<ClipEdits[]>([]);
  const [, force] = useState(0);

  const [boxRef, box] = useSize<HTMLDivElement>();
  const out = outputSize(clip.edits.format, 1920);
  const aspect = out.width / out.height;
  const dispH = Math.max(120, Math.min(box.height - 8, (box.width - 8) / aspect));
  const dispW = dispH * aspect;
  const dpr = typeof window !== "undefined" ? Math.min(2, window.devicePixelRatio || 1) : 1;
  const renderW = Math.round(Math.min(out.width, dispW * dpr));
  const renderH = Math.round(renderW / aspect);

  const player = useClipPlayer({ project, clip, fileUrl, canvas, width: renderW, height: renderH, fonts, muted: false });
  const { playing, tOut, duration, scene, toggle, seekOut, video } = player;

  useEffect(() => {
    if (video.current) video.current.muted = muted;
  }, [muted, video]);

  // ---------- edits with undo/redo ----------
  const set = useCallback(
    (patch: Partial<ClipEdits>) => {
      undo.current.push(structuredClone(clip.edits));
      if (undo.current.length > 80) undo.current.shift();
      redo.current = [];
      setSaved(false);
      updateClip(clip.id, (c) => {
        c.edits = { ...c.edits, ...patch };
      });
      window.setTimeout(() => setSaved(true), 450);
      force((n) => n + 1);
    },
    [clip.edits, clip.id, updateClip],
  );

  const doUndo = useCallback(() => {
    const prev = undo.current.pop();
    if (!prev) return;
    redo.current.push(structuredClone(clip.edits));
    updateClip(clip.id, (c) => void (c.edits = prev));
    force((n) => n + 1);
  }, [clip.edits, clip.id, updateClip]);
  const doRedo = useCallback(() => {
    const next = redo.current.pop();
    if (!next) return;
    undo.current.push(structuredClone(clip.edits));
    updateClip(clip.id, (c) => void (c.edits = next));
    force((n) => n + 1);
  }, [clip.edits, clip.id, updateClip]);

  // ---------- keyboard ----------
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable) return;
      if (e.code === "Space") {
        e.preventDefault();
        toggle();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) doRedo();
        else doUndo();
      } else if (e.key === "ArrowRight") seekOut(Math.min(duration, tOut + 1));
      else if (e.key === "ArrowLeft") seekOut(Math.max(0, tOut - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggle, doUndo, doRedo, seekOut, tOut, duration]);

  // ---------- music preview, synced to the player ----------
  const musicRef = useRef<HTMLAudioElement | null>(null);
  useEffect(() => {
    const id = clip.edits.music.track;
    musicRef.current?.pause();
    musicRef.current = null;
    if (!id) return;
    let alive = true;
    let url = "";
    musicPreviewUrl(id, duration + 1).then((u) => {
      if (!alive) return URL.revokeObjectURL(u);
      url = u;
      const a = new Audio(u);
      a.loop = true;
      musicRef.current = a;
    });
    return () => {
      alive = false;
      musicRef.current?.pause();
      if (url) URL.revokeObjectURL(url);
    };
  }, [clip.edits.music.track, duration]);

  useEffect(() => {
    const a = musicRef.current;
    if (!a) return;
    if (playing && !muted) {
      if (Math.abs(a.currentTime - tOut) > 0.35) a.currentTime = tOut % Math.max(1, a.duration || duration);
      if (a.paused) void a.play().catch(() => {});
      const speaking = scene?.pages.some((p) => p.words.some((w) => {
        const o = scene.timeline.toOutput(w.s);
        const o2 = scene.timeline.toOutput(w.e);
        return o !== null && o2 !== null && tOut >= o && tOut <= o2;
      }));
      a.volume = Math.min(1, clip.edits.music.volume * (clip.edits.music.duck && speaking ? 0.35 : 1) * 1.6);
    } else if (!a.paused) a.pause();
  }, [playing, tOut, muted, scene, clip.edits.music]);

  // ---------- drag the caption on the preview ----------
  const dragging = useRef(false);
  const onCaptionDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging.current) return;
    const rect = (e.currentTarget.parentElement as HTMLElement).getBoundingClientRect();
    const y = (e.clientY - rect.top) / rect.height;
    set({ captionY: Math.round(Math.min(0.92, Math.max(0.1, y)) * 100) / 100 });
  };

  const seekSource = (tSrc: number) => {
    if (!scene) return;
    const o = scene.timeline.toOutput(tSrc);
    if (o !== null) return seekOut(o);
    const next = scene.timeline.nextKept(tSrc);
    seekOut(next !== null ? (scene.timeline.toOutput(next) ?? 0) : duration - 0.05);
  };

  const onTrim = (edge: "start" | "end", tSrc: number) => {
    if (edge === "start") {
      const v = Math.min(tSrc - clip.start, clip.end + clip.edits.trimEnd - clip.start - 3);
      updateClip(clip.id, (c) => void (c.edits.trimStart = Math.round(v * 100) / 100));
    } else {
      const v = Math.max(tSrc - clip.end, clip.start + clip.edits.trimStart - clip.end + 3);
      updateClip(clip.id, (c) => void (c.edits.trimEnd = Math.round(v * 100) / 100));
    }
  };

  const approve = () => {
    updateClip(clip.id, (c) => void (c.status = "approved"));
    toast({ title: "Corte aprovado", body: "Pronto para exportar ou agendar." });
  };

  const panel = (
    <>
      {tab === "style" && <StylePanel edits={clip.edits} set={set} />}
      {tab === "captions" && <CaptionsPanel project={project} clip={clip} scene={scene} set={set} onSeekSource={seekSource} />}
      {tab === "frame" && <FramePanel edits={clip.edits} set={set} hasFaces={project.faces.some((f) => f.t >= clip.start && f.t <= clip.end)} />}
      {tab === "hook" && <HookPanel project={project} clip={clip} set={set} aiEnabled={aiEnabled} />}
      {tab === "audio" && <AudioPanel clip={clip} set={set} duration={duration} />}
      {tab === "trim" && <TrimPanel clip={clip} set={set} />}
    </>
  );

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      {/* ---------- top bar ---------- */}
      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-line bg-bg-2 px-3 pt-[env(safe-area-inset-top)] sm:px-4">
        <Link href={`/projetos/${project.id}`} className="btn btn-soft btn-icon btn-sm" aria-label="Voltar">
          <ArrowLeft className="size-4" />
        </Link>
        <div className="min-w-0 flex-1">
          <input
            defaultValue={clip.title}
            key={clip.id}
            onBlur={(e) => {
              const v = e.target.value.trim();
              if (v && v !== clip.title) updateClip(clip.id, (c) => void (c.title = v));
            }}
            className="w-full truncate bg-transparent text-[15px] font-semibold outline-none focus:underline focus:decoration-accent"
            aria-label="Título do corte"
          />
          <p className="truncate text-[11px] text-ink-4">
            {project.name} · nota {clip.score} · {saved ? "salvo no aparelho" : "salvando…"}
          </p>
        </div>
        <div className="hidden items-center gap-1 sm:flex">
          <button type="button" onClick={doUndo} disabled={!undo.current.length} className="btn btn-soft btn-icon btn-sm" aria-label="Desfazer">
            <ArrowCounterClockwise className="size-4" />
          </button>
          <button type="button" onClick={doRedo} disabled={!redo.current.length} className="btn btn-soft btn-icon btn-sm" aria-label="Refazer">
            <ArrowClockwise className="size-4" />
          </button>
        </div>
        <button type="button" onClick={approve} className={cn("btn btn-sm hidden sm:inline-flex", clip.status === "approved" ? "bg-mint-soft text-mint" : "btn-ghost")}>
          <Check weight="bold" className="size-4" /> {clip.status === "approved" ? "Aprovado" : "Aprovar"}
        </button>
        <button type="button" onClick={() => setExportOpen(true)} className="btn btn-primary btn-sm">
          <Export weight="bold" className="size-4" /> Exportar
        </button>
      </header>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* ---------- left: tabs + panel (desktop) ---------- */}
        <aside className="hidden w-[360px] shrink-0 border-r border-line bg-bg-2 lg:flex">
          <nav className="flex w-[72px] shrink-0 flex-col items-center gap-1 border-r border-line py-3">
            {TABS.map((t) => {
              const Icon = t.icon;
              const on = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={cn("relative flex w-[60px] flex-col items-center gap-1 rounded-xl py-2 text-[10.5px] font-medium transition-colors", on ? "text-ink" : "text-ink-3 hover:text-ink")}
                >
                  {on && <motion.span layoutId="studio-tab" className="absolute inset-0 rounded-xl bg-surface-2 ring-1 ring-line-2" />}
                  <Icon weight={on ? "fill" : "regular"} className={cn("relative size-5", on && "text-accent")} />
                  <span className="relative">{t.label}</span>
                </button>
              );
            })}
          </nav>
          <div className="min-w-0 flex-1 overflow-y-auto">
            <AnimatePresence mode="wait">
              <motion.div key={tab} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 8 }} transition={{ duration: 0.18 }}>
                {panel}
              </motion.div>
            </AnimatePresence>
          </div>
        </aside>

        {/* ---------- center: preview ---------- */}
        <section className="flex min-h-0 min-w-0 flex-1 flex-col bg-[radial-gradient(80%_60%_at_50%_30%,color-mix(in_oklab,var(--surface-2)_70%,transparent),transparent_70%)]">
          <div ref={boxRef} className="relative flex min-h-[46vh] flex-1 items-center justify-center p-3 lg:min-h-0">
            <div className="relative overflow-hidden rounded-[18px] bg-black shadow-[0_30px_80px_-30px_rgba(0,0,0,0.8)] ring-1 ring-white/10" style={{ width: dispW, height: dispH }}>
              <canvas ref={setCanvas} className="absolute inset-0 size-full" onClick={toggle} />

              {/* platform UI mock, to check what the app covers */}
              {uiOverlay && clip.edits.format !== "16:9" && (
                <div className="pointer-events-none absolute inset-0">
                  <div className="absolute bottom-[12%] right-[3%] flex flex-col items-center gap-[3.2%]" style={{ width: "11%" }}>
                    {Array.from({ length: 5 }).map((_, i) => (
                      <span key={i} className="aspect-square w-full rounded-full bg-white/35" />
                    ))}
                  </div>
                  <div className="absolute bottom-[4%] left-[4%] right-[20%] space-y-1.5">
                    <span className="block h-2.5 w-1/3 rounded-full bg-white/45" />
                    <span className="block h-2 w-5/6 rounded-full bg-white/30" />
                    <span className="block h-2 w-2/3 rounded-full bg-white/30" />
                  </div>
                </div>
              )}

              {/* safe zones (title-safe 80%, action-safe 90%) */}
              {safe && (
                <div className="pointer-events-none absolute inset-0">
                  <div className="absolute inset-[5%] rounded-sm border border-dashed border-white/50" />
                  <div className="absolute inset-[10%] rounded-sm border border-dashed border-butter/80" />
                  {["left-1/2 top-[10%] -translate-x-1/2 h-2 w-px", "left-1/2 bottom-[10%] -translate-x-1/2 h-2 w-px", "top-1/2 left-[10%] -translate-y-1/2 w-2 h-px", "top-1/2 right-[10%] -translate-y-1/2 w-2 h-px"].map((c) => (
                    <span key={c} className={cn("absolute bg-butter", c)} />
                  ))}
                </div>
              )}

              {/* caption drag handle */}
              {!playing && project.words.length > 0 && (
                <div
                  className="group absolute inset-x-[7%] h-[11%] -translate-y-1/2 cursor-ns-resize rounded-lg border border-dashed border-transparent hover:border-butter/80"
                  style={{ top: `${clip.edits.captionY * 100}%` }}
                  onPointerDown={(e) => {
                    dragging.current = true;
                    e.currentTarget.setPointerCapture(e.pointerId);
                  }}
                  onPointerMove={onCaptionDrag}
                  onPointerUp={() => (dragging.current = false)}
                  title="Arraste para mover a legenda"
                >
                  <span className="absolute -top-6 left-1/2 hidden -translate-x-1/2 rounded-full bg-butter px-2 py-0.5 text-[10px] font-bold text-[#120d07] group-hover:block">arraste a legenda</span>
                </div>
              )}

              {!playing && (
                <button type="button" onClick={toggle} className="absolute left-1/2 top-1/2 grid size-14 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-black/45 text-white backdrop-blur transition-transform hover:scale-105" aria-label="Reproduzir">
                  <Play weight="fill" className="size-6" />
                </button>
              )}
            </div>
          </div>

          {/* transport */}
          <div className="flex shrink-0 items-center gap-3 px-4 pb-3">
            <button type="button" onClick={toggle} className="btn btn-primary btn-icon" aria-label={playing ? "Pausar" : "Reproduzir"}>
              {playing ? <Pause weight="fill" className="size-5" /> : <Play weight="fill" className="size-5" />}
            </button>
            <span className="w-[92px] shrink-0 font-mono text-xs text-ink-2">
              {fmt.time(tOut)} / {fmt.time(duration)}
            </span>
            <input type="range" className="range flex-1" min={0} max={duration} step={0.01} value={Math.min(tOut, duration)} onChange={(e) => seekOut(Number(e.target.value))} aria-label="Posição" />
            <button type="button" onClick={() => setMuted((m) => !m)} className="btn btn-soft btn-icon btn-sm" aria-label="Som">
              {muted ? <SpeakerSlash className="size-4" /> : <SpeakerHigh className="size-4" />}
            </button>
            <button type="button" onClick={() => setSafe((s) => !s)} className={cn("btn btn-icon btn-sm", safe ? "bg-butter-soft text-butter" : "btn-soft")} aria-label="Áreas seguras" title="Áreas seguras">
              <FrameCorners className="size-4" />
            </button>
            <button type="button" onClick={() => setUiOverlay((s) => !s)} className={cn("btn btn-icon btn-sm", uiOverlay ? "bg-butter-soft text-butter" : "btn-soft")} aria-label="Simular interface do app" title="Simular interface do TikTok/Reels">
              <DeviceMobile className="size-4" />
            </button>
          </div>

          {/* mobile tabs + panel */}
          <div className="border-t border-line lg:hidden">
            <div className="no-scrollbar flex gap-1 overflow-x-auto px-2 py-2">
              {TABS.map((t) => {
                const Icon = t.icon;
                const on = tab === t.id;
                return (
                  <button key={t.id} type="button" onClick={() => setTab(t.id)} className={cn("flex shrink-0 items-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold", on ? "bg-ink text-bg" : "bg-surface-2 text-ink-2")}>
                    <Icon weight={on ? "fill" : "regular"} className="size-4" /> {t.label}
                  </button>
                );
              })}
            </div>
            <div className="max-h-[40vh] overflow-y-auto">{panel}</div>
          </div>
        </section>
      </div>

      {/* ---------- timeline ---------- */}
      <footer className="hidden shrink-0 border-t border-line bg-bg-2 px-3 py-3 md:block">
        <Timeline project={project} clip={clip} scene={scene} tOut={tOut} onSeekSource={seekSource} onTrim={onTrim} />
      </footer>

      <ExportDialog
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        project={project}
        clip={clip}
        fonts={fonts}
        onDone={() => updateClip(clip.id, (c) => void (c.status = "exported"))}
      />
    </div>
  );
}
