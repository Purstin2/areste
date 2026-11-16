import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { publish, type ClipoPost } from "@/lib/zernio";
import { socialError, socialSession } from "../_shared";

export async function POST(req: Request) {
  const g = await socialSession();
  if ("error" in g) return g.error;
  const body = (await req.json().catch(() => null)) as Partial<ClipoPost> | null;
  if (!body?.videoUrl || !/^https:\/\//.test(body.videoUrl)) return NextResponse.json({ error: "Exporte o corte antes de publicar" }, { status: 400 });
  const targets = (body.targets ?? []).filter((t) => t && typeof t.accountId === "string" && typeof t.platform === "string").slice(0, 10);
  const when = body.scheduledFor ? new Date(body.scheduledFor) : null;
  if (when && (Number.isNaN(when.getTime()) || when.getTime() < Date.now() - 60_000)) return NextResponse.json({ error: "Escolha uma data no futuro" }, { status: 400 });
  try {
    const post = await publish(g.session.uid, {
      caption: String(body.caption ?? ""),
      title: String(body.title ?? ""),
      videoUrl: body.videoUrl,
      targets,
      scheduledFor: when ? when.toISOString() : null,
    });
    const record: ClipoPost = {
      id: post._id,
      projectId: body.projectId,
      clipId: body.clipId,
      title: String(body.title ?? "").slice(0, 120),
      caption: String(body.caption ?? "").slice(0, 2200),
      hook: body.hook,
      durationSec: typeof body.durationSec === "number" ? Math.round(body.durationSec) : undefined,
      captionStyle: typeof body.captionStyle === "string" ? body.captionStyle.slice(0, 40) : undefined,
      preset: typeof body.preset === "string" ? body.preset.slice(0, 40) : undefined,
      format: typeof body.format === "string" ? body.format.slice(0, 8) : undefined,
      videoUrl: body.videoUrl,
      thumb: typeof body.thumb === "string" && body.thumb.length < 60_000 ? body.thumb : undefined,
      targets,
      scheduledFor: when ? when.toISOString() : null,
      createdAt: new Date().toISOString(),
    };
    await db.put(`posts:${g.session.uid}`, post._id, record);
    return NextResponse.json({ post, record });
  } catch (err) {
    return socialError(err);
  }
}
