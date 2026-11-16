"use client";

import type { SfxEvent } from "./compose";
import type { SfxPack } from "./types";

// Sound effects synthesised in the browser: no samples to license.

type Kind = "whoosh" | "pop" | "ding" | "boom" | "tick" | "glitch";

const PACKS: Record<Exclude<SfxPack, "off">, Partial<Record<SfxEvent["kind"], Kind>>> = {
  suave: { transition: "whoosh", hook: "ding" },
  viral: { transition: "whoosh", page: "pop", hook: "boom", keyword: "ding" },
  gamer: { transition: "glitch", page: "tick", hook: "boom", keyword: "ding" },
};

const GAIN: Record<Kind, number> = { whoosh: 0.5, pop: 0.35, ding: 0.32, boom: 0.6, tick: 0.25, glitch: 0.35 };

const cache = new Map<string, AudioBuffer>();

async function render(kind: Kind, rate: number): Promise<AudioBuffer> {
  const key = `${kind}:${rate}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const dur = { whoosh: 0.42, pop: 0.12, ding: 0.9, boom: 0.7, tick: 0.06, glitch: 0.25 }[kind];
  const ctx = new OfflineAudioContext(1, Math.ceil(dur * rate), rate);
  const out = ctx.createGain();
  out.connect(ctx.destination);
  const noise = () => {
    const b = ctx.createBuffer(1, Math.ceil(dur * rate), rate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = ctx.createBufferSource();
    s.buffer = b;
    return s;
  };
  if (kind === "whoosh") {
    const s = noise();
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.Q.value = 1.2;
    f.frequency.setValueAtTime(300, 0);
    f.frequency.exponentialRampToValueAtTime(4000, dur * 0.7);
    out.gain.setValueAtTime(0.0001, 0);
    out.gain.exponentialRampToValueAtTime(1, dur * 0.55);
    out.gain.exponentialRampToValueAtTime(0.0001, dur);
    s.connect(f).connect(out);
    s.start();
  } else if (kind === "pop") {
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(900, 0);
    o.frequency.exponentialRampToValueAtTime(380, dur);
    out.gain.setValueAtTime(1, 0);
    out.gain.exponentialRampToValueAtTime(0.0001, dur);
    o.connect(out);
    o.start();
  } else if (kind === "ding") {
    for (const [f, a] of [
      [1318.5, 1],
      [2637, 0.35],
      [3951, 0.15],
    ] as const) {
      const o = ctx.createOscillator();
      o.frequency.value = f;
      const g = ctx.createGain();
      g.gain.setValueAtTime(a, 0);
      g.gain.exponentialRampToValueAtTime(0.0001, dur);
      o.connect(g).connect(out);
      o.start();
    }
  } else if (kind === "boom") {
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(120, 0);
    o.frequency.exponentialRampToValueAtTime(38, dur);
    out.gain.setValueAtTime(1, 0);
    out.gain.exponentialRampToValueAtTime(0.0001, dur);
    o.connect(out);
    o.start();
    const s = noise();
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = 400;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.4, 0);
    g.gain.exponentialRampToValueAtTime(0.0001, 0.25);
    s.connect(f).connect(g).connect(ctx.destination);
    s.start();
  } else if (kind === "tick") {
    const s = noise();
    const f = ctx.createBiquadFilter();
    f.type = "highpass";
    f.frequency.value = 3000;
    out.gain.setValueAtTime(1, 0);
    out.gain.exponentialRampToValueAtTime(0.0001, dur);
    s.connect(f).connect(out);
    s.start();
  } else {
    const o = ctx.createOscillator();
    o.type = "square";
    o.frequency.setValueAtTime(220, 0);
    for (let i = 1; i < 8; i++) o.frequency.setValueAtTime(110 + Math.random() * 900, (dur / 8) * i);
    out.gain.setValueAtTime(0.5, 0);
    out.gain.exponentialRampToValueAtTime(0.0001, dur);
    o.connect(out);
    o.start();
  }
  const buf = await ctx.startRendering();
  cache.set(key, buf);
  return buf;
}

export function eventsFor(pack: SfxPack, events: SfxEvent[]) {
  if (pack === "off") return [];
  const map = PACKS[pack];
  return events.flatMap((e) => (map[e.kind] ? [{ t: e.t, kind: map[e.kind] as Kind }] : []));
}

/** Mixes all effects into the export buffers (in place). */
export async function mixSfx(L: Float32Array, R: Float32Array, rate: number, pack: SfxPack, events: SfxEvent[], volume = 1) {
  for (const ev of eventsFor(pack, events)) {
    const buf = await render(ev.kind, rate);
    const d = buf.getChannelData(0);
    const at = Math.floor(ev.t * rate);
    const g = GAIN[ev.kind] * volume;
    for (let i = 0; i < d.length && at + i < L.length; i++) {
      L[at + i] += d[i] * g;
      R[at + i] += d[i] * g;
    }
  }
}

let previewCtx: AudioContext | null = null;

/** Plays each sound of a pack once, for the picker. */
export async function previewPack(pack: SfxPack) {
  if (pack === "off") return;
  previewCtx ??= new AudioContext();
  const ctx = previewCtx;
  const kinds = [...new Set(Object.values(PACKS[pack]))] as Kind[];
  let at = ctx.currentTime + 0.05;
  for (const k of kinds) {
    const s = ctx.createBufferSource();
    s.buffer = await render(k, ctx.sampleRate);
    const g = ctx.createGain();
    g.gain.value = GAIN[k];
    s.connect(g).connect(ctx.destination);
    s.start(at);
    at += 0.55;
  }
}

/** Live preview: plays the effects whose time was crossed since the last tick. */
export function createSfxPlayer() {
  let ctx: AudioContext | null = null;
  let last = -1;
  return {
    reset(t: number) {
      last = t;
    },
    async tick(t: number, pack: SfxPack, events: SfxEvent[]) {
      if (pack === "off") {
        last = t;
        return;
      }
      if (t < last || t - last > 0.5) {
        last = t;
        return;
      }
      const due = eventsFor(pack, events).filter((e) => e.t > last && e.t <= t);
      last = t;
      if (!due.length) return;
      ctx ??= new AudioContext();
      for (const ev of due) {
        const buf = await render(ev.kind, ctx.sampleRate);
        const s = ctx.createBufferSource();
        s.buffer = buf;
        const g = ctx.createGain();
        g.gain.value = GAIN[ev.kind];
        s.connect(g).connect(ctx.destination);
        s.start();
      }
    },
    close() {
      void ctx?.close();
      ctx = null;
    },
  };
}
