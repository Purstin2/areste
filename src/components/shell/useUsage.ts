"use client";

import { useEffect, useState } from "react";

export type Usage = {
  plan: "criador" | "pro" | "agencia";
  planName: string;
  unlimited: boolean;
  usedSeconds: number;
  limitSeconds: number | null;
  remainingSeconds: number | null;
  periodEnd: string;
};

let cache: { at: number; data: Usage } | null = null;
const subs = new Set<(u: Usage) => void>();

export async function refreshUsage() {
  const r = await fetch("/api/usage", { cache: "no-store" }).catch(() => null);
  if (!r?.ok) return null;
  const data = (await r.json()) as Usage;
  cache = { at: Date.now(), data };
  subs.forEach((fn) => fn(data));
  return data;
}

/** The plan and the hours used this month, shared by every screen. */
export function useUsage() {
  const [usage, setUsage] = useState<Usage | null>(cache?.data ?? null);
  useEffect(() => {
    subs.add(setUsage);
    if (!cache || Date.now() - cache.at > 30_000) void refreshUsage();
    return () => {
      subs.delete(setUsage);
    };
  }, []);
  return usage;
}

export const hours = (s: number) => (s / 3600).toLocaleString("pt-BR", { maximumFractionDigits: s < 36000 ? 1 : 0 });
