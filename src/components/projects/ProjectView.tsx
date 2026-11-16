"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeft,
  CalendarPlus,
  CaretDown,
  Check,
  DownloadSimple,
  MagnifyingGlass,
  PencilSimple,
  Play,
  Plus,
  Sparkle,
  ThumbsDown,
  ThumbsUp,
  WarningCircle,
  X,
} from "@phosphor-icons/react";
import { useClipPlayer } from "@/components/editor/useClipPlayer";
import { useToast } from "@/components/ui/Toast";
import { sentences } from "@/engine/analysis";
import { captionFontClass } from "@/engine/captionFonts";
import type { CaptionFont } from "@/engine/captions";
import { outputSize, resolveFonts } from "@/engine/compose";
import { buildTimeline } from "@/engine/timing";
import { defaultEdits, LENGTH_PRESETS, type Clip, type ClipStatus, type Project } from "@/engine/types";
import { HOOKS } from "@/lib/social";
import { cn, fmt } from "@/lib/utils";
import { useClipPosters } from "./useClipPosters";
import { useProject } from "./useProjects";

const TABS: { id: "all" | ClipStatus; label: string }[] = [
  { id: "all", label: "Todos" },
  { id: "approved", label: "Aprovados" },
  { id: "exported", label: "Exportados" },
  { id: "scheduled", label: "Agendados" },
  { id: "rejected", label: "Rejeitados" },
];

