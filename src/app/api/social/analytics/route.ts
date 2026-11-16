import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { dashboard, listAccounts, postAnalytics, type ClipoPost } from "@/lib/zernio";
import { socialError, socialSession } from "../_shared";

export async function GET(req: Request) {
  const g = await socialSession();
  if ("error" in g) return g.error;
  const days = Math.min(90, Math.max(7, Number(new URL(req.url).searchParams.get("days")) || 30));
  try {
    const [dash, posts, accounts, local] = await Promise.all([
      dashboard(g.session.uid, days),
      postAnalytics(g.session.uid).catch(() => []),
      listAccounts(g.session.uid),
      db.list<ClipoPost>(`posts:${g.session.uid}`, 300),
    ]);
    const byId = new Map(local.map((p) => [p.id, p]));
    return NextResponse.json({ days, dashboard: dash, accounts, posts: posts.map((p) => {
        const rec = byId.get(p.id);
        return { ...p, title: p.title || rec?.title || "", hook: rec?.hook ?? null, durationSec: rec?.durationSec ?? null, captionStyle: rec?.captionStyle ?? null };
      }) });
  } catch (err) {
    return socialError(err);
  }
}
