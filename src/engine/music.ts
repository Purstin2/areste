"use client";

import { encodeWav } from "./media";

// Royalty-free by construction: every built-in track is synthesized in the
// browser (no licensing, no Content ID claims, zero cost). Tracks generated
// by AI (ElevenLabs Music) or uploaded come in as a URL and are looped.

export type Track = { id: string; name: string; mood: string; bpm: number };

export const TRACKS: Track[] = [
  { id: "trap", name: "Trap viral", mood: "energia · cortes rápidos", bpm: 140 },
  { id: "phonk", name: "Phonk", mood: "hype · gamer · treino", bpm: 128 },
  { id: "pop", name: "Pop animado", mood: "energia · listas", bpm: 116 },
  { id: "leve", name: "Manhã leve", mood: "leve · rotina · dicas", bpm: 100 },
  { id: "pulso", name: "Pulso de notícia", mood: "informativo · tecnologia", bpm: 110 },
  { id: "lofi", name: "Lo-fi de estúdio", mood: "calmo · podcast", bpm: 80 },
  { id: "cinematico", name: "Cinemático", mood: "história · emoção", bpm: 90 },
  { id: "suspense", name: "Suspense", mood: "tensão · segredos", bpm: 92 },
];

export const trackBpm = (id: string | null | undefined) => TRACKS.find((t) => t.id === id)?.bpm ?? null;

const NOTE: Record<string, number> = { C: 0, "C#": 1, D: 2, "D#": 3, E: 4, F: 5, "F#": 6, G: 7, "G#": 8, A: 9, "A#": 10, B: 11 };
const freq = (name: string, octave: number) => 440 * Math.pow(2, (NOTE[name] + (octave - 4) * 12 - 9) / 12);

type Chord = { root: string; tones: number[] }; // semitone offsets from root

const MINOR_DARK: Chord[] = [
  { root: "A", tones: [0, 3, 7] },
  { root: "F", tones: [0, 4, 7] },
  { root: "C", tones: [0, 4, 7] },
  { root: "G", tones: [0, 4, 7] },
];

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
  trap: MINOR_DARK,
  phonk: [
    { root: "D", tones: [0, 3, 7] },
    { root: "D", tones: [0, 3, 7] },
    { root: "A#", tones: [0, 4, 7] },
    { root: "A", tones: [0, 4, 7] },
  ],
  cinematico: [
    { root: "D", tones: [0, 3, 7] },
    { root: "A#", tones: [0, 4, 7] },
    { root: "F", tones: [0, 4, 7] },
    { root: "C", tones: [0, 4, 7] },
  ],
  pulso: [
    { root: "E", tones: [0, 3, 7, 10] },
    { root: "C", tones: [0, 4, 7, 11] },
    { root: "G", tones: [0, 4, 7] },
    { root: "D", tones: [0, 4, 7] },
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

function shaper(ctx: BaseAudioContext, amount: number) {
  const ws = ctx.createWaveShaper();
  const n = 1024;
  const curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    curve[i] = Math.tanh(x * amount);
  }
  ws.curve = curve;
  return ws;
}

const cache = new Map<string, AudioBuffer>();

