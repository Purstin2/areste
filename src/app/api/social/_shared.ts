import "server-only";
import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { getSession } from "@/lib/session";
import { ZernioError } from "@/lib/zernio";

/** Session + configuration guard shared by the social routes. */
export async function socialSession() {
  const session = await getSession();
  if (!session) return { error: NextResponse.json({ error: "Não autenticado" }, { status: 401 }) } as const;
  if (session.role === "demo") return { error: NextResponse.json({ error: "Conecte suas redes com a sua conta de assinante — a demonstração não publica.", code: "demo" }, { status: 403 }) } as const;
  if (!env.zernioKey) return { error: NextResponse.json({ error: "Publicação automática não configurada", code: "not_configured" }, { status: 503 }) } as const;
  return { session } as const;
}

export function socialError(err: unknown) {
  const status = err instanceof ZernioError ? (err.status >= 400 && err.status < 600 ? err.status : 502) : 502;
  const message = err instanceof Error ? err.message : "Falha ao falar com as redes";
  return NextResponse.json({ error: message }, { status });
}
