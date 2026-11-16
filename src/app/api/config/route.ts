import { NextResponse } from "next/server";
import { integrationStatus } from "@/lib/env";
import { getSession } from "@/lib/session";

export async function GET() {
  if (!(await getSession())) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  return NextResponse.json(integrationStatus());
}
