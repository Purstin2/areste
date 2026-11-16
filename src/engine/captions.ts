import type { Word } from "./types";

export type CaptionFont = "anton" | "montserrat" | "archivo" | "luckiest" | "bebas" | "poppins" | "bricolage";

export type CaptionStyle = {
  id: string;
  name: string;
  tag: "Destaque" | "Clássico" | "Story" | "Divertido";
  font: CaptionFont;
  weight: number;
  size: number; // fraction of frame width
  uppercase: boolean;
  color: string;
  dim?: string; // color of words not spoken yet
  stroke?: { color: string; width: number }; // width as fraction of font size
  shadow?: { color: string; blur: number; y: number };
  active: { kind: "box" | "color" | "none" | "underline"; color: string; text?: string; scale: number };
  block?: { color: string; text: string; radius: number };
  words: number;
  isNew?: boolean;
};

export const CAPTION_STYLES: CaptionStyle[] = [
  {
    id: "marca-texto",
    name: "Marca-texto",
    tag: "Destaque",
    font: "montserrat",
    weight: 900,
    size: 0.074,
    uppercase: true,
    color: "#ffffff",
    stroke: { color: "#000000", width: 0.16 },
    shadow: { color: "rgba(0,0,0,.45)", blur: 0, y: 0.06 },
    active: { kind: "box", color: "#FFD447", text: "#120d07", scale: 1.06 },
    words: 3,
    isNew: true,
  },
  {
    id: "impacto",
    name: "Impacto",
    tag: "Destaque",
    font: "anton",
    weight: 400,
    size: 0.092,
    uppercase: true,
    color: "#ffffff",
    stroke: { color: "#000000", width: 0.2 },
    shadow: { color: "rgba(0,0,0,.6)", blur: 0, y: 0.07 },
    active: { kind: "color", color: "#FFE81A", scale: 1.1 },
    words: 2,
  },
  {
    id: "tomate",
    name: "Tomate",
    tag: "Destaque",
    font: "anton",
    weight: 400,
    size: 0.088,
    uppercase: true,
    color: "#ffffff",
    stroke: { color: "#000000", width: 0.14 },
    active: { kind: "box", color: "#FF5B3A", text: "#170804", scale: 1.05 },
    words: 3,
    isNew: true,
  },
  {
    id: "neon",
    name: "Neon",
    tag: "Destaque",
    font: "poppins",
    weight: 800,
    size: 0.07,
    uppercase: true,
    color: "#ffffff",
    shadow: { color: "rgba(0,0,0,.7)", blur: 0.25, y: 0.04 },
    active: { kind: "color", color: "#5FE0A8", scale: 1.08 },
    words: 3,
  },
  {
    id: "karaoke",
    name: "Karaokê",
    tag: "Clássico",
    font: "montserrat",
    weight: 900,
    size: 0.068,
    uppercase: true,
    color: "#ffffff",
    dim: "rgba(255,255,255,.45)",
    stroke: { color: "#000000", width: 0.12 },
    active: { kind: "color", color: "#FFD447", scale: 1 },
    words: 5,
  },
  {
    id: "pop",
    name: "Pop",
    tag: "Divertido",
    font: "luckiest",
    weight: 400,
    size: 0.082,
    uppercase: true,
    color: "#ffffff",
    stroke: { color: "#111111", width: 0.22 },
    shadow: { color: "rgba(0,0,0,.55)", blur: 0, y: 0.08 },
    active: { kind: "color", color: "#FF7AB6", scale: 1.16 },
    words: 2,
  },
  {
    id: "gamer",
    name: "Gamer",
    tag: "Divertido",
    font: "bebas",
    weight: 400,
    size: 0.1,
    uppercase: true,
    color: "#ffffff",
    stroke: { color: "#000000", width: 0.14 },
    shadow: { color: "rgba(0,0,0,.6)", blur: 0, y: 0.06 },
    active: { kind: "color", color: "#C6F432", scale: 1.12 },
    words: 2,
  },
  {
    id: "story",
    name: "Story",
    tag: "Story",
    font: "bricolage",
    weight: 800,
    size: 0.058,
    uppercase: false,
    color: "#111111",
    block: { color: "#ffffff", text: "#111111", radius: 0.22 },
    active: { kind: "underline", color: "#FF5B3A", scale: 1 },
    words: 5,
  },
  {
    id: "classico",
    name: "Clássico",
    tag: "Clássico",
    font: "archivo",
    weight: 400,
    size: 0.056,
    uppercase: false,
    color: "#ffffff",
    shadow: { color: "rgba(0,0,0,.85)", blur: 0.3, y: 0.05 },
    active: { kind: "none", color: "#ffffff", scale: 1 },
    words: 6,
  },
  {
    id: "minimal",
    name: "Minimal",
    tag: "Clássico",
    font: "poppins",
    weight: 700,
    size: 0.05,
    uppercase: false,
    color: "#ffffff",
    shadow: { color: "rgba(0,0,0,.7)", blur: 0.35, y: 0.03 },
    active: { kind: "color", color: "#FFD447", scale: 1 },
    words: 4,
  },
];

export const styleById = (id: string) => CAPTION_STYLES.find((s) => s.id === id) ?? CAPTION_STYLES[0];

export type CaptionWord = { i: number; text: string; s: number; e: number };
export type CaptionPage = { words: CaptionWord[]; s: number; e: number };

const EMOJI: [RegExp, string][] = [
  [/dinheiro|grana|r\$|reais|salário/i, "💸"],
  [/erro|errado|cuidado|pare/i, "⚠️"],
  [/segredo|ninguém/i, "🤫"],
  [/fogo|viral|explodiu|bomb/i, "🔥"],
  [/ideia|dica|truque/i, "💡"],
  [/rir|engraçad|kkk/i, "😂"],
  [/amor|amo|coração/i, "❤️"],
  [/tempo|hora|rápido/i, "⏱️"],
  [/crescer|subir|aumentar/i, "📈"],
];

export function emojiFor(text: string) {
  for (const [re, e] of EMOJI) if (re.test(text)) return e;
  return null;
}

/** Group words into short "pages", breaking on sentence ends and pauses. */
export function paginate(words: CaptionWord[], perPage: number, maxChars = 22): CaptionPage[] {
  const pages: CaptionPage[] = [];
  let cur: CaptionWord[] = [];
  const flush = () => {
    if (cur.length) pages.push({ words: cur, s: cur[0].s, e: cur[cur.length - 1].e });
    cur = [];
  };
  for (let k = 0; k < words.length; k++) {
    const w = words[k];
    const chars = cur.reduce((n, x) => n + x.text.length + 1, 0) + w.text.length;
    if (cur.length && (cur.length >= perPage || chars > maxChars || w.s - cur[cur.length - 1].e > 0.35)) flush();
    cur.push(w);
    if (/[.!?…]$/.test(w.text)) flush();
  }
  flush();
  return pages;
}

export function captionWords(all: Word[], from: number, to: number, edits: { wordEdits: Record<number, string>; hiddenWords: number[] }, extraHidden?: Set<number>) {
  const hidden = new Set(edits.hiddenWords);
  const out: CaptionWord[] = [];
  for (let i = 0; i < all.length; i++) {
    const w = all[i];
    if (w.e < from || w.s > to) continue;
    if (hidden.has(i) || extraHidden?.has(i)) continue;
    const text = (edits.wordEdits[i] ?? w.w).trim();
    if (!text) continue;
    out.push({ i, text, s: w.s, e: w.e });
  }
  return out;
}