async function loopUrl(url: string, duration: number, sampleRate: number) {
  const key = `url:${url}:${Math.ceil(duration)}:${sampleRate}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const r = await fetch(url);
  if (!r.ok) throw new Error("Não consegui carregar a trilha");
  const ctx = new OfflineAudioContext(2, Math.ceil((duration + 0.5) * sampleRate), sampleRate);
  const src = await ctx.decodeAudioData(await r.arrayBuffer());
  const len = Math.ceil((duration + 0.5) * sampleRate);
  const out = new AudioBuffer({ length: len, numberOfChannels: 2, sampleRate });
  const xf = Math.floor(sampleRate * 0.4);
  for (let c = 0; c < 2; c++) {
    const from = src.getChannelData(Math.min(c, src.numberOfChannels - 1));
    const to = out.getChannelData(c);
    let pos = 0;
    while (pos < len) {
      for (let i = 0; i < from.length && pos + i < len; i++) {
        // crossfade the loop seam
        const g = pos > 0 && i < xf ? i / xf : 1;
        to[pos + i] = to[pos + i] * (1 - g) + from[i] * g;
      }
      pos += Math.max(1, from.length - xf);
    }
  }
  cache.set(key, out);
  return out;
}

export async function renderMusic(id: string, duration: number, sampleRate = 48000, url?: string): Promise<AudioBuffer> {
  if (url) return loopUrl(url, duration, sampleRate);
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
  const g = track.id;

  const master = ctx.createDynamicsCompressor();
  master.threshold.value = -16;
  master.ratio.value = 4;
  master.attack.value = 0.004;
  master.release.value = 0.18;
  const out = ctx.createGain();
  out.gain.value = 0.95;
  master.connect(out).connect(ctx.destination);

  // drums bus (phonk gets saturation)
  const drums = ctx.createGain();
  drums.gain.value = 1;
  if (g === "phonk") drums.connect(shaper(ctx, 2.2)).connect(master);
  else drums.connect(master);

  const padBus = ctx.createBiquadFilter();
  padBus.type = "lowpass";
  padBus.frequency.value = g === "pop" || g === "leve" ? 2600 : g === "trap" || g === "phonk" ? 1100 : 1400;
  const padGain = ctx.createGain();
  padGain.gain.value = g === "cinematico" ? 0.2 : g === "trap" || g === "phonk" ? 0.1 : 0.15;
  padBus.connect(padGain).connect(master);

  const lead = ctx.createGain();
  lead.gain.value = 0.12;
  const leadF = ctx.createBiquadFilter();
  leadF.type = "lowpass";
  leadF.frequency.value = 3200;
  lead.connect(leadF).connect(master);

  for (let t = 0, i = 0; t < duration + bar; t += bar, i++) {
    const chord = prog[i % prog.length];
    const intro = t < bar * 0.99; // first bar: lighter, so the hook breathes
    // ---------- pad ----------
    for (const tone of chord.tones) {
      const o = ctx.createOscillator();
      o.type = g === "suspense" || g === "cinematico" ? "sawtooth" : "triangle";
      o.frequency.value = freq(chord.root, 3) * Math.pow(2, tone / 12);
      o.detune.value = (tone % 2 ? 7 : -7) + (g === "lofi" ? Math.sin(i) * 8 : 0);
      const gg = ctx.createGain();
      gg.gain.setValueAtTime(0, t);
      gg.gain.linearRampToValueAtTime(0.3, t + (g === "cinematico" ? 0.9 : 0.25));
      gg.gain.setValueAtTime(0.3, t + bar - 0.3);
      gg.gain.linearRampToValueAtTime(0, t + bar + 0.05);
      o.connect(gg).connect(padBus);
      o.start(t);
      o.stop(t + bar + 0.1);
    }

    // ---------- bass ----------
    if (g === "trap" || g === "phonk") {
      // 808: long sub with a short pitch drop
      const hits = g === "trap" ? [0, 1.5, 2.75] : [0, 0.75, 2, 2.5];
      for (const h of hits) {
        if (intro && h > 0) continue;
        const bt = t + h * beat;
        const o = ctx.createOscillator();
        o.type = "sine";
        let f0 = freq(chord.root, 1);
        if (f0 < 38) f0 *= 2; // keep the 808 in the audible sub range
        o.frequency.setValueAtTime(f0 * 1.5, bt);
        o.frequency.exponentialRampToValueAtTime(f0, bt + 0.06);
        const gg = ctx.createGain();
        gg.gain.setValueAtTime(0.0001, bt);
        gg.gain.exponentialRampToValueAtTime(0.75, bt + 0.01);
        gg.gain.exponentialRampToValueAtTime(0.0001, bt + beat * (g === "trap" ? 1.4 : 0.9));
        o.connect(gg).connect(shaper(ctx, 1.6)).connect(master);
        o.start(bt);
        o.stop(bt + beat * 1.5);
      }
    } else if (g === "cinematico") {
      // low pulse in eighths
      for (let s = 0; s < 8; s++) {
        const bt = t + s * (beat / 2);
        const o = ctx.createOscillator();
        o.type = "sawtooth";
        o.frequency.value = freq(chord.root, 2);
        const f = ctx.createBiquadFilter();
        f.type = "lowpass";
        f.frequency.value = 500 + (s % 4) * 120;
        const gg = ctx.createGain();
        gg.gain.setValueAtTime(0.0001, bt);
        gg.gain.exponentialRampToValueAtTime(0.18, bt + 0.01);
        gg.gain.exponentialRampToValueAtTime(0.0001, bt + beat * 0.45);
        o.connect(f).connect(gg).connect(master);
        o.start(bt);
        o.stop(bt + beat * 0.5);
      }
    } else {
      for (let b = 0; b < 4; b++) {
        if (g === "lofi" && b % 2) continue;
        const bt = t + b * beat;
        const o = ctx.createOscillator();
        o.type = "sine";
        o.frequency.value = freq(chord.root, 2);
        const gg = ctx.createGain();
        gg.gain.setValueAtTime(0.0001, bt);
        gg.gain.exponentialRampToValueAtTime(0.42, bt + 0.02);
        gg.gain.exponentialRampToValueAtTime(0.0001, bt + beat * 0.9);
        o.connect(gg).connect(master);
        o.start(bt);
        o.stop(bt + beat);
      }
    }

    // ---------- melody / arps ----------
    if (g === "phonk" && !intro) {
      // cowbell riff
      const riff = [0, 3, 7, 3, 10, 7, 3, 0];
      riff.forEach((n, k) => cowbell(ctx, lead, t + k * (beat / 2), freq(chord.root, 5) * Math.pow(2, n / 12)));
    } else if (g === "pulso" || g === "pop" || g === "leve") {
      const steps = g === "pulso" ? 16 : 8;
      for (let k = 0; k < steps; k++) {
        if (intro && k % 4) continue;
        const tone = chord.tones[k % chord.tones.length] + (k % 8 >= 4 ? 12 : 0);
        pluck(ctx, lead, t + k * (bar / steps), freq(chord.root, 4) * Math.pow(2, tone / 12), g === "pulso" ? 0.5 : 0.7);
      }
    } else if (g === "trap" && !intro && i % 2 === 0) {
      // dark bell motif
      [7, 3, 0, 3].forEach((n, k) => pluck(ctx, lead, t + k * beat, freq(chord.root, 5) * Math.pow(2, n / 12), 0.9));
    } else if (g === "cinematico" && i % 2 === 1) {
      impact(ctx, master, noise, t);
    }

    // ---------- drums ----------
    if (g === "cinematico" || g === "suspense") {
      if (!intro) kick(ctx, drums, t, 0.6);
      continue;
    }
    if (g === "trap") {
      // half-time: kick pattern, clap on beat 3, rolling hats
      for (const k of [0, 0.75, 2.5]) if (!(intro && k > 0)) kick(ctx, drums, t + k * beat, 0.8);
      if (!intro) snare(ctx, drums, noise, t + 2 * beat, 0.42, true);
      for (let s = 0; s < 16; s++) {
        const st = t + s * (beat / 4);
        if (s % 2 === 0 || (s >= 12 && i % 2 === 1)) hat(ctx, drums, noise, st, s % 4 === 0 ? 0.09 : 0.055);
        if (s === 14 && i % 2 === 1) for (let rr = 1; rr < 3; rr++) hat(ctx, drums, noise, st + (rr * beat) / 12, 0.05);
      }
      continue;
    }
    if (g === "phonk") {
      kick(ctx, drums, t, 0.9);
      if (!intro) {
        kick(ctx, drums, t + 1.5 * beat, 0.8);
        snare(ctx, drums, noise, t + beat, 0.45, true);
        snare(ctx, drums, noise, t + 3 * beat, 0.45, true);
      }
      for (let s = 0; s < 8; s++) hat(ctx, drums, noise, t + s * (beat / 2), 0.07);
      continue;
    }
    for (let s = 0; s < 8; s++) {
      const st = t + s * (beat / 2) + (g === "lofi" && s % 2 ? beat * 0.08 : 0);
      if (s % 4 === 0 || ((g === "pop" || g === "pulso") && s % 2 === 0)) kick(ctx, drums, st, 0.7);
      if ((s === 2 || s === 6) && g !== "pulso" && !intro) snare(ctx, drums, noise, st, g === "lofi" ? 0.18 : 0.3, false);
      hat(ctx, drums, noise, st, g === "lofi" ? 0.05 : 0.08);
    }
  }

  const buffer = await ctx.startRendering();
  // gentle fades
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const d = buffer.getChannelData(c);
    const f = Math.min(d.length / 2, sampleRate * 0.25);
    for (let i = 0; i < f; i++) {
      d[d.length - 1 - i] *= i / f;
    }
  }
  cache.set(key, buffer);
  return buffer;
}

function kick(ctx: BaseAudioContext, dest: AudioNode, t: number, level = 0.7) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.frequency.setValueAtTime(140, t);
  o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
  g.gain.setValueAtTime(level, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
  o.connect(g).connect(dest);
  o.start(t);
  o.stop(t + 0.32);
}

function snare(ctx: BaseAudioContext, dest: AudioNode, noise: AudioBuffer, t: number, level: number, clap: boolean) {
  const reps = clap ? 3 : 1;
  for (let k = 0; k < reps; k++) {
    const s = ctx.createBufferSource();
    s.buffer = noise;
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = clap ? 1400 : 1800;
    f.Q.value = clap ? 0.8 : 0.6;
    const g = ctx.createGain();
    const tt = t + k * 0.012;
    g.gain.setValueAtTime(level * (k === reps - 1 ? 1 : 0.6), tt);
    g.gain.exponentialRampToValueAtTime(0.0001, tt + (k === reps - 1 ? 0.2 : 0.02));
    s.connect(f).connect(g).connect(dest);
    s.start(tt);
    s.stop(tt + 0.22);
  }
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

function pluck(ctx: BaseAudioContext, dest: AudioNode, t: number, f: number, decay: number) {
  const o = ctx.createOscillator();
  o.type = "triangle";
  o.frequency.value = f;
  const o2 = ctx.createOscillator();
  o2.type = "sine";
  o2.frequency.value = f * 2;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.5, t + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t + decay * 0.6);
  o.connect(g);
  o2.connect(g);
  g.connect(dest);
  o.start(t);
  o2.start(t);
  o.stop(t + decay);
  o2.stop(t + decay);
}

function cowbell(ctx: BaseAudioContext, dest: AudioNode, t: number, f: number) {
  const bp = ctx.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = f * 1.2;
  bp.Q.value = 3;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.7, t + 0.003);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
  for (const m of [1, 1.48]) {
    const o = ctx.createOscillator();
    o.type = "square";
    o.frequency.value = f * m;
    o.connect(bp);
    o.start(t);
    o.stop(t + 0.25);
  }
  bp.connect(g).connect(dest);
}

function impact(ctx: BaseAudioContext, dest: AudioNode, noise: AudioBuffer, t: number) {
  const o = ctx.createOscillator();
  o.frequency.setValueAtTime(80, t);
  o.frequency.exponentialRampToValueAtTime(30, t + 1.2);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.5, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
  o.connect(g).connect(dest);
  o.start(t);
  o.stop(t + 1.5);
  const s = ctx.createBufferSource();
  s.buffer = noise;
  const f = ctx.createBiquadFilter();
  f.type = "lowpass";
  f.frequency.value = 900;
  const g2 = ctx.createGain();
  g2.gain.setValueAtTime(0.25, t);
  g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
  s.connect(f).connect(g2).connect(dest);
  s.start(t);
  s.stop(t + 0.7);
}

/** A playable URL for previews (mono 22 kHz WAV keeps it light). */
export async function musicPreviewUrl(id: string, duration: number, url?: string) {
  if (url) return url;
  const buf = await renderMusic(id, Math.min(duration, 90), 22050);
  const ch0 = buf.getChannelData(0);
  const blob = encodeWav(ch0, 22050);
  return URL.createObjectURL(blob);
}
