import type { HookType } from "@/lib/social";
import { sentences, type Sentence } from "./analysis";
import { LENGTH_PRESETS, type ClipLength, type Range, type Word } from "./types";

// The free, deterministic clip finder. It reads the transcript and the voice
// energy the way an editor would: a strong first line, a complete thought,
// a clean ending. An optional LLM pass can re-rank on top of this.

type Pattern = { re: RegExp; w: number; hook?: HookType; why: string };

const PATTERNS: Pattern[] = [
  { re: /\?\s*$/, w: 1.4, hook: "pergunta", why: "abre com uma pergunta" },
  { re: /^(você|vc) (sabia|já|sabe|tem|precisa|está|tá)/i, w: 1.3, hook: "pergunta", why: "fala direto com quem assiste" },
  { re: /^(por ?que|como|quanto|qual|o que|quem|será que)\b/i, w: 1.0, hook: "pergunta", why: "desperta curiosidade" },
  { re: /ningu[eé]m (te )?(conta|fala|sabe|percebe)/i, w: 1.6, hook: "segredo", why: "promete um segredo" },
  { re: /\b(segredo|truque|macete|hack)\b/i, w: 1.3, hook: "segredo", why: "promete um segredo" },
  { re: /\b(erro|errado|errando|erros)\b/i, w: 1.3, hook: "erro", why: "aponta um erro comum" },
  { re: /^(pare|para) de\b|\bnunca (mais )?(faça|faz|use|compre)/i, w: 1.5, hook: "erro", why: "quebra de padrão (ordem direta)" },
  { re: /\b(\d+|dois|duas|três|quatro|cinco|sete|dez) (coisas|dicas|passos|hábitos|erros|motivos|formas|apps|sinais|regras|perguntas|segredos)/i, w: 1.3, hook: "lista", why: "promete uma lista" },
  { re: /\b(verdade|mentira|ninguém fala|polêmic|odeio|discordo|ninguém tem coragem)/i, w: 1.2, hook: "polemica", why: "tom polêmico" },
  { re: /^(quando eu|eu (era|tinha|estava|quase)|um dia|minha história|lembro)/i, w: 1.0, hook: "historia", why: "começa uma história pessoal" },
  { re: /\b(mudou (minha|a minha) vida|mudou tudo|virou o jogo|explodiu|viralizou)\b/i, w: 1.1, why: "promete transformação" },
  { re: /\b(R\$ ?\d|mil reais|milhão|milhões|dinheiro|salário|grana)\b/i, w: 0.8, why: "fala de dinheiro" },
  { re: /\b(melhor|pior|maior|menor|único|mais rápido|mais fácil)\b/i, w: 0.6, why: "superlativo" },
  { re: /\b(mas|só que|porém|na verdade)\b/i, w: 0.35, why: "tem virada (contraste)" },
  { re: /\b(imagina|olha só|presta atenção|escuta|atenção)\b/i, w: 0.7, why: "chama atenção" },
];

const WEAK_END = /\b(e|mas|então|porque|que|tipo|né|aí|daí|ou|com|de|para|pra)\s*$/i;

export type Candidate = {
  start: number;
  end: number;
  title: string;
  hook: HookType;
  score: number;
  reasons: string[];
};

function classify(text: string): { hook: HookType; score: number; reasons: string[] } {
  let score = 0;
  const reasons = new Set<string>();
  const votes: Partial<Record<HookType, number>> = {};
  for (const p of PATTERNS) {
    if (p.re.test(text)) {
      score += p.w;
      reasons.add(p.why);
      if (p.hook) votes[p.hook] = (votes[p.hook] ?? 0) + p.w;
    }
  }
  const words = text.split(/\s+/).length;
  if (words >= 4 && words <= 16) score += 0.4;
  if (words > 30) score -= 0.6;
  const hook = (Object.entries(votes).sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))[0]?.[0] as HookType) ?? (/\?/.test(text) ? "pergunta" : "historia");
  return { hook, score, reasons: [...reasons] };
}

function energyAt(energy: number[], s: number, e: number, hop = 0.1) {
  const a = Math.max(0, Math.floor(s / hop));
  const b = Math.min(energy.length, Math.ceil(e / hop));
  if (b <= a) return -60;
  let sum = 0;
  for (let i = a; i < b; i++) sum += energy[i];
  return sum / (b - a);
}

