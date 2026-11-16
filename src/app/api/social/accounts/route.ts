import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { getSession } from "@/lib/session";
import { disconnect, listAccounts } from "@/lib/zernio";
import { socialError, socialSession } from "../_shared";

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  if (session.role === "demo" || !env.zernioKey) return NextResponse.json({ configured: Boolean(env.zernioKey), demo: session.role === "demo", accounts: [] });
  try {
    return NextResponse.json({ configured: true, demo: false, accounts: await listAccounts(session.uid) });
  } catch (err) {
    return socialError(err);
  }
}

export async function DELETE(req: Request) {
  const g = await socialSession();
  if ("error" in g) return g.error;
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Conta ausente" }, { status: 400 });
  try {
    await disconnect(g.session.uid, id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return socialError(err);
  }
}