export function ProjectView({ id }: { id: string }) {
  const { project, fileUrl, update, updateClip } = useProject(id);
  const router = useRouter();
  const toast = useToast();
  const rootRef = useRef<HTMLDivElement>(null);
  const [fonts, setFonts] = useState<Record<CaptionFont, string> | null>(null);
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("all");
  const [query, setQuery] = useState("");
  const [hovered, setHovered] = useState<string | null>(null);

  useEffect(() => {
    if (rootRef.current) setFonts(resolveFonts(rootRef.current));
  }, [project?.id]);

  const posters = useClipPosters(project, fileUrl, fonts);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: 0 };
    project?.clips.forEach((x) => {
      if (x.status !== "rejected") c.all++;
      c[x.status] = (c[x.status] ?? 0) + 1;
    });
    return c;
  }, [project]);

  const hits = useMemo(() => {
    if (!project || query.trim().length < 2) return [];
    const q = query.toLowerCase();
    return sentences(project.words)
      .filter((s) => s.text.toLowerCase().includes(q))
      .slice(0, 8);
  }, [project, query]);

  if (project === undefined) {
    return (
      <div className="mx-auto max-w-[1360px] px-4 py-8 sm:px-6 lg:px-10">
        <div className="skeleton h-10 w-72 rounded-xl" />
        <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="skeleton aspect-[9/16] rounded-[22px]" />
          ))}
        </div>
      </div>
    );
  }
  if (project === null) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="text-2xl font-bold">Projeto não encontrado</h1>
        <p className="mt-2 text-ink-3">Os projetos ficam salvos no aparelho onde o vídeo foi enviado.</p>
        <Link href="/projetos" className="btn btn-primary mt-6">
          Ver meus projetos
        </Link>
      </div>
    );
  }

  const visible = project.clips.filter((c) => (tab === "all" ? c.status !== "rejected" : c.status === tab));

  function createAt(s: number, text: string) {
    if (!project) return;
    const preset = LENGTH_PRESETS[project.settings.clipLength];
    const clip: Clip = {
      id: `m${Date.now().toString(36)}`,
      start: Math.max(0, s - 0.1),
      end: Math.min(project.file.duration, s + preset.ideal),
      title: text.length > 64 ? `${text.slice(0, 61)}…` : text,
      hook: "historia",
      score: 70,
      reasons: ["criado manualmente a partir da busca"],
      status: "pending",
      edits: defaultEdits(project.settings, text),
    };
    update((p) => {
      p.clips.unshift(clip);
    });
    router.push(`/studio/${project.id}/${clip.id}`);
  }

  return (
    <div ref={rootRef} className={cn("mx-auto max-w-[1360px] px-4 py-6 sm:px-6 lg:px-10 lg:py-9", captionFontClass)}>
      <Link href="/projetos" className="inline-flex items-center gap-1.5 text-sm text-ink-3 hover:text-ink">
        <ArrowLeft className="size-4" /> Projetos
      </Link>

      <header className="mt-4 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          {project.thumb && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={project.thumb} alt="" className="hidden h-16 w-28 shrink-0 rounded-xl object-cover sm:block" />
          )}
          <div className="min-w-0">
            <input
              defaultValue={project.name}
              onBlur={(e) => {
                const v = e.target.value.trim();
                if (v && v !== project.name) update((p) => void (p.name = v));
              }}
              className="w-full truncate bg-transparent font-display text-[1.7rem] font-bold tracking-[-0.04em] outline-none focus:underline focus:decoration-accent sm:text-[2.2rem]"
              aria-label="Nome do projeto"
            />
            <p className="mt-0.5 text-sm text-ink-3">
              {fmt.time(project.file.duration)} min · {project.words.length ? `${fmt.int(project.words.length)} palavras transcritas` : "sem transcrição"} ·{" "}
              {project.clips.length} cortes sugeridos
            </p>
          </div>
        </div>
        <div className="relative w-full lg:w-[360px]">
          <MagnifyingGlass className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-4" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar palavras ou momentos no vídeo…"
            className="input rounded-full pl-10 text-sm"
          />
          <AnimatePresence>
            {hits.length > 0 && (
              <motion.ul
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="absolute inset-x-0 top-[calc(100%+6px)] z-30 max-h-80 overflow-y-auto rounded-2xl border border-line-2 bg-surface p-1.5 shadow-[var(--shadow-lg)]"
              >
                {hits.map((h, i) => (
                  <li key={i}>
                    <button type="button" onClick={() => createAt(h.s, h.text)} className="group flex w-full items-start gap-3 rounded-xl p-2.5 text-left hover:bg-surface-2">
                      <span className="mt-0.5 rounded-md bg-surface-3 px-1.5 py-0.5 font-mono text-[11px] text-ink-2">{fmt.time(h.s)}</span>
                      <span className="min-w-0 flex-1 text-sm text-ink-2 [display:-webkit-box] [-webkit-line-clamp:2] [-webkit-box-orient:vertical] overflow-hidden">{h.text}</span>
                      <span className="hidden shrink-0 items-center gap-1 text-xs font-semibold text-accent group-hover:flex">
                        <Plus className="size-3.5" /> corte
                      </span>
                    </button>
                  </li>
                ))}
              </motion.ul>
            )}
          </AnimatePresence>
        </div>
      </header>

      {project.status === "processing" && (
        <div className="mt-6 flex items-center gap-3 rounded-2xl border border-butter/30 bg-butter-soft p-4 text-sm">
          <span className="size-4 shrink-0 animate-[spin_0.9s_linear_infinite] rounded-full border-2 border-butter border-r-transparent" />
          Ainda processando este vídeo… os cortes aparecem aqui assim que ficarem prontos.
        </div>
      )}
      {project.status === "error" && (
        <div className="mt-6 flex items-center gap-3 rounded-2xl border border-danger/30 bg-danger-soft p-4 text-sm">
          <WarningCircle weight="fill" className="size-5 shrink-0 text-danger" /> {project.error ?? "Falha ao processar."}
        </div>
      )}

      <div className="no-scrollbar mt-7 flex gap-1 overflow-x-auto border-b border-line">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={cn("relative shrink-0 px-3.5 pb-3 pt-1 text-sm font-medium transition-colors", tab === t.id ? "text-ink" : "text-ink-3 hover:text-ink")}
          >
            {t.label} <span className="ml-1 font-mono text-xs text-ink-4">{counts[t.id] ?? 0}</span>
            {tab === t.id && <motion.span layoutId="clip-tab" className="absolute inset-x-2 -bottom-px h-[2px] rounded-full bg-accent" />}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <p className="py-16 text-center text-ink-3">Nenhum corte nesta aba.</p>
      ) : (
        <motion.ul
          layout
          className="mt-6 grid grid-cols-2 gap-x-4 gap-y-7 md:grid-cols-3 xl:grid-cols-5"
          initial="hidden"
          animate="show"
          variants={{ hidden: {}, show: { transition: { staggerChildren: 0.04 } } }}
        >
          <AnimatePresence>
            {visible.map((clip) => (
              <ClipCard
                key={clip.id}
                project={project}
                clip={clip}
                poster={posters[clip.id]}
                fileUrl={fileUrl}
                fonts={fonts}
                hovered={hovered === clip.id}
                onHover={(on) => setHovered((h) => (on ? clip.id : h === clip.id ? null : h))}
                onStatus={(s) => {
                  updateClip(clip.id, (c) => void (c.status = c.status === s ? "pending" : s));
                  if (s === "approved") toast({ title: "Corte aprovado", body: "Ele vai para a fila de exportação e agenda." });
                }}
                onFeedback={(f) => {
                  updateClip(clip.id, (c) => void (c.feedback = c.feedback === f ? undefined : f));
                  toast({ title: "Obrigado pelo feedback", body: "O Clipo usa isso para afinar os próximos cortes.", tone: "info" });
                }}
              />
            ))}
          </AnimatePresence>
        </motion.ul>
      )}
    </div>
  );
}

