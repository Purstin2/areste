"use client";

import { ALL_FORMATS, AudioSampleSink, BlobSource, CanvasSink, Input } from "mediabunny";

export type Probe = {
  duration: number;
  width: number;
  height: number;
  hasAudio: boolean;
  hasVideo: boolean;
  canDecodeVideo: boolean;
  canDecodeAudio: boolean;
};

export function openInput(file: Blob) {
  return new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
}

export async function probe(file: Blob): Promise<Probe> {
  const input = openInput(file);
  try {
    const [video, audio] = await Promise.all([input.getPrimaryVideoTrack(), input.getPrimaryAudioTrack()]);
    const duration = await input.computeDuration();
    return {
      duration,
      width: video?.displayWidth ?? 0,
      height: video?.displayHeight ?? 0,
      hasAudio: !!audio,
      hasVideo: !!video,
      canDecodeVideo: video ? await video.canDecode() : false,
      canDecodeAudio: audio ? await audio.canDecode() : false,
    };
  } finally {
    input.dispose?.();
  }
}

export const TARGET_RATE = 16000;

/**
 * Decodes the audio track and streams it down to 16 kHz mono (box filter +
 * decimation). Memory stays ~115 MB even for a 1 h video.
 */
export async function extractAudio(file: Blob, duration: number, onProgress?: (p: number) => void): Promise<Float32Array> {
  const input = openInput(file);
  try {
    const track = await input.getPrimaryAudioTrack();
    if (!track) throw new Error("Este vídeo não tem áudio.");
    const sink = new AudioSampleSink(track);
    const out = new Float32Array(Math.ceil((duration + 2) * TARGET_RATE));
    let o = 0;
    let acc = 0;
    let cnt = 0;
    let next = 0;
    let srcIndex = 0;
    let ratio = 0;
    let lastReport = 0;
    let buf: Float32Array | null = null;

    for await (const sample of sink.samples()) {
      const frames = sample.numberOfFrames;
      const ch = sample.numberOfChannels;
      if (!ratio) {
        ratio = sample.sampleRate / TARGET_RATE;
        next = ratio;
      }
      if (!buf || buf.length < frames) buf = new Float32Array(frames);
      const mono = new Float32Array(frames);
      for (let c = 0; c < ch; c++) {
        sample.copyTo(buf, { planeIndex: c, format: "f32-planar" });
        for (let i = 0; i < frames; i++) mono[i] += buf[i] / ch;
      }
      for (let i = 0; i < frames; i++) {
        acc += mono[i];
        cnt++;
        srcIndex++;
        if (srcIndex >= next) {
          if (o < out.length) out[o++] = acc / cnt;
          acc = 0;
          cnt = 0;
          next += ratio;
        }
      }
      const t = sample.timestamp + sample.duration;
      sample.close();
      if (onProgress && t - lastReport > 2) {
        lastReport = t;
        onProgress(Math.min(1, t / duration));
      }
    }
    onProgress?.(1);
    return out.subarray(0, o);
  } finally {
    input.dispose?.();
  }
}

/** A small JPEG poster from ~10% into the video. */
export async function poster(file: Blob, duration: number, width = 360): Promise<string | undefined> {
  const input = openInput(file);
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track) return undefined;
    const sink = new CanvasSink(track, { width });
    const wc = await sink.getCanvas(Math.min(duration * 0.1, 8));
    if (!wc) return undefined;
    const canvas = wc.canvas;
    if ("convertToBlob" in canvas) {
      const blob = await (canvas as OffscreenCanvas).convertToBlob({ type: "image/jpeg", quality: 0.72 });
      return await blobToDataUrl(blob);
    }
    return (canvas as HTMLCanvasElement).toDataURL("image/jpeg", 0.72);
  } catch {
    return undefined;
  } finally {
    input.dispose?.();
  }
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

/** 16-bit PCM WAV, mono. */
export function encodeWav(samples: Float32Array, rate = TARGET_RATE): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const v = new DataView(buffer);
  const str = (o: number, s: string) => {
    for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i));
  };
  str(0, "RIFF");
  v.setUint32(4, 36 + samples.length * 2, true);
  str(8, "WAVE");
  str(12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  str(36, "data");
  v.setUint32(40, samples.length * 2, true);
  let o = 44;
  for (let i = 0; i < samples.length; i++, o += 2) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    v.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Blob([buffer], { type: "audio/wav" });
}
