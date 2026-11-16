import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { addUsage, usageSummary } from "@/lib/usage";

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  return NextResponse.json(await usageSummary(session));
}

/** Used when the transcription runs on the device (no server call to meter). */
export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { seconds?: unknown };
  const seconds = Math.min(4 * 3600, Math.max(0, Number(body.seconds) || 0));
  if (!seconds) return NextResponse.json({ error: "Duração inválida" }, { status: 400 });
  const summary = await usageSummary(session);
  if (summary.remainingSeconds !== null && summary.remainingSeconds < seconds - 30) {
    return NextResponse.json({ error: "Limite de horas do plano atingido", code: "limit", summary }, { status: 402 });
  }
  await addUsage(session.uid, seconds, "local");
  return NextResponse.json(await usageSummary(session));
}
