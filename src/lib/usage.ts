import "server-only";
import { db } from "./db";
import { getMember } from "./members";
import { planById, planFromName, type PlanId } from "./plans";
import type { Session } from "./jwt";

// Real metering: every second of audio we transcribe is counted per user and month.

type UsageDoc = { uid: string; month: string; seconds: number; events: { at: string; seconds: number; source: string }[] };

export function monthKey(d = new Date()) {
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export async function getUsage(uid: string, month = monthKey()) {
  return (await db.get<UsageDoc>("usage", `${uid}:${month}`)) ?? { uid, month, seconds: 0, events: [] };
}

export async function addUsage(uid: string, seconds: number, source: string) {
  const doc = await getUsage(uid);
  doc.seconds = Math.round((doc.seconds + seconds) * 10) / 10;
  doc.events = [{ at: new Date().toISOString(), seconds: Math.round(seconds), source }, ...doc.events].slice(0, 200);
  await db.put("usage", `${uid}:${doc.month}`, doc);
  return doc;
}

export async function planOf(session: Session): Promise<{ id: PlanId; unlimited: boolean }> {
  if (session.role === "admin") return { id: "agencia", unlimited: true };
  if (session.role === "demo") return { id: "criador", unlimited: false };
  const m = await getMember(session.email);
  return { id: planFromName(m?.plan), unlimited: false };
}

export async function usageSummary(session: Session) {
  const plan = await planOf(session);
  const p = planById(plan.id);
  const usage = await getUsage(session.uid);
  const limitSeconds = plan.unlimited ? Number.POSITIVE_INFINITY : p.hours * 3600;
  const now = new Date();
  const periodEnd = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
  return {
    plan: p.id,
    planName: p.name,
    unlimited: plan.unlimited,
    usedSeconds: usage.seconds,
    limitSeconds: plan.unlimited ? null : limitSeconds,
    remainingSeconds: plan.unlimited ? null : Math.max(0, limitSeconds - usage.seconds),
    periodEnd: periodEnd.toISOString(),
  };
}

export type UsageSummary = Awaited<ReturnType<typeof usageSummary>>;