function scoreTone(score: number) {
  if (score >= 90) return "text-accent";
  if (score >= 80) return "text-butter";
  return "text-ink-2";
}

function ClipCard({
  project,
  clip,
  poster,
  fileUrl,
  fonts,
  hovered,
  onHover,
  onStatus,
  onFeedback,
}: {
  project: Project;
  clip: Clip;
  poster?: string;
  fileUrl: string | null;
  fonts: Record<CaptionFont, string> | null;
  hovered: boolean;
  onHover: (on: boolean) => void;
  onStatus: (s: ClipStatus) => void;
  onFeedback: (f: "up" | "down") => void;
}) {
  const [why, setWhy] = useState(false);
  const duration = useMemo(() => buildTimeline(project, clip).duration, [project, clip]);
  const ratio = clip.edits.format === "16:9" ? "aspect-video" : clip.edits.format === "1:1" ? "aspect-square" : clip.edits.format === "4:5" ? "aspect-[4/5]" : "aspect-[9/16]";

  return (
    <motion.li
      layout
      variants={{ hidden: { opacity: 0, y: 14 }, show: { opacity: 1, y: 0 } }}
      exit={{ opacity: 0, scale: 0.94 }}
      className="group/card min-w-0"
    >
      <div
        className={cn("relative overflow-hidden rounded-[20px] bg-surface-2 ring-1 ring-line transition-shadow", ratio, hovered && "ring-2 ring-accent/60")}
        onPointerEnter={(e) => e.pointerType === "mouse" && onHover(true)}
        onPointerLeave={() => onHover(false)}
      >
        {poster ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={poster} alt="" className="absolute inset-0 size-full object-cover" />
        ) : (
          <div className="skeleton absolute inset-0" />
        )}
        {hovered && fileUrl && fonts && <LivePreview project={project} clip={clip} fileUrl={fileUrl} fonts={fonts} />}

        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between p-2.5">
          {clip.status !== "pending" && (
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide",
                clip.status === "approved" && "bg-mint text-[#062b1d]",
                clip.status === "rejected" && "bg-danger text-white",
                clip.status === "exported" && "bg-butter text-[#120d07]",
                clip.status === "scheduled" && "bg-lilac text-[#160f2e]",
              )}
            >
              {{ approved: "aprovado", rejected: "rejeitado", exported: "exportado", scheduled: "agendado", published: "publicado", pending: "" }[clip.status]}
            </span>
          )}
          <span className="ml-auto rounded-full bg-black/55 px-2 py-0.5 font-mono text-[11px] text-white backdrop-blur">{fmt.time(duration)}</span>
        </div>

        {!hovered && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center opacity-0 transition-opacity group-hover/card:opacity-100">
            <span className="grid size-11 place-items-center rounded-full bg-black/50 text-white backdrop-blur">
              <Play weight="fill" className="size-5" />
            </span>
          </div>
        )}

        {/* quick actions */}
        <div className="absolute inset-x-2 bottom-2 flex items-center justify-center gap-1 rounded-full bg-black/55 p-1 text-white opacity-100 backdrop-blur-md transition-opacity md:opacity-0 md:group-hover/card:opacity-100">
          <Link href={`/studio/${project.id}/${clip.id}`} className="grid size-8 place-items-center rounded-full hover:bg-white/15" aria-label="Editar">
            <PencilSimple className="size-4" />
          </Link>
          <Link href={`/agenda?projeto=${project.id}&corte=${clip.id}`} className="grid size-8 place-items-center rounded-full hover:bg-white/15" aria-label="Agendar">
            <CalendarPlus className="size-4" />
          </Link>
          <Link href={`/studio/${project.id}/${clip.id}?exportar=1`} className="grid size-8 place-items-center rounded-full hover:bg-white/15" aria-label="Exportar">
            <DownloadSimple className="size-4" />
          </Link>
          <button type="button" onClick={() => onStatus("approved")} className={cn("grid size-8 place-items-center rounded-full hover:bg-white/15", clip.status === "approved" && "bg-mint text-[#062b1d] hover:bg-mint")} aria-label="Aprovar">
            <Check weight="bold" className="size-4" />
          </button>
          <button type="button" onClick={() => onStatus("rejected")} className={cn("grid size-8 place-items-center rounded-full hover:bg-white/15", clip.status === "rejected" && "bg-danger hover:bg-danger")} aria-label="Rejeitar">
            <X weight="bold" className="size-4" />
          </button>
        </div>
      </div>

      <div className="mt-3 flex items-start gap-3">
        <span className={cn("font-display text-[1.9rem] font-bold leading-none tracking-[-0.05em] tabular", scoreTone(clip.score))} title="Potencial viral (0–99)">
          {clip.score}
        </span>
        <div className="min-w-0 flex-1">
          <Link href={`/studio/${project.id}/${clip.id}`} className="line-clamp-2 text-[0.95rem] font-semibold leading-snug hover:underline">
            {clip.title}
          </Link>
          <div className="mt-1.5 flex items-center gap-1">
            <span className="chip h-6 min-w-0 truncate text-[11px]">{HOOKS[clip.hook].label}</span>
            <span className="flex-1" />
            <button type="button" onClick={() => onFeedback("up")} className={cn("grid size-6 place-items-center rounded-full text-ink-4 hover:text-ink", clip.feedback === "up" && "bg-mint-soft text-mint")} aria-label="Gostei">
              <ThumbsUp weight={clip.feedback === "up" ? "fill" : "regular"} className="size-3.5" />
            </button>
            <button type="button" onClick={() => onFeedback("down")} className={cn("grid size-6 place-items-center rounded-full text-ink-4 hover:text-ink", clip.feedback === "down" && "bg-danger-soft text-danger")} aria-label="Não gostei">
              <ThumbsDown weight={clip.feedback === "down" ? "fill" : "regular"} className="size-3.5" />
            </button>
          </div>
        </div>
      </div>
      {clip.reasons.length > 0 && (
        <button type="button" onClick={() => setWhy((w) => !w)} className="mt-2 flex items-center gap-1 text-xs font-medium text-ink-3 hover:text-ink">
          <Sparkle weight="fill" className="size-3.5 text-butter" /> Por que este corte?
          <CaretDown className={cn("size-3 transition-transform", why && "rotate-180")} />
        </button>
      )}
      <AnimatePresence>
        {why && (
          <motion.ul initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            {clip.reasons.map((r) => (
              <li key={r} className="mt-1 flex gap-1.5 text-xs text-ink-3">
                <span className="mt-1.5 size-1 shrink-0 rounded-full bg-accent" />
                {r}
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </motion.li>
  );
}

function LivePreview({ project, clip, fileUrl, fonts }: { project: Project; clip: Clip; fileUrl: string; fonts: Record<CaptionFont, string> }) {
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  const { width, height } = outputSize(clip.edits.format, 720);
  const player = useClipPlayer({ project, clip, fileUrl, canvas, width, height, fonts, muted: true });
  const { ready, play } = player;
  useEffect(() => {
    if (ready) void play();
  }, [ready, play]);
  return <canvas ref={setCanvas} className="absolute inset-0 size-full object-cover" />;
}
