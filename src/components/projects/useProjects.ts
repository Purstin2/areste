"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { cloudEnabled, downloadToBlob, fetchCloudProject, listCloudProjects } from "@/engine/cloud";
import { getFile, getProject, listProjects, migrateProject, onProjectsChange, saveFile, saveProject } from "@/engine/store";
import type { Clip, Project } from "@/engine/types";

let pulled: Promise<void> | null = null;

/** Brings projects made on other devices into this one (once per visit). */
function pullFromCloud() {
  if (!cloudEnabled()) return Promise.resolve();
  pulled ??= (async () => {
    const [remote, local] = await Promise.all([listCloudProjects(), listProjects()]);
    const byId = new Map(local.map((p) => [p.id, p]));
    for (const r of remote.slice(0, 40)) {
      const l = byId.get(r.id);
      if (l && l.updatedAt >= r.updatedAt) continue;
      const full = await fetchCloudProject(r.id);
      if (full) await saveProject(migrateProject(full), { sync: false });
    }
  })().catch(() => {});
  return pulled;
}

export function useProjects() {
  const [projects, setProjects] = useState<Project[] | null>(null);
  const load = useCallback(() => {
    listProjects()
      .then(setProjects)
      .catch(() => setProjects([]));
  }, []);
  useEffect(() => {
    load();
    void pullFromCloud().then(load);
    const off = onProjectsChange(load);
    let bc: BroadcastChannel | null = null;
    try {
      bc = new BroadcastChannel("clipo-projects");
      bc.onmessage = load;
    } catch {}
    return () => {
      off();
      bc?.close();
    };
  }, [load]);
  return { projects, reload: load };
}

export type SourceState = { status: "local" } | { status: "downloading"; progress: number } | { status: "missing" };

export function useProject(id: string) {
  const [project, setProject] = useState<Project | null | undefined>(undefined);
  const [fileUrl, setFileUrl] = useState<string | null>(null);
  const [source, setSource] = useState<SourceState>({ status: "local" });
  const origin = useId();
  const ref = useRef<Project | null | undefined>(undefined);
  const pending = useRef<Project | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flush = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const p = pending.current;
    pending.current = null;
    if (p) void saveProject(p, { origin });
  }, [origin]);

  useEffect(() => {
    let alive = true;
    let url: string | null = null;
    const show = (blob: Blob) => {
      if (!alive) return;
      url = URL.createObjectURL(blob);
      setFileUrl(url);
      setSource({ status: "local" });
    };
    const load = () =>
      getProject(id).then(async (p) => {
        if (!p && cloudEnabled()) {
          const remote = await fetchCloudProject(id);
          if (remote) {
            await saveProject(migrateProject(remote), { sync: false });
            return; // the save triggers another load
          }
        }
        if (!alive || pending.current) return; // never overwrite edits that are about to be saved
        ref.current = p ?? null;
        setProject(p ?? null);
      });
    void load().then(async () => {
      const blob = await getFile(id);
      if (blob) return show(blob);
      // made on another device: fetch the original from the cloud
      const p = await getProject(id);
      if (!p?.cloud?.url) {
        if (alive) setSource({ status: "missing" });
        return;
      }
      if (alive) setSource({ status: "downloading", progress: 0 });
      try {
        const remote = await downloadToBlob(p.cloud.url, (progress) => alive && setSource({ status: "downloading", progress }));
        await saveFile(id, remote);
        show(remote);
      } catch {
        if (alive) setSource({ status: "missing" });
      }
    });
    const off = onProjectsChange((o) => {
      if (o !== origin) void load();
    });
    const onHide = () => flush();
    window.addEventListener("pagehide", onHide);
    return () => {
      alive = false;
      off();
      window.removeEventListener("pagehide", onHide);
      flush();
      if (url) URL.revokeObjectURL(url);
    };
  }, [id, origin, flush]);

  /** Applies a change at once and saves it a moment later (slider drags stay smooth). */
  const update = useCallback(
    (fn: (p: Project) => Project | void) => {
      const prev = ref.current;
      if (!prev) return;
      // big arrays (words, energy, faces) are shared; only the clips are copied
      const draft: Project = { ...prev, clips: prev.clips.map((c) => structuredClone(c)) };
      const next = fn(draft) ?? draft;
      ref.current = next;
      setProject(next);
      pending.current = next;
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(flush, 300);
    },
    [flush],
  );

  const updateClip = useCallback(
    (clipId: string, fn: (c: Clip) => void) =>
      update((p) => {
        const c = p.clips.find((x) => x.id === clipId);
        if (c) fn(c);
      }),
    [update],
  );

  return { project, fileUrl, source, update, updateClip };
}
