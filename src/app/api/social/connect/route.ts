import { NextResponse } from "next/server";
import { planById } from "@/lib/plans";
import { planOf } from "@/lib/usage";
import { connectUrl, isSocialPlatform, listAccounts } from "@/lib/zernio";
import { socialError, socialSession } from "../_shared";

/** Returns the network's official login page for this member. */
export async function GET(req: Request) {
  const g = await socialSession();
  if ("error" in g) return g.error;
  const url = new URL(req.url);
  const platform = url.searchParams.get("platform") ?? "";
  if (!isSocialPlatform(platform)) return NextResponse.json({ error: "Rede não suportada" }, { status: 400 });
  const back = `${url.origin}/conexoes?conectado=${platform}`;
  try {
    const plan = await planOf(g.session);
    if (!plan.unlimited) {
      const limit = planById(plan.id).accounts;
      const have = (await listAccounts(g.session.uid)).length;
      if (have >= limit)
        return NextResponse.json({ error: `Seu plano ${planById(plan.id).name} permite ${limit} contas conectadas. Desconecte uma ou faça upgrade em Planos.`, code: "limit" }, { status: 402 });
    }
    return NextResponse.json({ url: await connectUrl(g.session.uid, platform, back) });
  } catch (err) {
    return socialError(err);
  }
}
