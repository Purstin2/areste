"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight,
  Broom,
  CheckCircle,
  ClosedCaptioning,
  FilmStrip,
  FileVideo,
  Link as LinkIcon,
  MagicWand,
  MagnifyingGlass,
  Scissors,
  Sparkle,
  UploadSimple,
  UserFocus,
  Warning,
  X,
  YoutubeLogo,
} from "@phosphor-icons/react";
import { CaptionStylePicker } from "@/components/editor/CaptionStylePicker";
import { captionFontClass } from "@/engine/captionFonts";
import { processVideo, STAGES, type Progress, type StageKey } from "@/engine/pipeline";
import { LENGTH_PRESETS, type ClipLength, type Format, type ProjectSettings } from "@/engine/types";
import { cn, fmt } from "@/lib/utils";

const ROTATING = ["10 cortes virais", "uma semana de posts", "legendas karaokê", "Reels, TikTok e Shorts"];

const RECIPES = [
  { id: "viral", label: "Cortes virais", icon: Scissors, hint: "acha os melhores ganchos" },
  { id: "whole", label: "Corte completo", icon: FilmStrip, hint: "o vídeo inteiro em cortes seguidos" },
  { id: "clean", label: "Limpar gravação", icon: Broom, hint: "tira silêncios, vícios e takes" },
  { id: "captions", label: "Só legendas", icon: ClosedCaptioning, hint: "o vídeo inteiro legendado" },
  { id: "chapters", label: "Capítulos YouTube", icon: YoutubeLogo, hint: "trechos longos na horizontal" },
] as const;
type RecipeId = (typeof RECIPES)[number]["id"];

const FORMATS: { id: Format; label: string; w: number; h: number }[] = [
  { id: "9:16", label: "Vertical", w: 9, h: 16 },
  { id: "1:1", label: "Quadrado", w: 12, h: 12 },
  { id: "4:5", label: "Feed", w: 11, h: 14 },
  { id: "16:9", label: "Horizontal", w: 16, h: 9 },
];

const DEFAULTS: ProjectSettings = {
  language: "pt",
  clipLength: "auto",
  format: "9:16",
  captionStyle: "marca-texto",
  faceTracking: true,
  removeSilence: true,
  removeFillers: true,
  removeRetakes: true,
  keywords: "",
  maxClips: 10,
};

