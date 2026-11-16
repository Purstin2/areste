import { NextResponse } from "next/server";
import { CAPTION_STYLES } from "@/engine/captions";
import { EDIT_PRESETS } from "@/engine/presets";
import { LLMError, visionJSON, visionProvider } from "@/lib/llm";
import { getSession } from "@/lib/session";

export const maxDuration = 60;

const ZOOM = ["off", "punch", "emphasis", "push", "mix"] as const;
const TRANSITION = ["none", "flash", "zoom", "whip", "glitch", "fade"] as const;
const FILTER = ["natural", "vibrante", "quente", "frio", "cinema", "pb", "retro", "drama"] as const;
const HOOK = ["card", "banner", "sticker", "neon", "minimal"] as const;
const SFX = ["off", "suave", "viral", "gamer"] as const;

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["captionStyle", "preset", "zoomMode", "transition", "filter", "hookStyle", "sfx", "captionPosition", "wordsPerPage", "uppercase", "emojis", "keywordHighlight", "summary"],
  properties: {
    captionStyle: { type: "string" },
    preset: { type: "string" },
    zoomMode: { type: "string", enum: [...ZOOM] },
    transition: { type: "string", enum: [...TRANSITION] },
    filter: { type: "string", enum: [...FILTER] },
    hookStyle: { type: "string", enum: [...HOOK] },
    sfx: { type: "string", enum: [...SFX] },
    captionPosition: { type: "string", enum: ["top", "middle", "bottom"] },
    wordsPerPage: { type: "integer" },
    uppercase: { type: "boolean" },
    emojis: { type: "boolean" },
    keywordHighlight: { type: "boolean" },
    summary: { type: "string" },
  },
};

type Out = {
  captionStyle: string;
  preset: string;
  zoomMode: (typeof ZOOM)[number];
  transition: (typeof TRANSITION)[number];
  filter: (typeof FILTER)[number];
  hookStyle: (typeof HOOK)[number];
  sfx: (typeof SFX)[number];
  captionPosition: "top" | "middle" | "bottom";
  wordsPerPage: number;
  uppercase: boolean;
  emojis: boolean;
  keywordHighlight: boolean;
  summary: string;
};

const oneOf = <T extends string>(v: unknown, list: readonly T[], fallback: T): T => (list.includes(v as T) ? (v as T) : fallback);

export async function POST(req: Request) {
  if (!(await getSession())) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  if (!visionProvider()) return NextResponse.json({ error: "IA não configurada", code: "no_key" }, { status: 503 });
  const body = (await req.json().catch(() => null)) as { frames?: string[]; cutsPerMinute?: number; avgShot?: number; motion?: number; vertical?: boolean } | null;
  const frames = (body?.frames ?? []).filter((f) => typeof f === "string" && f.startsWith("data:image/") && f.length < 400_000).slice(0, 4);
  if (!frames.length) return NextResponse.json({ error: "Envie quadros do vídeo" }, { status: 400 });
  const cpm = Math.max(0, Number(body?.cutsPerMinute) || 0);

  const styles = CAPTION_STYLES.map((s) => `${s.id} (${s.name}, ${s.tag}, fonte ${s.font}${s.uppercase ? ", caixa alta" : ""}, destaque ${s.active.kind} ${s.active.color})`).join("; ");
  const presets = EDIT_PRESETS.map((p) => `${p.id}: ${p.description}`).join("; ");
  const prompt = `Estes são 4 quadros de um vídeo curto de referência que o criador quer imitar.
Medidas do vídeo: ${cpm} cortes por minuto, plano médio de ${body?.avgShot ?? "?"} s, movimento ${body?.motion ?? "?"} (0 a 1), formato ${body?.vertical ? "vertical" : "horizontal"}.

Escolha a configuração do Clipo que mais se parece com a edição desse vídeo:
- captionStyle: o id do estilo de legenda mais parecido com a legenda que aparece nos quadros (fonte, cor, contorno, caixa, destaque). Lista: ${styles}
- preset: o id da receita de edição mais próxima. Lista: ${presets}
- zoomMode: off, punch (zoom a cada frase), emphasis (soco de zoom), push (aproximação lenta), mix.
- transition: none, flash, zoom, whip, glitch, fade — vídeos com muitos cortes por minuto costumam usar flash/zoom/whip.
- filter: a cor do vídeo (natural, vibrante, quente, frio, cinema, pb, retro, drama).
- hookStyle: como o título/gancho aparece na tela (card, banner, sticker, neon, minimal).
- sfx: off, suave, viral ou gamer.
- captionPosition: onde fica a legenda.
- wordsPerPage: quantas palavras aparecem por vez na legenda (1 a 6).
- uppercase, emojis, keywordHighlight: o que você vê nos quadros.
- summary: uma frase em português do Brasil explicando o estilo que você reconheceu.`;

  try {
    const out = await visionJSON<Partial<Out>>({
      system: "Você é um editor de vídeos curtos que reconhece estilos de edição. Responda só com o JSON pedido.",
      prompt,
      images: frames,
      schema: SCHEMA,
      name: "reference_style",
      maxTokens: 900,
    });
    const ids = new Set(CAPTION_STYLES.map((s) => s.id));
    const presetIds = new Set(EDIT_PRESETS.map((p) => p.id));
    let zoomMode = oneOf(out.zoomMode, ZOOM, "punch");
    let transition = oneOf(out.transition, TRANSITION, "flash");
    // the measured rhythm wins over a guess from four still frames
    if (cpm >= 18 && zoomMode === "off") zoomMode = "punch";
    if (cpm >= 18 && transition === "none") transition = "flash";
    if (cpm > 0 && cpm < 5 && (transition === "flash" || transition === "glitch")) transition = "fade";
    const result = {
      captionStyle: ids.has(String(out.captionStyle)) ? String(out.captionStyle) : "marca-texto",
      preset: presetIds.has(String(out.preset)) ? String(out.preset) : "viral",
      zoomMode,
      transition,
      filter: oneOf(out.filter, FILTER, "natural"),
      hookStyle: oneOf(out.hookStyle, HOOK, "card"),
      sfx: oneOf(out.sfx, SFX, cpm >= 15 ? "viral" : "suave"),
      captionY: out.captionPosition === "top" ? 0.24 : out.captionPosition === "middle" ? 0.5 : 0.7,
      wordsPerPage: Math.max(1, Math.min(6, Math.round(Number(out.wordsPerPage) || 3))),
      uppercase: out.uppercase !== false,
      emojis: Boolean(out.emojis),
      keywordHighlight: out.keywordHighlight !== false,
      minSilence: cpm >= 20 ? 0.3 : cpm >= 10 ? 0.45 : 0.7,
      summary: String(out.summary ?? "").slice(0, 240),
    };
    return NextResponse.json({ provider: visionProvider()?.label, style: result, measured: { cutsPerMinute: cpm, avgShot: body?.avgShot ?? null } });
  } catch (err) {
    const status = err instanceof LLMError ? err.status : 502;
    return NextResponse.json({ error: err instanceof Error ? err.message : "Falha na IA" }, { status });
  }
}
