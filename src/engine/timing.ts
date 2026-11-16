import type { Clip, Project, Range } from "./types";

/**
 * The output timeline of a clip: its source range minus long silences,
 * repeated takes and filler words. Everything (preview, captions, export)
 * goes through this mapping so what you see is what you export.
 */
export type Timeline = {
  ranges: Range[]; // kept source ranges, in order
  starts: number[]; // output start of each range
  duration: number;
  toSource: (tOut: number) => number;
  toOutput: (tSrc: number) => number | null;
  nextKept: (tSrc: number) => number | null; // where to jump when inside a cut
};

export function buildTimeline(project: Pick<Project, "silences" | "retakes" | "words" | "fillers" | "settings">, clip: Clip): Timeline {
  const e = clip.edits;
  const s0 = Math.max(0, clip.start + e.trimStart);
  const e0 = Math.max(s0 + 0.5, clip.end + e.trimEnd);

  const cuts: Range[] = [];
  if (e.removeSilence) {
    for (const r of project.silences) {
      if (r.e - r.s < e.minSilence) continue;
      cuts.push({ s: r.s + 0.09, e: r.e - 0.09 });
    }
  }
  if (project.settings.removeRetakes) cuts.push(...project.retakes);
  // ranges the creator deleted by hand in the timeline
  for (const m of e.manualCuts ?? []) cuts.push({ s: m.s, e: m.e });
  if (project.settings.removeFillers) {
    for (const i of project.fillers) {
      const w = project.words[i];
      if (w) cuts.push({ s: w.s - 0.02, e: w.e + 0.03 });
    }
  }

  let kept: Range[] = [{ s: s0, e: e0 }];
  for (const c of cuts.sort((a, b) => a.s - b.s)) {
    if (c.e <= s0 || c.s >= e0) continue;
    const next: Range[] = [];
    for (const k of kept) {
      if (c.e <= k.s || c.s >= k.e) next.push(k);
      else {
        if (c.s > k.s) next.push({ s: k.s, e: c.s });
        if (c.e < k.e) next.push({ s: c.e, e: k.e });
      }
    }
    kept = next;
  }
  kept = kept.filter((k) => k.e - k.s > 0.12);
  if (!kept.length) kept = [{ s: s0, e: e0 }];

  const starts: number[] = [];
  let acc = 0;
  for (const k of kept) {
    starts.push(acc);
    acc += k.e - k.s;
  }

  return {
    ranges: kept,
    starts,
    duration: acc,
    toSource(tOut) {
      const t = Math.max(0, Math.min(acc - 1e-3, tOut));
      let i = kept.length - 1;
      while (i > 0 && starts[i] > t) i--;
      return kept[i].s + (t - starts[i]);
    },
    toOutput(tSrc) {
      for (let i = 0; i < kept.length; i++) {
        if (tSrc >= kept[i].s && tSrc <= kept[i].e) return starts[i] + (tSrc - kept[i].s);
      }
      return null;
    },
    nextKept(tSrc) {
      for (const k of kept) if (k.s > tSrc) return k.s;
      return null;
    },
  };
}
