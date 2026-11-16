"use client";

import { encodeWav } from "./media";

// Royalty-free by construction: every track is synthesized in the browser.
// No licensing, no Content ID claims, zero cost.

export type Track = { id: string; name: string; mood: string; bpm: number };

export const TRACKS: Track[] = [
  { id: "lofi", name: "Lo-fi de estúdio", mood: "calmo · conselhos", bpm: 80 },
  { id: "pop", name: "Pop animado", mood: "energia · listas", bpm: 116 },
  { id: "suspense", name: "Suspense", mood: "tensão · segredos", bpm: 92 },
  { id: "leve", name: "Manhã leve", mood: "leve · rotina", bpm: 100 },
];

const NOTE: Record<string, number> = { C: 0, "C#": 1, D: 2, "D#": 3, E: 4, F: 5, "F#": 6, G: 7, "G#": 8, A: 9, "A#": 10, B: 11 };
const freq = (name: string, octave: number) => 440 * Math.pow(2, (NOTE[name] + (octave - 4) * 12 - 9) / 12);

type Chord = { root: string; tones: number[] }; // semitone offsets from root

const PROGRESSIONS: Record<string, Chord[]> = {
  lofi: [
    { root: "A", tones: [0, 3, 7, 10] },
    { root: "D", tones: [0, 3, 7, 10] },
    { root: "G", tones: [0, 4, 7, 10] },
    { root: "C", tones: [0, 4, 7, 11] },
  ],
  pop: [
    { root: "C", tones: [0, 4, 7] },
    { root: "G", tones: [0, 4, 7] },
    { root: "A", tones: [0, 3, 7] },
    { root: "F", tones: [0, 4, 7] },
  ],
  suspense: [
    { root: "A", tones: [0, 3, 7] },
    { root: "F", tones: [0, 4, 7] },
    { root: "E", tones: [0, 4, 7, 10] },
    { root: "A", tones: [0, 3, 6] },
  ],
  leve: [
    { root: "F", tones: [0, 4, 7, 11] },
    { root: "C", tones: [0, 4, 7] },
    { root: "D", tones: [0, 3, 7, 10] },
    { root: "A#", tones: [0, 4, 7, 11] },
  ],
};

function noiseBuffer(ctx: BaseAudioContext, seconds: number) {
  const b = ctx.createBuffer(1, Math.ceil(seconds * ctx.sampleRate), ctx.sampleRate);
  const d = b.getChannelData(0);
  let s = 1234567;
  for (let i = 0; i < d.length; i++) {
    s = (s * 16807) % 2147483647;
    d[i] = (s / 2147483647) * 2 - 1;
  }
  return b;
}

const cache = new Map<string, AudioBuffer>();

export async function renderMusic(id: string, duration: number, sampleRate = 48000): Promise<AudioBuffer> {
  const key = `${id}:${Math.ceil(duration)}:${sampleRate}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const track = TRACKS.find((t) => t.id === id) ?? TRACKS[0];
  const prog = PROGRESSIONS[track.id] ?? PROGRESSIONS.lofi;
  const len = Math.ceil((duration + 0.5) * sampleRate);
  const ctx = new OfflineAudioContext(2, len, sampleRate);
  const beat = 60 / track.bpm;
  const bar = beat * 4;
  const noise = noiseBuffer(ctx, 1);

  const master = ctx.createDynamicsCompressor();
  master.threshold.value = -18;
  master.ratio.value = 3;
  const out = ctx.createGain();
  out.gain.value = 0.9;
  master.connect(out).connect(ctx.destination);

  const padBus = ctx.createBiquadFilter();
  padBus.type = "lowpass";
  padBus.frequency.value = track.id === "pop" ? 2600 : 1400;
  const padGain = ctx.createGain();
  padGain.gain.value = 0.16;
  padBus.connect(padGain).connect(master);

  for (let t = 0, i = 0; t < duration + bar; t += bar, i++) {
    const chord = prog[i % prog.length];
    // pad
    for (const tone of chord.tones) {
      const o = ctx.createOscillator();
      o.type = track.id === "suspense" ? "sawtooth" : "triangle";
      o.frequency.value = freq(chord.root, 3) * Math.pow(2, tone / 12);
      o.detune.value = (tone % 2 ? 6 : -6) + (track.id === "lofi" ? Math.sin(i) * 8 : 0);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.32, t + 0.25);
      g.gain.setValueAtTime(0.32, t + bar - 0.3);
      g.gain.linearRampToValueAtTime(0, t + bar + 0.05);
      o.connect(g).connect(padBus);
      o.start(t);
      o.stop(t + bar + 0.1);
    }
    // bass
    for (let b = 0; b < 4; b++) {
      if (track.id === "lofi" && b % 2) continue;
      const bt = t + b * beat;
      const o = ctx.createOscillator();
      o.type = "sine";
      o.frequency.value = freq(chord.root, 2);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, bt);
      g.gain.exponentialRampToValueAtTime(0.42, bt + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, bt + beat * 0.9);
      o.connect(g).connect(master);
      o.start(bt);
      o.stop(bt + beat);
    }
    // drums
    for (let s = 0; s < 8; s++) {
      const st = t + s * (beat / 2) + (track.id === "lofi" && s % 2 ? beat * 0.08 : 0);
      if (s % 4 === 0 || (track.id === "pop" && s % 2 === 0)) kick(ctx, master, st);
      if (s === 2 || s === 6) snare(ctx, master, noise, st, track.id === "lofi" ? 0.18 : 0.3);
      if (track.id !== "suspense" || s % 2 === 0) hat(ctx, master, noise, st, track.id === "lofi" ? 0.05 : 0.08);
    }
  }

  const buffer = await ctx.startRendering();
  // gentle fades
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const d = buffer.getChannelData(c);
    const f = Math.min(d.length / 2, sampleRate * 0.6);
    for (let i = 0; i < f; i++) {
      d[i] *= i / f;
      d[d.length - 1 - i] *= i / f;
    }
  }
  cache.set(key, buffer);
  return buffer;
}

function kick(ctx: BaseAudioContext, dest: AudioNode, t: number) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.frequency.setValueAtTime(130, t);
  o.frequency.exponentialRampToValueAtTime(42, t + 0.16);
  g.gain.setValueAtTime(0.7, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
  o.connect(g).connect(dest);
  o.start(t);
  o.stop(t + 0.3);
}

function snare(ctx: BaseAudioContext, dest: AudioNode, noise: AudioBuffer, t: number, level: number) {
  const s = ctx.createBufferSource();
  s.buffer = noise;
  const f = ctx.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.value = 1800;
  const g = ctx.createGain();
  g.gain.setValueAtTime(level, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
  s.connect(f).connect(g).connect(dest);
  s.start(t);
  s.stop(t + 0.18);
}

function hat(ctx: BaseAudioContext, dest: AudioNode, noise: AudioBuffer, t: number, level: number) {
  const s = ctx.createBufferSource();
  s.buffer = noise;
  const f = ctx.createBiquadFilter();
  f.type = "highpass";
  f.frequency.value = 7000;
  const g = ctx.createGain();
  g.gain.setValueAtTime(level, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
  s.connect(f).connect(g).connect(dest);
  s.start(t + 0.0001);
  s.stop(t + 0.06);
}

/** A playable URL for previews (mono 22 kHz WAV keeps it light). */
export async function musicPreviewUrl(id: string, duration: number) {
  const buf = await renderMusic(id, Math.min(duration, 90), 22050);
  const ch0 = buf.getChannelData(0);
  const blob = encodeWav(ch0, 22050);
  return URL.createObjectURL(blob);
}
