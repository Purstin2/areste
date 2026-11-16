"use client";

import type { Project } from "./types";

// Minimal IndexedDB wrapper: projects (JSON) + source files (Blob) live on the
// creator's device. Nothing heavy ever touches our servers.

const DB = "clipo";
const VERSION = 1;

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("projects")) db.createObjectStore("projects", { keyPath: "id" });
      if (!db.objectStoreNames.contains("files")) db.createObjectStore("files");
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T> {
  const db = await open();
  return new Promise<T>((resolve, reject) => {
    const t = db.transaction(store, mode);
    const s = t.objectStore(store);
    const req = fn(s);
    t.oncomplete = () => resolve(req ? (req.result as T) : (undefined as T));
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}

const listeners = new Set<() => void>();
export function onProjectsChange(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
function emit() {
  listeners.forEach((fn) => fn());
  try {
    new BroadcastChannel("clipo-projects").postMessage("change");
  } catch {}
}

export async function listProjects(): Promise<Project[]> {
  const all = await tx<Project[]>("projects", "readonly", (s) => s.getAll());
  return (all ?? []).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getProject(id: string): Promise<Project | undefined> {
  return tx<Project | undefined>("projects", "readonly", (s) => s.get(id));
}

export async function saveProject(p: Project) {
  p.updatedAt = new Date().toISOString();
  await tx("projects", "readwrite", (s) => s.put(p));
  emit();
}

export async function deleteProject(id: string) {
  await tx("projects", "readwrite", (s) => s.delete(id));
  await tx("files", "readwrite", (s) => s.delete(id));
  emit();
}

export async function saveFile(id: string, file: Blob) {
  await tx("files", "readwrite", (s) => s.put(file, id));
}

export async function getFile(id: string): Promise<Blob | undefined> {
  return tx<Blob | undefined>("files", "readonly", (s) => s.get(id));
}

export async function storageEstimate() {
  if (!navigator.storage?.estimate) return null;
  const { usage = 0, quota = 0 } = await navigator.storage.estimate();
  return { usage, quota };
}

export async function persistStorage() {
  try {
    if (navigator.storage?.persist) await navigator.storage.persist();
  } catch {}
}
