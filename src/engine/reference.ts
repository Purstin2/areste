"use client";

import { CanvasSink } from "mediabunny";
import { blobToDataUrl, openInput, probe } from "./media";

// Learns the editing rhythm of a reference video: how often it cuts (measured
// from frame differences) plus a few frames for the vision model to read the
// caption look, framing and color.

export type ReferenceStats = {
  duration: number;
  vertical: boolean;
  cutsPerMinute: number;
  avgShot: number; // seconds
  motion: number; // 0..1 average frame change
  frames: string[]; // jpeg data urls
};

async function toJpeg(canvas: OffscreenCanvas | HTMLCanvasElement) {
  if ("convertToBlob" in canvas) return blobToDataUrl(await canvas.convertToBlob({ type: "image/jpeg", quality: 0.7 }));
  return canvas.toDataURL("image/jpeg", 0.7);
}

export async function analyzeReference(file: Blob, onProgress?: (p: number) => void): Promise<ReferenceStats> {
  const info = await probe(file);
  if (!info.hasVideo || !info.canDecodeVideo) throw new Error("Não consegui ler a imagem desse vídeo. Tente um MP4.");
  const span = Math.min(info.duration, 90);
  const input = openInput(file);
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track) throw new Error("Vídeo sem imagem.");

    // 1) cut detection on a tiny grayscale version, 6 frames per second
    const tiny = new CanvasSink(track, { width: 48, height: 27, fit: "fill", poolSize: 2 });
    const step = 1 / 6;
    const times: number[] = [];
    for (let t = 0; t < span; t += step) times.push(Math.round(t * 1000) / 1000);
    let prev: Uint8ClampedArray | null = null;
    const diffs: number[] = [];
    let k = 0;
    for await (const wc of tiny.canvasesAtTimestamps(times)) {
      k++;
      if (!wc) continue;
      const ctx = (wc.canvas as OffscreenCanvas).getContext("2d") as OffscreenCanvasRenderingContext2D | null;
      if (!ctx) continue;
      const px = ctx.getImageData(0, 0, 48, 27).data;
      const gray = new Uint8ClampedArray(48 * 27);
      for (let i = 0; i < gray.length; i++) gray[i] = (px[i * 4] * 3 + px[i * 4 + 1] * 6 + px[i * 4 + 2]) / 10;
      if (prev) {
        let d = 0;
        for (let i = 0; i < gray.length; i++) d += Math.abs(gray[i] - prev[i]);
        diffs.push(d / gray.length / 255);
      }
      prev = gray;
      if (k % 20 === 0) onProgress?.(Math.min(0.8, (k / times.length) * 0.8));
    }
    const sorted = [...diffs].sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)] ?? 0;
    const threshold = Math.max(0.11, median * 4);
    let cuts = 0;
    let lastCut = -1;
    diffs.forEach((d, i) => {
      const t = (i + 1) * step;
      if (d > threshold && t - lastCut > 0.4) {
        cuts++;
        lastCut = t;
      }
    });
    const minutes = Math.max(0.25, span / 60);

    // 2) three frames for the vision model (its limit)
    // small frames: the free vision model counts every pixel against a tight token budget
    const big = new CanvasSink(track, { width: info.width >= info.height ? 448 : 252, poolSize: 1 });
    const frames: string[] = [];
    for (const f of [0.18, 0.5, 0.82]) {
      const wc = await big.getCanvas(span * f);
      if (wc) frames.push(await toJpeg(wc.canvas as OffscreenCanvas));
    }
    onProgress?.(1);
    return {
      duration: info.duration,
      vertical: info.height > info.width,
      cutsPerMinute: Math.round((cuts / minutes) * 10) / 10,
      avgShot: Math.round((span / Math.max(1, cuts + 1)) * 10) / 10,
      motion: Math.round(median * 1000) / 1000,
      frames,
    };
  } finally {
    input.dispose?.();
  }
}
