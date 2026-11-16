import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { env } from "./env";

// Optional AI layer. The free heuristic engine always runs first; when an
// Anthropic key is configured, Claude re-ranks the candidates and writes
// titles/copy. Text only — the video never leaves the creator's device.

let client: Anthropic | null = null;
export function aiClient() {
  if (!env.anthropicKey) return null;
  client ??= new Anthropic({ apiKey: env.anthropicKey });
  return client;
}

const HOOKS = ["pergunta", "erro", "lista", "segredo", "historia", "polemica"] as const;

const ClipsSchema = z.object({
  clips: z.array(
    z.object({
      start_sentence: z.number().int(),
      end_sentence: z.number().int(),
      title: z.string(),
      hook_type: z.enum(HOOKS),
      score: z.number().int(),
      reasons: z.array(z.string()),
    }),
  ),
});

const CopySchema = z.object({
  titles: z.array(z.string()),
  caption: z.string(),
  hashtags: z.array(z.string()),
});

const SYSTEM_CLIPS = `Você é editor-chefe de vídeos curtos virais (TikTok, Reels, Shorts) no Brasil.
Recebe a transcrição numerada de um vídeo bruto e escolhe os trechos com maior chance de viralizar.

Critérios, em ordem:
1. Gancho forte nos 3 primeiros segundos: pergunta, número, quebra de padrão, segredo, erro comum, frase polêmica.
2. Faz sentido sozinho, sem o resto do vídeo. Nunca comece no meio de uma ideia.
3. Termina numa frase completa e de preferência com uma conclusão ou virada.
4. Emoção, utilidade prática ou curiosidade ao longo do trecho.

Regras:
- Use só os números de frase fornecidos; start_sentence <= end_sentence.
- Respeite a duração mínima e máxima informada.
- Não sobreponha trechos.
- title: chamada curta em português do Brasil (até 60 caracteres), no tom do criador, para aparecer na tela.
- score: potencial viral de 0 a 99.
- reasons: 2 ou 3 motivos curtos, em português, começando com letra minúscula.`;

export type SentenceIn = { i: number; s: number; e: number; text: string };

export async function rankClips(input: { sentences: SentenceIn[]; minSec: number; maxSec: number; maxClips: number; keywords?: string }) {
  const c = aiClient();
  if (!c) return null;
  const transcript = input.sentences.map((s) => `[${s.i}] (${s.s.toFixed(1)}–${s.e.toFixed(1)}s) ${s.text}`).join("\n");
  const ask = `Duração de cada corte: entre ${input.minSec} e ${input.maxSec} segundos.
Quantidade: até ${input.maxClips} cortes, do melhor para o pior.${input.keywords ? `\nPriorize trechos sobre: ${input.keywords}.` : ""}

Transcrição:
${transcript}`;

  const res = await c.beta.messages.parse({
    model: env.claudeModel,
    max_tokens: 8000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: SYSTEM_CLIPS,
    output_config: { effort: "low", format: betaZodOutputFormat(ClipsSchema) },
    messages: [{ role: "user", content: ask }],
  });
  if (res.stop_reason === "refusal") return null;
  return res.parsed_output?.clips ?? null;
}

export async function writeCopy(input: { title: string; text: string; platform?: string }) {
  const c = aiClient();
  if (!c) return null;
  const res = await c.beta.messages.parse({
    model: env.claudeModel,
    max_tokens: 3000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system:
      "Você escreve para criadores de conteúdo brasileiros. Tom natural, direto, sem clichês de marketing e sem emojis em excesso. Responda sempre em português do Brasil.",
    output_config: { effort: "low", format: betaZodOutputFormat(CopySchema) },
    messages: [
      {
        role: "user",
        content: `Corte de vídeo curto${input.platform ? ` para ${input.platform}` : ""}.
Título atual: ${input.title}
Fala do trecho: ${input.text}

Gere:
- titles: 5 ganchos diferentes para aparecer na tela nos 3 primeiros segundos (até 60 caracteres cada), variando o tipo (pergunta, número, segredo, erro, polêmica).
- caption: legenda do post (2 a 4 linhas curtas) terminando com uma chamada para comentar ou seguir.
- hashtags: 5 hashtags relevantes, sem o #.`,
      },
    ],
  });
  if (res.stop_reason === "refusal") return null;
  return res.parsed_output ?? null;
}

export function aiErrorMessage(err: unknown) {
  if (err instanceof Anthropic.AuthenticationError) return "Chave do Claude inválida.";
  if (err instanceof Anthropic.RateLimitError) return "Muitas requisições ao Claude agora. Tente em instantes.";
  if (err instanceof Anthropic.APIError) return `Erro do Claude (${err.status}).`;
  return "Falha ao falar com o Claude.";
}
