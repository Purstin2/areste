"use client";

import { useCallback, useEffect, useState } from "react";
import { getFile, getProject, listProjects, onProjectsChange, saveProject } from "@/engine/store";
import type { Clip, Project } from "@/engine/types";

export function useProjects() {
  const [projects, setProjects] = useState<Project[] | null>(null);
  const load = useCallback(() => {
    listProjects()
      .then(setProjects)
      .catch(() => setProjects([]));
  }, []);
  useEffect(() => {
    load();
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

export function useProject(id: string) {
  const [project, setProject] = useState<Project | null | undefined>(undefined);
  const [fileUrl, setFileUrl] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    let url: string | null = null;
    const load = () =>
      getProject(id).then((p) => {
        if (alive) setProject(p ?? null);
      });
    load();
    getFile(id).then((blob) => {
      if (!alive || !blob) return;
      url = URL.createObjectURL(blob);
      setFileUrl(url);
    });
    const off = onProjectsChange(load);
    return () => {
      alive = false;
      off();
      if (url) URL.revokeObjectURL(url);
    };
  }, [id]);

  const update = useCallback(async (fn: (p: Project) => Project | void) => {
    setProject((prev) => {
      if (!prev) return prev;
      const draft: Project = structuredClone(prev);
      const next = fn(draft) ?? draft;
      void saveProject(next);
      return next;
    });
  }, []);

  const updateClip = useCallback(
    (clipId: string, fn: (c: Clip) => void) =>
      update((p) => {
        const c = p.clips.find((x) => x.id === clipId);
        if (c) fn(c);
      }),
    [update],
  );

  return { project, fileUrl, update, updateClip };
}
