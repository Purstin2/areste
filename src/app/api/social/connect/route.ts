import { NextResponse } from "next/server";
import { connectUrl, isSocialPlatform } from "@/lib/zernio";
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
    return NextResponse.json({ url: await connectUrl(g.session.uid, platform, back) });
  } catch (err) {
    return socialError(err);
  }
}
