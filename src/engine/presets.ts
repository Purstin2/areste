import { styleById } from "./captions";
import type { ClipEdits, FilterId, HookStyle, ProjectSettings, SfxPack, Transition, ZoomMode } from "./types";

// An edit preset is a whole "look": captions, camera, transitions, sound and color.

export type EditPreset = {
  id: string;
  name: string;
  description: string;
  captionStyle: string;
  zoomMode: ZoomMode;
  zoomStrength: number;
  transition: Transition;
  sfx: SfxPack;
  filter: FilterId;
  vignette: boolean;
  grain: boolean;
  hookStyle: HookStyle;
  keywordHighlight: boolean;
  emojis: boolean;
  progressBar: boolean;
  music: string | null;
};

export const EDIT_PRESETS: EditPreset[] = [
  {
    id: "viral",
    name: "Viral dinâmico",
    description: "Zoom a cada frase, flash nos cortes, efeitos sonoros e marca-texto",
    captionStyle: "marca-texto",
    zoomMode: "punch",
    zoomStrength: 0.6,
    transition: "flash",
    sfx: "viral",
    filter: "vibrante",
    vignette: false,
    grain: false,
    hookStyle: "card",
    keywordHighlight: true,
    emojis: false,
    progressBar: true,
    music: null,
  },
  {
    id: "hype",
    name: "Hype máximo",
    description: "Tudo no talo: zoom misto, emojis, sticker de gancho e impacto",
    captionStyle: "bomba",
    zoomMode: "mix",
    zoomStrength: 1,
    transition: "flash",
    sfx: "viral",
    filter: "vibrante",
    vignette: false,
    grain: false,
    hookStyle: "sticker",
    keywordHighlight: true,
    emojis: true,
    progressBar: true,
    music: "pop",
  },
  {
    id: "podcast",
    name: "Podcast limpo",
    description: "Câmera respirando devagar, karaokê discreto, sem efeitos",
    captionStyle: "karaoke",
    zoomMode: "push",
    zoomStrength: 0.35,
    transition: "none",
    sfx: "off",
    filter: "natural",
    vignette: false,
    grain: false,
    hookStyle: "minimal",
    keywordHighlight: false,
    emojis: false,
    progressBar: true,
    music: null,
  },
  {
    id: "storytelling",
    name: "Storytelling",
    description: "Tom de documentário: cor de cinema, vinheta, serifa e trilha de suspense",
    captionStyle: "cinema-serif",
    zoomMode: "push",
    zoomStrength: 0.5,
    transition: "fade",
    sfx: "suave",
    filter: "cinema",
    vignette: true,
    grain: true,
    hookStyle: "minimal",
    keywordHighlight: false,
    emojis: false,
    progressBar: false,
    music: "suspense",
  },
  {
    id: "educativo",
    name: "Educativo",
    description: "Destaque nas palavras-chave, zoom de ênfase e emojis que explicam",
    captionStyle: "empresario",
    zoomMode: "emphasis",
    zoomStrength: 0.6,
    transition: "zoom",
    sfx: "suave",
    filter: "natural",
    vignette: false,
    grain: false,
    hookStyle: "banner",
    keywordHighlight: true,
    emojis: true,
    progressBar: true,
    music: "leve",
  },
  {
    id: "gamer",
    name: "Gamer",
    description: "Neon, glitch nos cortes e sons de arcade",
    captionStyle: "gamer-neon",
    zoomMode: "mix",
    zoomStrength: 0.8,
    transition: "glitch",
    sfx: "gamer",
    filter: "drama",
    vignette: true,
    grain: false,
    hookStyle: "neon",
    keywordHighlight: true,
    emojis: false,
    progressBar: true,
    music: "pop",
  },
  {
    id: "noticia",
    name: "Notícia",
    description: "Faixa de manchete, chicote nos cortes e legenda de telejornal",
    captionStyle: "jornal",
    zoomMode: "off",
    zoomStrength: 0.3,
    transition: "whip",
    sfx: "suave",
    filter: "frio",
    vignette: false,
    grain: false,
    hookStyle: "banner",
    keywordHighlight: false,
    emojis: false,
    progressBar: true,
    music: null,
  },
  {
    id: "minimal",
    name: "Minimalista",
    description: "Só a fala e uma legenda limpa",
    captionStyle: "minimal",
    zoomMode: "off",
    zoomStrength: 0.2,
    transition: "none",
    sfx: "off",
    filter: "natural",
    vignette: false,
    grain: false,
    hookStyle: "minimal",
    keywordHighlight: false,
    emojis: false,
    progressBar: false,
    music: null,
  },
];

export const presetById = (id: string) => EDIT_PRESETS.find((p) => p.id === id) ?? EDIT_PRESETS[0];

