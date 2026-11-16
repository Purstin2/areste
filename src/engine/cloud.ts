"use client";

import { upload } from "@vercel/blob/client";
import type { Project } from "./types";

// Cloud sync: metadata to /api/projects (Postgres), media to Vercel Blob.

let enabled = false;
let folder: string | null = null;

export function setCloudEnabled(on: boolean) {
  enabled = on;
}
export const cloudEnabled = () => enabled;

async function userFolder() {
  if (folder) return folder;
  const r = await fetch("/api/projects");
  if (!r.ok) throw new Error("Sem acesso à nuvem");
  const j = (await r.json()) as { folder: string };
  folder = j.folder;
  return folder;
}

const timers = new Map<string, ReturnType<typeof setTimeout>>();

export function syncProject(p: Project) {
  if (!enabled) return;
  clearTimeout(timers.get(p.id));
  timers.set(
    p.id,
    setTimeout(() => {
      timers.delete(p.id);
      void fetch("/api/projects", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(p), keepalive: false }).catch(() => {});
    }, 1500),
  );
}

export async function deleteCloudProject(id: string) {
  if (!enabled) return;
  await fetch(`/api/projects?id=${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => {});
}

export type CloudSummary = {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  status: Project["status"];
  thumb?: string;
  file: Project["file"];
  clips: number;
  approved: number;
  cloudUrl: string | null;
};

export async function listCloudProjects(): Promise<CloudSummary[]> {
  if (!enabled) return [];
  const r = await fetch("/api/projects");
  if (!r.ok) return [];
  const j = (await r.json()) as { folder: string; projects: CloudSummary[] };
  folder = j.folder;
  return j.projects;
}

export async function fetchCloudProject(id: string): Promise<Project | null> {
  if (!enabled) return null;
  const r = await fetch(`/api/projects?id=${encodeURIComponent(id)}`);
  return r.ok ? ((await r.json()) as Project) : null;
}

const safeName = (n: string) =>
  n
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^\w.-]+/g, "-")
    .slice(-60);

export async function uploadToCloud(kind: "videos" | "exports" | "thumbs", name: string, body: Blob, onProgress?: (p: number) => void) {
  const f = await userFolder();
  const res = await upload(`u/${f}/${kind}/${safeName(name)}`, body, {
    access: "public",
    handleUploadUrl: "/api/blob",
    multipart: body.size > 8 * 1024 * 1024,
    contentType: body.type || undefined,
    onUploadProgress: (e) => onProgress?.(e.percentage / 100),
  });
  return res.url;
}

/** Downloads a cloud video into a Blob (for editing on a new device). */
export async function downloadToBlob(url: string, onProgress?: (p: number) => void): Promise<Blob> {
  const r = await fetch(url);
  if (!r.ok || !r.body) throw new Error("Não foi possível baixar o vídeo da nuvem");
  const total = Number(r.headers.get("content-length") ?? 0);
  const reader = r.body.getReader();
  const parts: Uint8Array[] = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    got += value.length;
    if (total) onProgress?.(got / total);
  }
  return new Blob(parts as BlobPart[], { type: r.headers.get("content-type") ?? "video/mp4" });
}