export function CreateView({ transcription, provider, ai = false }: { transcription: boolean; provider: string | null; ai?: boolean }) {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [duration, setDuration] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const [recipe, setRecipe] = useState<RecipeId>("viral");
  const [settings, setSettings] = useState<ProjectSettings>({ ...DEFAULTS, useAI: ai });
  const [progress, setProgress] = useState<Record<StageKey, Progress> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rot, setRot] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const t = setInterval(() => setRot((r) => (r + 1) % ROTATING.length), 2600);
    return () => clearInterval(t);
  }, []);

  useEffect(() => () => {
    if (url) URL.revokeObjectURL(url);
  }, [url]);

  const pick = useCallback((f: File | undefined | null) => {
    if (!f) return;
    if (!f.type.startsWith("video/") && !/\.(mp4|mov|m4v|webm|mkv)$/i.test(f.name)) {
      setError("Envie um arquivo de vídeo (MP4, MOV ou WebM).");
      return;
    }
    setError(null);
    setFile(f);
    setUrl(URL.createObjectURL(f));
    setDuration(null);
  }, []);

  function applyRecipe(id: RecipeId) {
    setRecipe(id);
    setSettings((s) => {
      if (id === "whole") return { ...s, wholeVideo: true, clipLength: "medium", maxClips: 99 };
      s = { ...s, wholeVideo: false };
      if (id === "clean") return { ...s, clipLength: "xl", maxClips: 3, removeSilence: true, removeFillers: true, removeRetakes: true };
      if (id === "captions") return { ...s, clipLength: "xl", maxClips: 1 };
      if (id === "chapters") return { ...s, format: "16:9", clipLength: "xl", maxClips: 6, faceTracking: false };
      return { ...s, clipLength: "auto", maxClips: 10, format: s.format === "16:9" ? "9:16" : s.format };
    });
  }

  const set = <K extends keyof ProjectSettings>(k: K, v: ProjectSettings[K]) => setSettings((s) => ({ ...s, [k]: v }));

  async function start() {
    if (!file) return;
    setError(null);
    const init = Object.fromEntries(STAGES.map((s) => [s.key, { stage: s.key, progress: 0 }])) as Record<StageKey, Progress>;
    setProgress(init);
    try {
      const project = await processVideo(file, settings, (p) =>
        setProgress((prev) => {
          if (!prev) return prev;
          const next = { ...prev, [p.stage]: p };
          // everything before the current stage is complete
          const idx = STAGES.findIndex((s) => s.key === p.stage);
          STAGES.forEach((s, i) => {
            if (i < idx) next[s.key] = { ...next[s.key], progress: 1 };
          });
          return next;
        }),
      );
      setTimeout(() => router.push(`/projetos/${project.id}`), 700);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Algo deu errado ao processar o vídeo.");
      setProgress(null);
    }
  }

  const minutes = duration ? Math.max(1, Math.ceil(duration / 60)) : null;

  return (
    <div className={cn("mx-auto max-w-[1180px] px-4 py-6 sm:px-6 lg:px-10 lg:py-10", captionFontClass)}>
      <AnimatePresence mode="wait">
        {progress ? (
          <Processing key="processing" progress={progress} fileName={file?.name ?? ""} thumbUrl={url} />
        ) : (
          <motion.div key="form" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.4 }}>
            {/* hero */}
            <div className="mx-auto max-w-3xl text-center">
              <p className="eyebrow mb-4">Novo projeto</p>
              <h1 className="text-[2.1rem] font-bold leading-[1.02] tracking-[-0.045em] sm:text-[3.2rem]">
                Um vídeo longo vira{" "}
                <span className="relative inline-grid align-bottom">
                  <AnimatePresence mode="popLayout" initial={false}>
                    <motion.span
                      key={rot}
                      initial={{ y: "60%", opacity: 0, filter: "blur(6px)" }}
                      animate={{ y: 0, opacity: 1, filter: "blur(0px)" }}
                      exit={{ y: "-60%", opacity: 0, filter: "blur(6px)" }}
                      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                      className="hl col-start-1 row-start-1 whitespace-nowrap"
                    >
                      {ROTATING[rot]}
                    </motion.span>
                  </AnimatePresence>
                </span>
              </h1>
              <p className="mx-auto mt-4 max-w-xl text-ink-3">
                Arraste o vídeo bruto. O Clipo transcreve, encontra os ganchos, corta no ponto certo, legenda e enquadra — tudo no seu navegador.
              </p>
            </div>

            {!transcription && (
              <div className="mx-auto mt-6 flex max-w-3xl gap-3 rounded-2xl border border-warning/30 bg-[color-mix(in_oklab,var(--warning)_10%,transparent)] p-4 text-sm">
                <Warning weight="fill" className="mt-0.5 size-5 shrink-0 text-warning" />
                <p className="text-ink-2">
                  <strong className="text-ink">Transcrição no próprio aparelho.</strong> Sem chave de API, o Clipo usa o Whisper direto no navegador — grátis e privado, porém mais lento (o modelo de ~80 MB baixa só na primeira vez). Com a chave da Groq fica bem mais rápido.
                </p>
              </div>
            )}

            {/* recipes */}
            <div className="no-scrollbar mx-auto mt-8 flex max-w-3xl gap-2 overflow-x-auto pb-1 sm:justify-center">
              {RECIPES.map((r) => {
                const Icon = r.icon;
                const on = recipe === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => applyRecipe(r.id)}
                    className={cn(
                      "flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-all",
                      on ? "border-transparent bg-ink text-bg" : "border-line-2 text-ink-2 hover:border-line-3 hover:text-ink",
                    )}
                  >
                    <Icon weight={on ? "fill" : "regular"} className="size-4" />
                    {r.label}
                  </button>
                );
              })}
            </div>

            <div className={cn("mt-6 grid gap-5", file && "lg:grid-cols-[1fr_400px]")}>
              {/* drop zone / preview */}
              <div>
                {!file ? (
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragging(true);
                    }}
                    onDragLeave={() => setDragging(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragging(false);
                      pick(e.dataTransfer.files?.[0]);
                    }}
                    className={cn(
                      "relative mx-auto max-w-3xl overflow-hidden rounded-[28px] border-2 border-dashed p-8 text-center transition-all sm:p-14",
                      dragging ? "scale-[1.01] border-accent bg-accent-soft" : "border-line-3 bg-surface",
                    )}
                  >
                    <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_80%_at_50%_0%,var(--accent-soft),transparent_70%)]" />
                    <div className="relative">
                      <div className="mx-auto grid size-16 place-items-center rounded-[22px] bg-accent text-accent-ink shadow-[0_18px_40px_-14px_var(--accent)] [animation:float_3s_ease-in-out_infinite]">
                        <UploadSimple weight="bold" className="size-7" />
                      </div>
                      <p className="mt-5 text-xl font-semibold tracking-[-0.02em]">Arraste seu vídeo bruto aqui</p>
                      <p className="mt-1 text-sm text-ink-3">MP4, MOV ou WebM · de 15 segundos a 2 horas · fica salvo só no seu aparelho</p>
                      <div className="mt-6 flex flex-col items-center justify-center gap-2 sm:flex-row">
                        <button type="button" onClick={() => inputRef.current?.click()} className="btn btn-primary btn-lg">
                          <FileVideo weight="fill" className="size-5" /> Escolher vídeo
                        </button>
                        <div className="relative w-full max-w-xs sm:w-auto">
                          <LinkIcon className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-4" />
                          <input disabled placeholder="Colar link do YouTube ou Drive" className="input h-[3.25rem] rounded-full pl-10 pr-20 text-sm" />
                          <span className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-surface-3 px-2 py-1 text-[10px] font-bold uppercase text-ink-3">em breve</span>
                        </div>
                      </div>
                      <input
                        ref={inputRef}
                        type="file"
                        accept="video/*,.mov,.mkv"
                        className="hidden"
                        onChange={(e) => pick(e.target.files?.[0])}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="card overflow-hidden">
                    <div className="relative bg-black">
                      <video
                        src={url ?? undefined}
                        className="mx-auto max-h-[460px] w-full object-contain"
                        controls
                        playsInline
                        preload="metadata"
                        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
                      />
                    </div>
                    <div className="flex items-center gap-3 p-4">
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-surface-2">
                        <FileVideo weight="fill" className="size-5 text-accent" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold">{file.name}</p>
                        <p className="text-xs text-ink-3">
                          {fmt.bytes(file.size)}
                          {duration ? ` · ${fmt.time(duration)} min` : ""}
                        </p>
                      </div>
                      <button
                        type="button"
                        className="btn btn-soft btn-icon btn-sm"
                        aria-label="Remover vídeo"
                        onClick={() => {
                          setFile(null);
                          setUrl(null);
                        }}
                      >
                        <X className="size-4" />
                      </button>
                    </div>
                  </div>
                )}

                {error && (
                  <p className="mx-auto mt-4 flex max-w-3xl items-center gap-2 rounded-2xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-ink" role="alert">
                    <Warning weight="fill" className="size-4 shrink-0 text-danger" /> {error}
                  </p>
                )}

                {!file && (
                  <ol className="mx-auto mt-10 grid max-w-3xl gap-3 sm:grid-cols-3">
                    {[
                      { n: "1", t: "Envie o vídeo bruto", d: "sem edição, do celular ou da câmera" },
                      { n: "2", t: "O Clipo acha os ganchos", d: "e corta onde a ideia começa e termina" },
                      { n: "3", t: "Revise e publique", d: "legenda, enquadramento e agenda" },
                    ].map((s) => (
                      <li key={s.n} className="flex gap-3 rounded-2xl border border-line p-4">
                        <span className="font-display text-2xl font-bold text-accent">{s.n}</span>
                        <span>
                          <span className="block text-sm font-semibold">{s.t}</span>
                          <span className="block text-[13px] text-ink-3">{s.d}</span>
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
              </div>

              {/* options */}
              {file && (
                <motion.aside initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} className="card flex flex-col gap-6 p-5">
                  <Field label="Duração dos cortes">
                    <div className="grid grid-cols-2 gap-1.5">
                      {(Object.keys(LENGTH_PRESETS) as ClipLength[]).map((k) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => set("clipLength", k)}
                          className={cn(
                            "rounded-xl border px-3 py-2 text-left transition-colors",
                            settings.clipLength === k ? "border-accent bg-accent-soft" : "border-line hover:border-line-3",
                            k === "auto" && "col-span-2",
                          )}
                        >
                          <span className="block text-sm font-semibold">{LENGTH_PRESETS[k].label}</span>
                          <span className="block text-[11px] text-ink-3">{LENGTH_PRESETS[k].hint}</span>
                        </button>
                      ))}
                    </div>
                  </Field>

                  <Field label="Formato">
                    <div className="grid grid-cols-4 gap-1.5">
                      {FORMATS.map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => set("format", f.id)}
                          className={cn(
                            "flex flex-col items-center gap-1.5 rounded-xl border py-2.5 text-[11px] font-medium transition-colors",
                            settings.format === f.id ? "border-accent bg-accent-soft text-ink" : "border-line text-ink-3 hover:border-line-3",
                          )}
                        >
                          <span className="rounded-[3px] border-2 border-current" style={{ width: f.w * 1.6, height: f.h * 1.6 }} />
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </Field>

                  <Field label="Estilo da legenda">
                    <CaptionStylePicker value={settings.captionStyle} onChange={(v) => set("captionStyle", v)} compact />
                  </Field>

                  <Field label="Limpeza e enquadramento">
                    <div className="space-y-1">
                      <Toggle on={settings.faceTracking} onChange={(v) => set("faceTracking", v)} icon={<UserFocus className="size-4" />} label="Rastrear rosto" hint="mantém você no centro do vertical" />
                      <Toggle on={settings.removeSilence} onChange={(v) => set("removeSilence", v)} icon={<Scissors className="size-4" />} label="Cortar silêncios" hint="cortes dinâmicos (jump cut)" />
                      <Toggle on={settings.removeFillers} onChange={(v) => set("removeFillers", v)} icon={<Broom className="size-4" />} label="Remover vícios" hint={`"né", "ééé", "hum"`} />
                      <Toggle on={settings.removeRetakes} onChange={(v) => set("removeRetakes", v)} icon={<MagicWand className="size-4" />} label="Remover takes repetidos" hint="mantém só a última tentativa" />
                      {ai && <Toggle on={!!settings.useAI} onChange={(v) => set("useAI", v)} icon={<Sparkle className="size-4" />} label="IA refina os cortes" hint="Claude lê a transcrição e escreve os títulos" />}
                    </div>
                  </Field>

                  <Field label="Buscar momentos sobre (opcional)">
                    <div className="relative">
                      <MagnifyingGlass className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-4" />
                      <input
                        value={settings.keywords}
                        onChange={(e) => set("keywords", e.target.value)}
                        placeholder="ex.: investimento, rotina, erro"
                        className="input pl-10 text-sm"
                      />
                    </div>
                  </Field>

                  {!settings.wholeVideo && (
                    <Field label={`Quantidade máxima: ${settings.maxClips} cortes`}>
                      <input type="range" min={1} max={20} value={settings.maxClips} onChange={(e) => set("maxClips", Number(e.target.value))} className="range" />
                    </Field>
                  )}

                  <div className="mt-auto space-y-2 border-t border-line pt-5">
                    <button type="button" onClick={start} className="btn btn-primary btn-lg w-full">
                      <Sparkle weight="fill" className="size-5" /> Gerar cortes <ArrowRight weight="bold" className="size-4" />
                    </button>
                    <p className="text-center text-xs text-ink-4">
                      {minutes ? `Usa ${minutes} min da sua franquia · ` : ""}
                      {transcription ? `transcrição por ${provider}` : "transcrição no aparelho (Whisper)"}
                    </p>
                  </div>
                </motion.aside>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="label mb-2.5">{label}</p>
      {children}
    </div>
  );
}

function Toggle({ on, onChange, label, hint, icon }: { on: boolean; onChange: (v: boolean) => void; label: string; hint: string; icon: React.ReactNode }) {
  return (
    <button type="button" onClick={() => onChange(!on)} className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors hover:bg-surface-2" aria-pressed={on}>
      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-surface-2 text-ink-2">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium">{label}</span>
        <span className="block truncate text-[11.5px] text-ink-4">{hint}</span>
      </span>
      <span className="toggle" data-on={on} />
    </button>
  );
}

function Processing({ progress, fileName, thumbUrl }: { progress: Record<StageKey, Progress>; fileName: string; thumbUrl: string | null }) {
  const current = useMemo(() => STAGES.find((s) => (progress[s.key]?.progress ?? 0) < 1)?.key ?? "done", [progress]);
  const total = STAGES.reduce((s, st) => s + (progress[st.key]?.progress ?? 0), 0) / STAGES.length;
  return (
    <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} className="mx-auto grid max-w-4xl items-center gap-8 py-6 md:grid-cols-[260px_1fr]">
      <div className="relative mx-auto aspect-[9/16] w-[220px] overflow-hidden rounded-[26px] bg-black shadow-[var(--shadow-lg)] md:w-full">
        {thumbUrl && <video src={thumbUrl} muted autoPlay loop playsInline className="size-full object-cover opacity-70" />}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-black/40" />
        <div className="absolute inset-x-4 top-4 flex items-center justify-between">
          <span className="rounded-full bg-black/50 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur">Clipo trabalhando</span>
          <span className="font-mono text-xs text-white/80">{Math.round(total * 100)}%</span>
        </div>
        <div className="absolute inset-x-6 bottom-8 flex h-10 items-end justify-center gap-1">
          {Array.from({ length: 18 }).map((_, i) => (
            <span
              key={i}
              className="w-1.5 origin-bottom rounded-full bg-[var(--butter)]"
              style={{ height: `${30 + ((i * 37) % 70)}%`, animation: `wave ${0.7 + (i % 5) * 0.12}s ease-in-out ${i * 0.05}s infinite` }}
            />
          ))}
        </div>
      </div>

      <div>
        <p className="eyebrow mb-2 truncate">{fileName}</p>
        <h2 className="text-[1.8rem] font-bold leading-tight tracking-[-0.04em]">
          Encontrando seus <span className="accent-serif text-accent">melhores momentos</span>
        </h2>
        <p className="mt-1 text-sm text-ink-3">Pode deixar esta aba aberta — tudo roda no seu aparelho, sem fila.</p>
        <ol className="mt-6 space-y-2.5">
          {STAGES.map((s) => {
            const p = progress[s.key]?.progress ?? 0;
            const done = p >= 1;
            const active = s.key === current;
            return (
              <li key={s.key} className={cn("rounded-2xl border p-3.5 transition-colors", active ? "border-accent/40 bg-accent-soft" : "border-line")}>
                <div className="flex items-center gap-3">
                  {done ? (
                    <CheckCircle weight="fill" className="size-5 shrink-0 text-mint" />
                  ) : active ? (
                    <span className="size-5 shrink-0 animate-[spin_0.9s_linear_infinite] rounded-full border-2 border-accent border-r-transparent" />
                  ) : (
                    <span className="size-5 shrink-0 rounded-full border-2 border-line-3" />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className={cn("block text-sm font-semibold", !done && !active && "text-ink-3")}>{s.label}</span>
                    <span className="block text-xs text-ink-4">{progress[s.key]?.detail ?? s.hint}</span>
                  </span>
                  {active && <span className="font-mono text-xs text-ink-2">{Math.round(p * 100)}%</span>}
                </div>
                {active && (
                  <div className="mt-2.5 h-1 overflow-hidden rounded-full bg-surface-3">
                    <motion.div className="h-full rounded-full bg-accent" animate={{ width: `${Math.max(4, p * 100)}%` }} transition={{ ease: "easeOut" }} />
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </motion.div>
  );
}