export function applyPreset(edits: ClipEdits, id: string): ClipEdits {
  const p = presetById(id);
  return {
    ...edits,
    preset: p.id,
    captionStyle: p.captionStyle,
    wordsPerPage: styleById(p.captionStyle).words,
    zoomMode: p.zoomMode,
    zoomStrength: p.zoomStrength,
    transition: p.transition,
    sfx: p.sfx,
    filter: p.filter,
    vignette: p.vignette,
    grain: p.grain,
    hookStyle: p.hookStyle,
    showHookTitle: true,
    keywordHighlight: p.keywordHighlight,
    emojis: p.emojis,
    progressBar: p.progressBar,
    music: { ...edits.music, track: p.music },
  };
}

export function defaultEdits(settings: ProjectSettings, title: string): ClipEdits {
  const base: ClipEdits = {
    format: settings.format,
    preset: settings.editPreset || "viral",
    captionStyle: settings.captionStyle,
    captionY: settings.format === "16:9" ? 0.8 : 0.68,
    captionScale: 1,
    wordsPerPage: styleById(settings.captionStyle).words,
    uppercase: true,
    emojis: false,
    keywordHighlight: true,
    hookTitle: title,
    showHookTitle: true,
    hookStyle: "card",
    layout: "fill",
    reframe: settings.faceTracking ? "auto" : "center",
    manualX: 0.5,
    zoomMode: "punch",
    zoomStrength: 0.6,
    transition: "flash",
    sfx: "viral",
    filter: "vibrante",
    vignette: false,
    grain: false,
    removeSilence: settings.removeSilence,
    minSilence: 0.45,
    progressBar: true,
    cta: { enabled: true, text: settings.cta || "Siga para mais dicas", style: "pill" },
    music: { track: null, volume: 0.18, duck: true },
    wordEdits: {},
    hiddenWords: [],
    trimStart: 0,
    trimEnd: 0,
    manualCuts: [],
    splits: [],
  };
  const withPreset = applyPreset(base, base.preset);
  // the caption style picked on the upload screen wins over the preset's,
  // and a style learned from a reference video wins over both
  const o = settings.styleOverrides ?? {};
  return {
    ...withPreset,
    captionStyle: settings.captionStyle,
    wordsPerPage: styleById(settings.captionStyle).words,
    ...o,
    hookTitle: title,
    format: settings.format,
    captionY: settings.format === "16:9" ? 0.8 : (o.captionY ?? withPreset.captionY),
    cta: withPreset.cta,
    music: { ...withPreset.music, ...(o.music ?? {}) },
  };
}

/** Projects saved by older versions miss newer fields: fill them in. */
export function migrateEdits(e: Partial<ClipEdits> & { zoomPunch?: boolean; sfx?: unknown }): ClipEdits {
  const legacyZoom = typeof e.zoomPunch === "boolean" ? (e.zoomPunch ? "punch" : "off") : undefined;
  const sfx = typeof e.sfx === "string" ? (e.sfx as SfxPack) : e.sfx === true ? "viral" : "off";
  return {
    format: e.format ?? "9:16",
    preset: e.preset ?? "viral",
    captionStyle: e.captionStyle ?? "marca-texto",
    captionY: e.captionY ?? 0.68,
    captionScale: e.captionScale ?? 1,
    wordsPerPage: e.wordsPerPage ?? 3,
    uppercase: e.uppercase ?? true,
    emojis: e.emojis ?? false,
    keywordHighlight: e.keywordHighlight ?? true,
    hookTitle: e.hookTitle ?? "",
    showHookTitle: e.showHookTitle ?? true,
    hookStyle: e.hookStyle ?? "card",
    layout: e.layout ?? "fill",
    background: e.background,
    reframe: e.reframe ?? "auto",
    manualX: e.manualX ?? 0.5,
    zoomMode: e.zoomMode ?? legacyZoom ?? "punch",
    zoomStrength: e.zoomStrength ?? 0.6,
    transition: e.transition ?? "flash",
    sfx,
    filter: e.filter ?? "natural",
    vignette: e.vignette ?? false,
    grain: e.grain ?? false,
    removeSilence: e.removeSilence ?? true,
    minSilence: e.minSilence ?? 0.45,
    progressBar: e.progressBar ?? true,
    cta: e.cta ?? { enabled: true, text: "Siga para mais dicas", style: "pill" },
    music: e.music ?? { track: null, volume: 0.18, duck: true },
    wordEdits: e.wordEdits ?? {},
    hiddenWords: e.hiddenWords ?? [],
    trimStart: e.trimStart ?? 0,
    trimEnd: e.trimEnd ?? 0,
    manualCuts: e.manualCuts ?? [],
    splits: e.splits ?? [],
  };
}
