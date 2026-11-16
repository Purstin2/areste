import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { deletePost, listPosts, type ClipoPost } from "@/lib/zernio";
import { socialError, socialSession } from "../_shared";

export async function GET() {
  const g = await socialSession();
  if ("error" in g) return g.error;
  try {
    const [remote, local] = await Promise.all([listPosts(g.session.uid, 100), db.list<ClipoPost>(`posts:${g.session.uid}`, 300)]);
    const byId = new Map(local.map((p) => [p.id, p]));
    return NextResponse.json({ posts: remote.map((p) => ({ ...p, clipo: byId.get(p.id) ?? null })) });
  } catch (err) {
    return socialError(err);
  }
}

export async function DELETE(req: Request) {
  const g = await socialSession();
  if ("error" in g) return g.error;
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Post ausente" }, { status: 400 });
  try {
    await deletePost(g.session.uid, id);
    await db.del(`posts:${g.session.uid}`, id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return socialError(err);
  }
}
