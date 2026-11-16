"use client";

import type { SfxEvent } from "./compose";
import type { Cue, SfxKind } from "./director";
import type { SfxPack } from "./types";

// Sound effects synthesised in the browser: no samples to license.

type Kind = SfxKind;

const PACKS: Record<Exclude<SfxPack, "off">, Partial<Record<SfxEvent["kind"], Kind>>> = {
  suave: { transition: "whoosh", hook: "whoosh" },
  viral: { transition: "whoosh", page: "pop", hook: "boom", keyword: "ding" },
  gamer: { transition: "glitch", page: "tick", hook: "boom", keyword: "ding" },
};

const GAIN: Record<Kind, number> = { whoosh: 0.5, swoosh: 0.45, pop: 0.35, ding: 0.32, boom: 0.6, thump: 0.5, riser: 0.4, tick: 0.25, glitch: 0.35, cash: 0.4, click: 0.3 };
const DUR: Record<Kind, number> = { whoosh: 0.42, swoosh: 0.3, pop: 0.12, ding: 0.9, boom: 0.9, thump: 0.25, riser: 1.2, tick: 0.06, glitch: 0.25, cash: 0.7, click: 0.05 };

const cache = new Map<string, AudioBuffer>();

async function render(kind: Kind, rate: number): Promise<AudioBuffer> {
  const key = `${kind}:${rate}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const dur = DUR[kind];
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
  const tone = (f: number, type: OscillatorType, a: number, decay: number, at = 0) => {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = f;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(a, at + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, at + decay);
    o.connect(g).connect(out);
    o.start(at);
    o.stop(at + decay + 0.02);
  };

  if (kind === "whoosh" || kind === "swoosh" || kind === "riser") {
    const s = noise();
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.Q.value = kind === "swoosh" ? 2.2 : 1.2;
    const lo = kind === "swoosh" ? 900 : 300;
    const hi = kind === "riser" ? 6000 : kind === "swoosh" ? 5200 : 4000;
    f.frequency.setValueAtTime(lo, 0);
    f.frequency.exponentialRampToValueAtTime(hi, dur * (kind === "riser" ? 0.95 : 0.7));
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, 0);
    g.gain.exponentialRampToValueAtTime(1, dur * (kind === "riser" ? 0.92 : 0.5));
    g.gain.exponentialRampToValueAtTime(0.0001, dur);
    s.connect(f).connect(g).connect(out);
    s.start();
    if (kind === "riser") {
      const o = ctx.createOscillator();
      o.type = "sawtooth";
      o.frequency.setValueAtTime(220, 0);
      o.frequency.exponentialRampToValueAtTime(880, dur);
      const og = ctx.createGain();
      og.gain.setValueAtTime(0.0001, 0);
      og.gain.exponentialRampToValueAtTime(0.12, dur * 0.9);
      og.gain.exponentialRampToValueAtTime(0.0001, dur);
      o.connect(og).connect(out);
      o.start();
    }
  } else if (kind === "pop") {
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(1100, 0);
    o.frequency.exponentialRampToValueAtTime(420, dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(1, 0);
    g.gain.exponentialRampToValueAtTime(0.0001, dur);
    o.connect(g).connect(out);
    o.start();
  } else if (kind === "ding") {
    tone(1318.5, "sine", 1, dur);
    tone(2637, "sine", 0.35, dur * 0.7);
    tone(3951, "sine", 0.15, dur * 0.5);
  } else if (kind === "cash") {
    // "ka-ching": a quick drawer rattle, then two bells
    const s = noise();
    const f = ctx.createBiquadFilter();
    f.type = "highpass";
    f.frequency.value = 2500;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.5, 0);
    g.gain.exponentialRampToValueAtTime(0.0001, 0.08);
    s.connect(f).connect(g).connect(out);
    s.start();
    tone(2093, "sine", 0.8, 0.55, 0.08);
    tone(2637, "sine", 0.6, 0.5, 0.12);
    tone(4186, "sine", 0.2, 0.4, 0.12);
  } else if (kind === "boom" || kind === "thump") {
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(kind === "boom" ? 110 : 160, 0);
    o.frequency.exponentialRampToValueAtTime(kind === "boom" ? 32 : 55, dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(1, 0);
    g.gain.exponentialRampToValueAtTime(0.0001, dur);
    o.connect(g).connect(out);
    o.start();
    const s = noise();
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = kind === "boom" ? 420 : 900;
    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(kind === "boom" ? 0.45 : 0.25, 0);
    g2.gain.exponentialRampToValueAtTime(0.0001, kind === "boom" ? 0.3 : 0.08);
    s.connect(f).connect(g2).connect(out);
    s.start();
  } else if (kind === "tick" || kind === "click") {
    const s = noise();
    const f = ctx.createBiquadFilter();
    f.type = "highpass";
    f.frequency.value = kind === "click" ? 4500 : 3000;
    const g = ctx.createGain();
    g.gain.setValueAtTime(1, 0);
    g.gain.exponentialRampToValueAtTime(0.0001, dur);
    s.connect(f).connect(g).connect(out);
    s.start();
  } else {
    const o = ctx.createOscillator();
    o.type = "square";
    o.frequency.setValueAtTime(220, 0);
    for (let i = 1; i < 8; i++) o.frequency.setValueAtTime(110 + Math.random() * 900, (dur / 8) * i);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.5, 0);
    g.gain.exponentialRampToValueAtTime(0.0001, dur);
    o.connect(g).connect(out);
    o.start();
  }
  const buf = await ctx.startRendering();
  cache.set(key, buf);
  return buf;
}

/** Legacy events (clips edited without the director) mapped to a sound pack. */
export function eventsFor(pack: SfxPack, events: SfxEvent[]): Cue[] {
  if (pack === "off") return [];
  const map = PACKS[pack];
  return events.flatMap((e) => (map[e.kind] ? [{ t: e.t, kind: map[e.kind] as Kind, gain: 1 }] : []));
}

/** Mixes all effects into the export buffers (in place). */
export async function mixCues(L: Float32Array, R: Float32Array, rate: number, cues: Cue[], volume = 1) {
  for (const ev of cues) {
    const buf = await render(ev.kind, rate);
    const d = buf.getChannelData(0);
    const at = Math.floor(ev.t * rate);
    const g = GAIN[ev.kind] * ev.gain * volume;
    for (let i = 0; i < d.length && at + i < L.length; i++) {
      if (at + i < 0) continue;
      L[at + i] += d[i] * g;
      R[at + i] += d[i] * g;
    }
  }
}

let previewCtx: AudioContext | null = null;

/** Plays the signature sounds of a pack once, for the picker. */
export async function previewPack(pack: SfxPack) {
  if (pack === "off") return;
  previewCtx ??= new AudioContext();
  const ctx = previewCtx;
  const kinds: Kind[] = pack === "suave" ? ["whoosh", "swoosh", "ding"] : pack === "gamer" ? ["glitch", "tick", "boom"] : ["boom", "whoosh", "pop", "cash"];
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

/** Live preview: plays the cues whose time was crossed since the last tick. */
export function createSfxPlayer() {
  let ctx: AudioContext | null = null;
  let last = -1;
  return {
    reset(t: number) {
      last = t;
    },
    async tick(t: number, cues: Cue[]) {
      if (!cues.length || t < last || t - last > 0.5) {
        last = t;
        return;
      }
      const due = cues.filter((e) => e.t > last && e.t <= t);
      last = t;
      if (!due.length) return;
      ctx ??= new AudioContext();
      for (const ev of due) {
        const buf = await render(ev.kind, ctx.sampleRate);
        const s = ctx.createBufferSource();
        s.buffer = buf;
        const g = ctx.createGain();
        g.gain.value = GAIN[ev.kind] * ev.gain;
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