function titleFrom(text: string) {
  let t = text.replace(/\s+/g, " ").trim();
  t = t.replace(/^(então|bom|e aí|olha|gente|galera|tipo|né|é),?\s+/i, "");
  if (t.length > 64) t = `${t.slice(0, 61).replace(/\s+\S*$/, "")}…`;
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export function findClips(opts: {
  words: Word[];
  energy: number[];
  duration: number;
  length: ClipLength;
  maxClips: number;
  keywords?: string;
  exclude?: Range[];
}): Candidate[] {
  const { words, energy, length, maxClips } = opts;
  const preset = LENGTH_PRESETS[length];
  const sents = sentences(words);
  if (!sents.length) return [];

  const meanE = energy.reduce((s, x) => s + x, 0) / Math.max(1, energy.length);
  const sdE = Math.sqrt(energy.reduce((s, x) => s + (x - meanE) ** 2, 0) / Math.max(1, energy.length)) || 1;
  const kw = (opts.keywords ?? "")
    .toLowerCase()
    .split(/[,;]+/)
    .map((k) => k.trim())
    .filter(Boolean);

  const scored = sents.map((s) => {
    const c = classify(s.text);
    const z = (energyAt(energy, s.s, s.e) - meanE) / sdE;
    const kwHit = kw.length && kw.some((k) => s.text.toLowerCase().includes(k)) ? 1.6 : 0;
    return { ...s, ...c, z, kwHit, hookScore: c.score + Math.max(0, z) * 0.5 + kwHit };
  });

  const candidates: Candidate[] = [];
  const ordered = [...scored].sort((a, b) => b.hookScore - a.hookScore);
  const starts = ordered.slice(0, Math.max(12, Math.ceil(scored.length * 0.45)));

  for (const first of starts) {
    const i = scored.indexOf(first);
    let best: { end: number; j: number; value: number } | null = null;
    let density = 0;
    for (let j = i; j < scored.length; j++) {
      const dur = scored[j].e - first.s;
      if (dur > preset.max) break;
      density += scored[j].hookScore;
      if (dur < preset.min) continue;
      const text = scored[j].text;
      const clean = !WEAK_END.test(text) && /[.!?…]["”]?$/.test(text.trim());
      const closeToIdeal = 1 - Math.min(1, Math.abs(dur - preset.ideal) / preset.ideal);
      const value = density / (j - i + 1) + (clean ? 0.9 : 0) + closeToIdeal * 0.6;
      if (!best || value > best.value) best = { end: scored[j].e, j, value };
    }
    if (!best) continue;
    const span = scored.slice(i, best.j + 1);
    const energyBoost = Math.max(0, span.reduce((s, x) => s + x.z, 0) / span.length);
    const reasons = new Set<string>(first.reasons);
    if (energyBoost > 0.35) reasons.add("pico de energia na voz");
    if (/[.!?…]["”]?$/.test(span[span.length - 1].text.trim())) reasons.add("termina com a ideia completa");
    if (first.kwHit) reasons.add("fala sobre o tema que você buscou");
    const raw = first.hookScore * 1.6 + best.value + energyBoost * 0.8;
    candidates.push({
      start: Math.max(0, first.s - 0.08),
      end: best.end + 0.12,
      title: titleFrom(first.text),
      hook: first.hook,
      score: raw,
      reasons: [...reasons].slice(0, 4),
    });
  }

  // normalize to 0-99 and drop overlaps (keep the strongest)
  const maxRaw = Math.max(...candidates.map((c) => c.score), 1);
  const minRaw = Math.min(...candidates.map((c) => c.score), 0);
  const norm = candidates
    .map((c) => ({ ...c, score: Math.round(62 + ((c.score - minRaw) / (maxRaw - minRaw || 1)) * 37) }))
    .sort((a, b) => b.score - a.score);

  const picked: Candidate[] = [];
  for (const c of norm) {
    const overlaps = picked.some((p) => Math.min(p.end, c.end) - Math.max(p.start, c.start) > 0.3 * (c.end - c.start));
    if (!overlaps) picked.push(c);
    if (picked.length >= maxClips) break;
  }
  return picked.sort((a, b) => b.score - a.score);
}

/** Fallback when there is no transcript: cut on silences into evenly sized clips. */
export function findClipsBySilence(opts: { duration: number; silences: Range[]; energy: number[]; length: ClipLength; maxClips: number }): Candidate[] {
  const preset = LENGTH_PRESETS[opts.length];
  const out: Candidate[] = [];
  let s = 0;
  let k = 1;
  while (s < opts.duration - preset.min && out.length < opts.maxClips) {
    const target = s + preset.ideal;
    const cut = opts.silences.find((r) => r.s > s + preset.min && r.s < s + preset.max && Math.abs(r.s - target) < preset.ideal * 0.5);
    const e = cut ? cut.s + 0.1 : Math.min(opts.duration, s + preset.ideal);
    const z = energyAt(opts.energy, s, e);
    out.push({ start: s, end: e, title: `Trecho ${k++}`, hook: "historia", score: Math.round(60 + Math.min(30, Math.max(0, z + 60) / 2)), reasons: ["cortado nas pausas naturais"] });
    s = cut ? cut.e - 0.1 : e;
  }
  return out.sort((a, b) => b.score - a.score);
}

/** "Corte completo": the whole video, in consecutive clips that start and end on sentences. */
export function splitWholeVideo(opts: { words: Word[]; energy: number[]; length: ClipLength }): Candidate[] {
  const preset = LENGTH_PRESETS[opts.length];
  const sents = sentences(opts.words);
  const out: Candidate[] = [];
  let i = 0;
  while (i < sents.length) {
    let j = i;
    while (j + 1 < sents.length && sents[j + 1].e - sents[i].s <= preset.max && (sents[j].e - sents[i].s < preset.ideal || !/[.!?…]["”]?$/.test(sents[j].text.trim()))) j++;
    const first = sents[i];
    const c = classify(first.text);
    out.push({
      start: Math.max(0, first.s - 0.08),
      end: sents[j].e + 0.12,
      title: titleFrom(first.text),
      hook: c.hook,
      score: Math.round(60 + Math.min(39, c.score * 12)),
      reasons: c.reasons.length ? c.reasons.slice(0, 3) : ["parte do vídeo completo"],
    });
    i = j + 1;
  }
  return out;
}

export { sentences, type Sentence };
