"use client";

import { detectFillers, detectRetakes, detectSilences, energyProfile, sentences } from "./analysis";
import { trackFaces } from "./face";
import { findClips, findClipsBySilence, splitWholeVideo } from "./hooks";
import { extractAudio, poster, probe } from "./media";
import { persistStorage, saveFile, saveProject } from "./store";
import { transcribeLocally } from "./localTranscribe";
import { transcribe, TranscriptionUnavailable } from "./transcribe";
import { defaultEdits, LENGTH_PRESETS, type Project, type ProjectSettings } from "./types";
import type { HookType } from "@/lib/social";

export type StageKey = "read" | "audio" | "silence" | "transcribe" | "hooks" | "faces" | "done";

export const STAGES: { key: StageKey; label: string; hint: string }[] = [
  { key: "read", label: "Lendo o vídeo", hint: "formato, duração e qualidade" },
  { key: "audio", label: "Extraindo o áudio", hint: "direto no seu navegador" },
  { key: "silence", label: "Mapeando silêncios e energia", hint: "onde a voz sobe e onde há pausas" },
  { key: "transcribe", label: "Transcrevendo cada palavra", hint: "legendas com tempo exato" },
  { key: "hooks", label: "Encontrando os ganchos", hint: "frases que param o scroll" },
  { key: "faces", label: "Rastreando o rosto", hint: "para o enquadramento vertical" },
];

export type Progress = { stage: StageKey; progress: number; detail?: string };

