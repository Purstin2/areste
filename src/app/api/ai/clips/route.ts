import { NextResponse } from "next/server";
import { aiErrorMessage, rankClips, type SentenceIn } from "@/lib/ai";
import { env } from "@/lib/env";
import { getSession } from "@/lib/session";

export const maxDuration = 60;

export async function POST(req: Request) {
  if (!(await getSession())) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  if (!env.anthropicKey) return NextResponse.json({ error: "IA não configurada", code: "no_key" }, { status: 503 });

  const body = (await req.json().catch(() => null)) as {
    sentences?: SentenceIn[];
    minSec?: number;
    maxSec?: number;
    maxClips?: number;
    keywords?: string;
  } | null;
  if (!body?.sentences?.length) return NextResponse.json({ error: "Transcrição vazia" }, { status: 400 });

  try {
    const clips = await rankClips({
      sentences: body.sentences.slice(0, 1500),
      minSec: body.minSec ?? 18,
      maxSec: body.maxSec ?? 75,
      maxClips: Math.min(20, body.maxClips ?? 10),
      keywords: body.keywords,
    });
    if (!clips) return NextResponse.json({ error: "Sem resposta da IA" }, { status: 502 });
    return NextResponse.json({ clips });
  } catch (err) {
    return NextResponse.json({ error: aiErrorMessage(err) }, { status: 502 });
  }
}
