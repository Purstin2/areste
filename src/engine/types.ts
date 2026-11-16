import type { HookType } from "@/lib/social";

export type Word = { w: string; s: number; e: number };
export type Range = { s: number; e: number };
export type FaceSample = { t: number; x: number; y: number; w: number; h: number; score: number };

export type Format = "9:16" | "16:9" | "1:1" | "4:5";
export type ClipLength = "auto" | "short" | "medium" | "long" | "xl";
export type Layout = "fill" | "blur" | "split";

export type ClipStatus = "pending" | "approved" | "rejected" | "exported" | "scheduled" | "published";

export type ClipEdits = {
  format: Format;
  captionStyle: string;
  captionY: number; // 0..1 of frame height (center of caption block)
  captionScale: number;
  wordsPerPage: number;
  uppercase: boolean;
  emojis: boolean;
  hookTitle: string;
  showHookTitle: boolean;
  layout: Layout;
  background?: string; // split layout: bottom half
  reframe: "auto" | "center" | "manual";
  manualX: number; // 0..1 crop center when manual
  zoomPunch: boolean;
  removeSilence: boolean;
  minSilence: number; // seconds
  progressBar: boolean;
  cta: { enabled: boolean; text: string; style: "pill" | "card" | "arrow" };
  music: { track: string | null; volume: number; duck: boolean };
  wordEdits: Record<number, string>;
  hiddenWords: number[];
  trimStart: number; // seconds, offsets relative to clip.start/end
  trimEnd: number;
  sfx: boolean;
};

export type Clip = {
  id: string;
  start: number;
  end: number;
  title: string;
  hook: HookType;
  score: number;
  reasons: string[];
  status: ClipStatus;
  feedback?: "up" | "down";
  scheduledAt?: string;
  platforms?: string[];
  edits: ClipEdits;
};

export type ProjectSettings = {
  language: "pt" | "en" | "es";
  clipLength: ClipLength;
  format: Format;
  captionStyle: string;
  faceTracking: boolean;
  removeSilence: boolean;
  removeFillers: boolean;
  removeRetakes: boolean;
  keywords: string;
  maxClips: number;
  useAI?: boolean;
  wholeVideo?: boolean;
};

export type Project = {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  file: { name: string; size: number; type: string; duration: number; width: number; height: number };
  status: "processing" | "ready" | "error";
  error?: string;
  settings: ProjectSettings;
  words: Word[];
  silences: Range[];
  energy: number[]; // dB, one value per 100 ms
  faces: FaceSample[];
  fillers: number[]; // indexes of filler words
  retakes: Range[]; // ranges of repeated takes (to remove)
  clips: Clip[];
  transcriptSource: "whisper" | "local" | "none";
  thumb?: string; // small jpeg data url
};

export const LENGTH_PRESETS: Record<ClipLength, { label: string; hint: string; min: number; max: number; ideal: number }> = {
  auto: { label: "Automático", hint: "o Clipo escolhe por trecho", min: 18, max: 75, ideal: 40 },
  short: { label: "Até 30 s", hint: "viral rápido", min: 12, max: 32, ideal: 24 },
  medium: { label: "30–60 s", hint: "padrão Reels/TikTok", min: 28, max: 62, ideal: 45 },
  long: { label: "60–90 s", hint: "monetização TikTok (>1 min)", min: 58, max: 92, ideal: 72 },
  xl: { label: "Até 3 min", hint: "profundo, máx. Reels/Shorts", min: 80, max: 178, ideal: 120 },
};

export const FORMAT_RATIO: Record<Format, number> = { "9:16": 9 / 16, "16:9": 16 / 9, "1:1": 1, "4:5": 4 / 5 };

export function defaultEdits(settings: ProjectSettings, title: string): ClipEdits {
  return {
    format: settings.format,
    captionStyle: settings.captionStyle,
    captionY: settings.format === "16:9" ? 0.8 : 0.68,
    captionScale: 1,
    wordsPerPage: 3,
    uppercase: true,
    emojis: false,
    hookTitle: title,
    showHookTitle: true,
    layout: "fill",
    reframe: settings.faceTracking ? "auto" : "center",
    manualX: 0.5,
    zoomPunch: true,
    removeSilence: settings.removeSilence,
    minSilence: 0.45,
    progressBar: true,
    cta: { enabled: true, text: "Siga para mais dicas", style: "pill" },
    music: { track: null, volume: 0.18, duck: true },
    wordEdits: {},
    hiddenWords: [],
    trimStart: 0,
    trimEnd: 0,
    sfx: false,
  };
}
