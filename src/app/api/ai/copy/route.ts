import { NextResponse } from "next/server";
import { aiErrorMessage, writeCopy } from "@/lib/ai";
import { env } from "@/lib/env";
import { getSession } from "@/lib/session";

export const maxDuration = 60;

export async function POST(req: Request) {
  if (!(await getSession())) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  if (!env.anthropicKey) return NextResponse.json({ error: "IA não configurada", code: "no_key" }, { status: 503 });
  const body = (await req.json().catch(() => null)) as { title?: string; text?: string; platform?: string } | null;
  if (!body?.text) return NextResponse.json({ error: "Texto do corte ausente" }, { status: 400 });
  try {
    const copy = await writeCopy({ title: body.title ?? "", text: body.text.slice(0, 6000), platform: body.platform });
    if (!copy) return NextResponse.json({ error: "Sem resposta da IA" }, { status: 502 });
    return NextResponse.json(copy);
  } catch (err) {
    return NextResponse.json({ error: aiErrorMessage(err) }, { status: 502 });
  }
}