function id() {
  return `p_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export async function processVideo(file: File, settings: ProjectSettings, onProgress: (p: Progress) => void, opts?: { onCreated?: (id: string) => void }): Promise<Project> {
  onProgress({ stage: "read", progress: 0.2 });
  const info = await probe(file);
  if (!info.hasAudio) throw new Error("Esse vídeo não tem trilha de áudio — o Clipo precisa da fala para achar os cortes.");
  if (!info.canDecodeAudio) throw new Error("Seu navegador não consegue ler o áudio deste arquivo. Tente exportar em MP4 (H.264/AAC).");
  if (info.duration < 15) throw new Error("O vídeo precisa ter pelo menos 15 segundos.");

  await persistStorage();
  const projectId = id();
  const project: Project = {
    id: projectId,
    name: file.name.replace(/\.[^.]+$/, ""),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    file: { name: file.name, size: file.size, type: file.type, duration: info.duration, width: info.width, height: info.height },
    status: "processing",
    settings,
    words: [],
    silences: [],
    energy: [],
    faces: [],
    fillers: [],
    retakes: [],
    clips: [],
    transcriptSource: "none",
  };
  await saveFile(projectId, file);
  project.thumb = info.hasVideo && info.canDecodeVideo ? await poster(file, info.duration) : undefined;
  await saveProject(project);
  opts?.onCreated?.(projectId);
  onProgress({ stage: "read", progress: 1 });

  try {
    const samples = await extractAudio(file, info.duration, (p) => onProgress({ stage: "audio", progress: p }));

    onProgress({ stage: "silence", progress: 0.3 });
    const energy = energyProfile(samples, 0.1);
    const silences = detectSilences(energy, 0.1, 0.3);
    project.energy = energy.map((v) => Math.round(v * 10) / 10);
    project.silences = silences;
    onProgress({ stage: "silence", progress: 1 });

    try {
      const words = await transcribe(samples, silences, info.duration, settings.language, (d, t) =>
        onProgress({ stage: "transcribe", progress: t ? d / t : 0, detail: `${d} de ${t} partes` }),
      );
      project.words = words;
      project.transcriptSource = "whisper";
    } catch (err) {
      if (!(err instanceof TranscriptionUnavailable)) throw err;
      // no API key: transcribe on the device itself (Whisper in a Web Worker)
      try {
        onProgress({ stage: "transcribe", progress: 0, detail: "transcrevendo no seu aparelho (Whisper)" });
        project.words = await transcribeLocally(samples, settings.language, (stage, p) =>
          onProgress({
            stage: "transcribe",
            progress: stage === "download" ? p * 0.25 : 0.25 + p * 0.75,
            detail: stage === "download" ? `baixando o modelo de voz (só na 1ª vez) · ${Math.round(p * 100)}%` : `transcrevendo no seu aparelho · ${Math.round(p * 100)}%`,
          }),
        );
        project.transcriptSource = "local";
      } catch (localErr) {
        console.warn("local transcription failed", localErr);
        onProgress({ stage: "transcribe", progress: 1, detail: "transcrição indisponível — cortando pelas pausas" });
      }
    }

    onProgress({ stage: "hooks", progress: 0.3 });
    project.fillers = detectFillers(project.words);
    project.retakes = settings.removeRetakes ? detectRetakes(sentences(project.words)) : [];
    const candidates = settings.wholeVideo && project.words.length
      ? splitWholeVideo({ words: project.words, energy, length: settings.clipLength })
      : project.words.length
      ? findClips({ words: project.words, energy, duration: info.duration, length: settings.clipLength, maxClips: settings.maxClips, keywords: settings.keywords })
      : findClipsBySilence({ duration: info.duration, silences, energy, length: settings.clipLength, maxClips: settings.maxClips });

    // optional: Claude re-ranks using the transcript (text only)
    if (settings.useAI && project.words.length && !settings.wholeVideo) {
      onProgress({ stage: "hooks", progress: 0.6, detail: "IA refinando os cortes" });
      const refined = await refineWithAI(project.words, settings).catch(() => null);
      if (refined?.length) candidates.splice(0, candidates.length, ...refined);
    }

    project.clips = candidates.map((c, i) => ({
      id: `c${i + 1}`,
      start: c.start,
      end: c.end,
      title: c.title,
      hook: c.hook,
      score: c.score,
      reasons: c.reasons,
      status: "pending",
      edits: defaultEdits(settings, c.title),
    }));
    onProgress({ stage: "hooks", progress: 1, detail: `${project.clips.length} cortes encontrados` });
    await saveProject(project);

    if (settings.faceTracking && info.hasVideo && info.canDecodeVideo && project.clips.length) {
      try {
        project.faces = await trackFaces(
          file,
          project.clips.map((c) => ({ s: c.start, e: c.end })),
          2,
          (p) => onProgress({ stage: "faces", progress: p }),
        );
      } catch (err) {
        console.warn("face tracking failed", err);
      }
    }
    onProgress({ stage: "faces", progress: 1 });

    project.status = "ready";
    await saveProject(project);
    onProgress({ stage: "done", progress: 1 });
    return project;
  } catch (err) {
    project.status = "error";
    project.error = err instanceof Error ? err.message : String(err);
    await saveProject(project);
    throw err;
  }
}

async function refineWithAI(words: Project["words"], settings: ProjectSettings) {
  const sents = sentences(words);
  const preset = LENGTH_PRESETS[settings.clipLength];
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 55_000);
  try {
    const r = await fetch("/api/ai/clips", {
      method: "POST",
      headers: { "content-type": "application/json" },
      signal: ctrl.signal,
      body: JSON.stringify({
        sentences: sents.map((s, i) => ({ i, s: s.s, e: s.e, text: s.text })),
        minSec: preset.min,
        maxSec: preset.max,
        maxClips: settings.maxClips,
        keywords: settings.keywords,
      }),
    });
    if (!r.ok) return null;
    const data = (await r.json()) as { clips: { start_sentence: number; end_sentence: number; title: string; hook_type: HookType; score: number; reasons: string[] }[] };
    return data.clips
      .filter((c) => sents[c.start_sentence] && sents[c.end_sentence] && c.end_sentence >= c.start_sentence)
      .map((c) => ({
        start: Math.max(0, sents[c.start_sentence].s - 0.08),
        end: sents[c.end_sentence].e + 0.12,
        title: c.title.slice(0, 80),
        hook: c.hook_type,
        score: Math.max(0, Math.min(99, Math.round(c.score))),
        reasons: [...c.reasons.slice(0, 3), "escolhido pela IA"],
      }))
      .filter((c) => c.end - c.start >= 6);
  } finally {
    clearTimeout(timer);
  }
}
