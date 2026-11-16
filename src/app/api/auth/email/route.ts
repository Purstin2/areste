import { NextResponse } from "next/server";
import { resolveAccess, touchUser } from "@/lib/members";
import { startSession } from "@/lib/session";

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { email?: unknown };
  const email = typeof body.email === "string" ? body.email.trim() : "";
  if (!EMAIL.test(email)) {
    return NextResponse.json({ ok: false, error: "Digite um e-mail válido." }, { status: 400 });
  }

  const access = await resolveAccess(email);
  if (!access.ok) {
    return NextResponse.json({ ok: false, error: access.reason, status: access.status }, { status: 403 });
  }

  const user = await touchUser({ email, name: access.member.name });
  await startSession({ uid: user.id, email: user.email, name: user.name, picture: user.picture, role: access.role });
  return NextResponse.json({ ok: true, redirect: "/dashboard" });
}
