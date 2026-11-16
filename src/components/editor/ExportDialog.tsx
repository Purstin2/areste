"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CheckCircle, DownloadSimple, Export, ShareNetwork, WarningCircle, X } from "@phosphor-icons/react";
import type { CaptionFont } from "@/engine/captions";
import { exportClip, fileNameFor, type ExportQuality } from "@/engine/export";
import { getFile } from "@/engine/store";
import type { Clip, Project } from "@/engine/types";
import { cn } from "@/lib/utils";

export function ExportDialog({
  open,
  onClose,
  project,
  clip,
  fonts,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  project: Project;
  clip: Clip;
  fonts: Record<CaptionFont, string> | null;
  onDone: () => void;
}) {
  const [quality, setQuality] = useState<ExportQuality>("1080");
  const [state, setState] = useState<"idle" | "running" | "done" | "error">("idle");
  const [progress, setProgress] = useState(0);
  const [label, setLabel] = useState("");
  const [result, setResult] = useState<{ url: string; blob: Blob } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const started = useRef(0);

  useEffect(() => {
    if (!open) {
      abortRef.current?.abort();
      setState("idle");
      setProgress(0);
      setError(null);
      if (result) URL.revokeObjectURL(result.url);
      setResult(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  async function run() {
    if (!fonts) return;
    setState("running");
    setError(null);
    started.current = performance.now();
    const ac = new AbortController();
    abortRef.current = ac;
    try {
      const file = await getFile(project.id);
      if (!file) throw new Error("O vídeo original não está neste aparelho.");
      const blob = await exportClip({
        file,
        project,
        clip,
        fonts,
        quality,
        signal: ac.signal,
        onProgress: (p, l) => {
          setProgress(p);
          setLabel(l);
        },
      });
      setResult({ blob, url: URL.createObjectURL(blob) });
      setState("done");
      onDone();
    } catch (e) {
      if ((e as Error).name === "AbortError") {
        setState("idle");
        return;
      }
      setError(e instanceof Error ? e.message : "Falha ao exportar.");
      setState("error");
    }
  }

  async function share() {
    if (!result) return;
    const f = new File([result.blob], fileNameFor(clip), { type: "video/mp4" });
    try {
      if (navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f], title: clip.title });
    } catch {}
  }

  const elapsed = state === "running" ? (performance.now() - started.current) / 1000 : 0;
  const eta = progress > 0.05 ? Math.max(0, elapsed / progress - elapsed) : null;
  const canShare = typeof navigator !== "undefined" && "share" in navigator;

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[80] grid place-items-end bg-black/60 backdrop-blur-sm sm:place-items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Exportar corte"
            initial={{ y: 40, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 30, opacity: 0 }}
            transition={{ type: "spring", stiffness: 380, damping: 34 }}
            className="w-full max-w-md rounded-t-[28px] border border-line-2 bg-surface p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:rounded-[28px]"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="eyebrow mb-1">Exportar</p>
                <h2 className="text-xl font-bold tracking-[-0.03em]">{clip.title}</h2>
              </div>
              <button type="button" onClick={onClose} className="btn btn-soft btn-icon btn-sm" aria-label="Fechar">
                <X className="size-4" />
              </button>
            </div>

            {state === "idle" && (
              <>
                <p className="mt-4 text-sm text-ink-3">O arquivo é gerado aqui no seu navegador — nada sobe para servidor nenhum.</p>
                <div className="mt-5 grid grid-cols-2 gap-2">
                  {(["720", "1080"] as const).map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => setQuality(q)}
                      className={cn("rounded-2xl border p-3 text-left transition-colors", quality === q ? "border-accent bg-accent-soft" : "border-line hover:border-line-3")}
                    >
                      <span className="block font-semibold">{q}p</span>
                      <span className="block text-xs text-ink-3">{q === "1080" ? "máxima qualidade" : "mais rápido e leve"}</span>
                    </button>
                  ))}
                </div>
                <button type="button" onClick={run} disabled={!fonts} className="btn btn-primary btn-lg mt-5 w-full">
                  <Export weight="bold" className="size-5" /> Exportar MP4
                </button>
              </>
            )}

            {state === "running" && (
              <div className="mt-6">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-ink-2">{label || "Preparando"}</span>
                  <span className="font-mono text-ink-3">{Math.round(progress * 100)}%</span>
                </div>
                <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-surface-3">
                  <motion.div className="h-full rounded-full bg-gradient-to-r from-accent to-butter" animate={{ width: `${Math.max(3, progress * 100)}%` }} />
                </div>
                <p className="mt-2 text-xs text-ink-4">{eta !== null ? `cerca de ${Math.ceil(eta)} s restantes` : "calculando…"}</p>
                <button type="button" onClick={() => abortRef.current?.abort()} className="btn btn-ghost btn-sm mt-5">
                  Cancelar
                </button>
              </div>
            )}

            {state === "done" && result && (
              <div className="mt-5">
                <div className="flex items-center gap-2 text-sm font-semibold text-mint">
                  <CheckCircle weight="fill" className="size-5" /> Corte pronto para postar
                </div>
                <video src={result.url} controls playsInline className="mx-auto mt-4 max-h-[46vh] rounded-2xl bg-black" />
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <a href={result.url} download={fileNameFor(clip)} className="btn btn-primary">
                    <DownloadSimple weight="bold" className="size-4" /> Baixar
                  </a>
                  {canShare ? (
                    <button type="button" onClick={share} className="btn btn-ghost">
                      <ShareNetwork className="size-4" /> Compartilhar
                    </button>
                  ) : (
                    <button type="button" onClick={onClose} className="btn btn-ghost">
                      Fechar
                    </button>
                  )}
                </div>
              </div>
            )}

            {state === "error" && (
              <div className="mt-5 rounded-2xl border border-danger/30 bg-danger-soft p-4 text-sm">
                <p className="flex gap-2">
                  <WarningCircle weight="fill" className="mt-0.5 size-4 shrink-0 text-danger" /> {error}
                </p>
                <button type="button" onClick={run} className="btn btn-soft btn-sm mt-3">
                  Tentar de novo
                </button>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
