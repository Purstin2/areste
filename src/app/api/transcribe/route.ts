import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { getSession } from "@/lib/session";

export const maxDuration = 60;

type ProviderWord = { word: string; start: number; end: number };
type ProviderSegment = { text: string; start: number; end: number };

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^\p{L}\p{N}]/gu, "");

/** Word timestamps come without punctuation; borrow it from the segment text. */
function punctuate(words: ProviderWord[], segments: ProviderSegment[]) {
  const out = words.map((w) => ({ w: w.word.trim(), s: w.start, e: w.end }));
  let wi = 0;
  for (const seg of segments) {
    const tokens = seg.text.trim().split(/\s+/).filter(Boolean);
    for (const tok of tokens) {
      const n = norm(tok);
      if (!n) continue;
      for (let k = wi; k < Math.min(out.length, wi + 4); k++) {
        if (norm(out[k].w) === n) {
          out[k].w = tok;
          wi = k + 1;
          break;
        }
      }
    }
  }
  return out;
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  const provider = env.groqKey
    ? { url: "https://api.groq.com/openai/v1/audio/transcriptions", key: env.groqKey, model: "whisper-large-v3-turbo" }
    : env.openaiKey
      ? { url: "https://api.openai.com/v1/audio/transcriptions", key: env.openaiKey, model: "whisper-1" }
      : null;
  if (!provider) {
    return NextResponse.json(
      { error: "Transcrição não configurada", code: "no_provider" },
      { status: 503 },
    );
  }

  const form = await req.formData();
  const file = form.get("file");
  const language = String(form.get("language") ?? "pt");
  if (!(file instanceof Blob)) return NextResponse.json({ error: "Arquivo de áudio ausente" }, { status: 400 });

  const body = new FormData();
  body.append("file", file, "audio.wav");
  body.append("model", provider.model);
  body.append("response_format", "verbose_json");
  body.append("timestamp_granularities[]", "word");
  body.append("timestamp_granularities[]", "segment");
  body.append("language", language);
  body.append("temperature", "0");

  const r = await fetch(provider.url, { method: "POST", headers: { authorization: `Bearer ${provider.key}` }, body });
  if (!r.ok) {
    const detail = await r.text().catch(() => "");
    return NextResponse.json({ error: "Falha na transcrição", status: r.status, detail: detail.slice(0, 300) }, { status: r.status === 429 ? 429 : 502 });
  }
  const data = (await r.json()) as { text?: string; words?: ProviderWord[]; segments?: ProviderSegment[] };
  const words = punctuate(data.words ?? [], data.segments ?? []);
  return NextResponse.json({ words, text: data.text ?? "" });
}
