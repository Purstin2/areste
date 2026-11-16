import { drawBackground, type BackgroundId } from "./backgrounds";
import { captionWords, emojiFor, paginate, styleById, type CaptionFont, type CaptionPage, type CaptionStyle } from "./captions";
import { buildTimeline, type Timeline } from "./timing";
import type { Clip, FilterId, Format, Project } from "./types";

// One deterministic renderer shared by the live preview and the exporter.
// Given a source frame and a time, it paints the finished clip.

type Ctx2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
type AnyCanvas = OffscreenCanvas | HTMLCanvasElement;

export type SfxEvent = { t: number; kind: "transition" | "page" | "hook" | "keyword" };

export type Scene = {
  clip: Clip;
  timeline: Timeline;
  pages: CaptionPage[];
  cropX: (t: number) => number;
  fonts: Record<CaptionFont, string>;
  emphasis: number[]; // source times of strong words
  cuts: number[]; // output times where a jump cut happens
  sfx: SfxEvent[];
  scratch?: AnyCanvas; // tiny canvas used for the cheap blur
  noise?: AnyCanvas; // film grain tile
};

export const FILTERS: Record<FilterId, { label: string; css: string; swatch: string }> = {
  natural: { label: "Natural", css: "none", swatch: "linear-gradient(135deg,#8a7a6a,#c9b8a2)" },
  vibrante: { label: "Vibrante", css: "saturate(1.35) contrast(1.08)", swatch: "linear-gradient(135deg,#ff5b3a,#ffd447)" },
  quente: { label: "Quente", css: "sepia(0.18) saturate(1.2) hue-rotate(-8deg) brightness(1.03)", swatch: "linear-gradient(135deg,#ff8a3d,#ffcf8a)" },
  frio: { label: "Frio", css: "saturate(0.95) hue-rotate(12deg) brightness(1.02) contrast(1.05)", swatch: "linear-gradient(135deg,#3d8aff,#9fd8ff)" },
  cinema: { label: "Cinema", css: "contrast(1.15) saturate(0.82) brightness(0.95)", swatch: "linear-gradient(135deg,#1f3a40,#d9a066)" },
  pb: { label: "P&B", css: "grayscale(1) contrast(1.15)", swatch: "linear-gradient(135deg,#111,#eee)" },
  retro: { label: "Retrô", css: "sepia(0.45) saturate(1.3) contrast(0.95) brightness(1.05)", swatch: "linear-gradient(135deg,#a0522d,#f4d58d)" },
  drama: { label: "Drama", css: "contrast(1.3) saturate(1.2) brightness(0.9)", swatch: "linear-gradient(135deg,#200,#c33)" },
};

/** When the hook title and the CTA show, so they never overlap on short clips. */
export function overlayTimes(duration: number) {
  const hookEnd = Math.min(3.2, Math.max(1.2, duration - 0.3));
  const ctaStart = duration >= 6.5 ? Math.max(hookEnd + 0.4, duration - 2.8) : null;
  return { hookEnd, ctaStart };
}

export function outputSize(format: Format, long = 1920) {
  const short = Math.round((long * 9) / 16);
  switch (format) {
    case "16:9":
      return { width: long, height: short };
    case "1:1":
      return { width: short, height: short };
    case "4:5":
      return { width: short, height: Math.round((short * 5) / 4) };
    default:
      return { width: short, height: long };
  }
}

export function buildScene(
  project: Pick<Project, "words" | "silences" | "retakes" | "fillers" | "settings" | "energy">,
  clip: Clip,
  cropX: (t: number) => number,
  fonts: Record<CaptionFont, string>,
): Scene {
  const timeline = buildTimeline(project, clip);
  const from = timeline.ranges[0].s;
  const to = timeline.ranges[timeline.ranges.length - 1].e;
  const extraHidden = project.settings.removeFillers ? new Set(project.fillers) : undefined;
  const words = captionWords(project.words, from, to, clip.edits, extraHidden).filter((w) => timeline.toOutput((w.s + w.e) / 2) !== null);
  const style = styleById(clip.edits.captionStyle);
  const pages = paginate(words, clip.edits.wordsPerPage || style.words, clip.edits.format === "16:9" ? 34 : 22);

  // emphasis: strong words, at most one every 1.4 s
  const emphasis: number[] = [];
  for (const w of words) {
    if (!w.key) continue;
    if (!emphasis.length || w.s - emphasis[emphasis.length - 1] > 1.4) emphasis.push(w.s);
  }
  const cuts = timeline.starts.slice(1);

  const sfx: SfxEvent[] = [{ t: 0.02, kind: "hook" }];
  for (const c of cuts) sfx.push({ t: c, kind: "transition" });
  for (const p of pages) {
    const o = timeline.toOutput(p.s);
    if (o !== null && o > 0.4) sfx.push({ t: o, kind: "page" });
  }
  let lastKey = -9;
  for (const t of emphasis) {
    const o = timeline.toOutput(t);
    if (o !== null && o - lastKey > 3) {
      sfx.push({ t: o, kind: "keyword" });
      lastKey = o;
    }
  }
  sfx.sort((a, b) => a.t - b.t);

  return { clip, timeline, pages, cropX, fonts, emphasis, cuts, sfx };
}

// ---------------------------------------------------------------- helpers

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const easeOut = (t: number) => 1 - Math.pow(1 - clamp01(t), 3);
const easeBack = (t: number) => {
  const x = clamp01(t);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};
const hash = (n: number) => {
  const x = Math.sin(n * 12.9898) * 43758.5453;
  return x - Math.floor(x);
};

function pageAt(pages: CaptionPage[], t: number) {
  let lo = 0;
  let hi = pages.length - 1;
  let idx = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (pages[mid].s <= t) {
      idx = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  if (idx < 0) return { page: null, idx: -1 };
  const p = pages[idx];
  const next = pages[idx + 1];
  const holdUntil = next ? Math.min(next.s, p.e + 0.6) : p.e + 0.6;
  return t <= holdUntil ? { page: p, idx } : { page: null, idx };
}

function roundRect(ctx: Ctx2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.max(0, Math.min(r, h / 2, w / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function newCanvas(w: number, h: number): AnyCanvas {
  if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(w, h);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

function drawSource(ctx: Ctx2D, src: CanvasImageSource, srcW: number, srcH: number, dx: number, dy: number, dw: number, dh: number, cx: number, zoom: number, cy = 0.5) {
  const aspect = dw / dh;
  let ch = srcH / zoom;
  let cw = ch * aspect;
  if (cw > srcW / zoom) {
    cw = srcW / zoom;
    ch = cw / aspect;
  }
  const sx = Math.min(srcW - cw, Math.max(0, cx * srcW - cw / 2));
  const sy = Math.min(srcH - ch, Math.max(0, cy * srcH - ch / 2));
  ctx.drawImage(src, sx, sy, cw, ch, dx, dy, dw, dh);
}

function drawBlurred(ctx: Ctx2D, scene: Scene, src: CanvasImageSource, srcW: number, srcH: number, x: number, y: number, w: number, h: number) {
  const tiny = (scene.scratch ??= newCanvas(36, 64));
  const tctx = tiny.getContext("2d") as Ctx2D;
  tiny.width = w > h ? 64 : 36;
  tiny.height = w > h ? 36 : 64;
  drawSource(tctx, src, srcW, srcH, 0, 0, tiny.width, tiny.height, 0.5, 1);
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(tiny, x, y, w, h);
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.fillRect(x, y, w, h);
  ctx.restore();
}

/** Where we are inside the current jump-cut segment (output time). */
function segmentAt(tl: Timeline, tOut: number) {
  let i = tl.starts.length - 1;
  while (i > 0 && tl.starts[i] > tOut) i--;
  const len = tl.ranges[i].e - tl.ranges[i].s;
  return { i, local: tOut - tl.starts[i], len };
}

function cameraZoom(scene: Scene, tSrc: number, tOut: number, pageIdx: number) {
  const e = scene.clip.edits;
  const k = clamp01(e.zoomStrength ?? 0.6);
  const seg = segmentAt(scene.timeline, tOut);
  const push = 1 + (0.03 + 0.07 * k) * clamp01(seg.local / Math.max(1.5, seg.len));
  let bump = 0;
  for (let i = scene.emphasis.length - 1; i >= 0; i--) {
    const d = tSrc - scene.emphasis[i];
    if (d < 0) continue;
    if (d < 1.2) bump = (0.06 + 0.12 * k) * Math.min(1, d / 0.1) * Math.exp(-Math.max(0, d - 0.1) / 0.45);
    break;
  }
  switch (e.zoomMode) {
    case "off":
      return 1;
    case "push":
      return push;
    case "emphasis":
      return 1 + bump;
    case "mix":
      return push * (1 + bump);
    default: {
      if (pageIdx < 0) return 1;
      const hi = 1 + 0.05 + 0.1 * k;
      const target = pageIdx % 2 ? hi : 1;
      const prev = pageIdx % 2 ? 1 : hi;
      const startedAt = scene.pages[pageIdx].s;
      return prev + (target - prev) * easeOut((tSrc - startedAt) / 0.16);
    }
  }
}

function transitionState(scene: Scene, tOut: number) {
  const kind = scene.clip.edits.transition;
  if (kind === "none") return null;
  const win = kind === "fade" ? 0.14 : kind === "glitch" ? 0.16 : 0.2;
  for (let i = scene.cuts.length - 1; i >= 0; i--) {
    const d = tOut - scene.cuts[i];
    if (d < 0) continue;
    if (d < win) return { kind, p: d / win, i };
    break;
  }
  return null;
}

// ---------------------------------------------------------------- frame

export function drawFrame(ctx: Ctx2D, W: number, H: number, src: CanvasImageSource | null, srcW: number, srcH: number, tSrc: number, scene: Scene) {
  const { clip, timeline, pages } = scene;
  const e = clip.edits;
  const tOut = timeline.toOutput(tSrc) ?? 0;
  const { page, idx } = pageAt(pages, tSrc);

  ctx.save();
  ctx.fillStyle = "#0b0908";
  ctx.fillRect(0, 0, W, H);

  const tr = transitionState(scene, tOut);
  let zoom = cameraZoom(scene, tSrc, tOut, idx);
  let offsetX = 0;
  let blur = 0;
  if (tr?.kind === "zoom") {
    zoom *= 1 + 0.22 * (1 - easeOut(tr.p));
    blur = 6 * (1 - tr.p);
  } else if (tr?.kind === "whip") {
    offsetX = W * 0.32 * Math.pow(1 - tr.p, 2) * (tr.i % 2 ? -1 : 1);
    blur = 8 * (1 - tr.p);
  }
  const cx = e.reframe === "manual" ? e.manualX : e.reframe === "auto" ? scene.cropX(tSrc) : 0.5;

  if (src && srcW && srcH) {
    const css = FILTERS[e.filter]?.css ?? "none";
    const f = [css !== "none" ? css : "", blur > 0.3 ? `blur(${blur.toFixed(1)}px)` : ""].filter(Boolean).join(" ");
    if ("filter" in ctx) ctx.filter = f || "none";
    ctx.save();
    ctx.translate(offsetX, 0);
    if (e.layout === "blur") {
      drawBlurred(ctx, scene, src, srcW, srcH, 0, 0, W, H);
      // fit the whole picture: a band on vertical frames, pillars on wide ones
      const fit = Math.min(W / srcW, (H * (H > W ? 0.62 : 1)) / srcH);
      const w2 = srcW * fit;
      const fh = srcH * fit;
      drawSource(ctx, src, srcW, srcH, (W - w2) / 2, (H - fh) / 2 - (H > W ? H * 0.04 : 0), w2, fh, 0.5, Math.min(1.08, zoom));
    } else if (e.layout === "split" && H > W) {
      drawSource(ctx, src, srcW, srcH, 0, 0, W, H / 2, cx, zoom, 0.45);
      const bg = (e.background ?? "blur") as BackgroundId;
      if (bg === "blur") drawBlurred(ctx, scene, src, srcW, srcH, 0, H / 2, W, H / 2);
      else drawBackground(ctx, bg, 0, H / 2, W, H / 2, tOut);
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      ctx.fillRect(0, H / 2 - 2, W, 4);
    } else {
      drawSource(ctx, src, srcW, srcH, 0, 0, W, H, cx, zoom, 0.46);
    }
    ctx.restore();
    if ("filter" in ctx) ctx.filter = "none";
  }

  // transition overlays
  if (tr?.kind === "flash") {
    ctx.fillStyle = `rgba(255,255,255,${(0.85 * Math.pow(1 - tr.p, 2)).toFixed(3)})`;
    ctx.fillRect(0, 0, W, H);
  } else if (tr?.kind === "fade") {
    ctx.fillStyle = `rgba(0,0,0,${(0.9 * (1 - tr.p)).toFixed(3)})`;
    ctx.fillRect(0, 0, W, H);
  } else if (tr?.kind === "glitch") {
    drawGlitch(ctx, W, H, tr.p, tOut);
  }

  if (e.vignette) {
    const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(1, "rgba(0,0,0,0.55)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
  if (e.grain) drawGrain(ctx, W, H, scene, tOut);

  const base = Math.min(W, H);
  if (page) drawCaption(ctx, W, H, base, page, tSrc, scene);
  const ov = overlayTimes(timeline.duration);
  if (e.showHookTitle && e.hookTitle && tOut < ov.hookEnd) drawHookTitle(ctx, W, H, base, e.hookTitle, tOut, scene, ov.hookEnd);
  if (e.cta.enabled && e.cta.text && ov.ctaStart !== null && tOut > ov.ctaStart) drawCta(ctx, W, H, base, e.cta.text, tOut - ov.ctaStart, scene, e.cta.style);
  if (e.progressBar) {
    const h = Math.max(5, Math.round(H * 0.0045));
    ctx.fillStyle = "rgba(255,255,255,0.22)";
    ctx.fillRect(0, H - h, W, h);
    ctx.fillStyle = "#FF5B3A";
    ctx.fillRect(0, H - h, (W * tOut) / Math.max(0.1, timeline.duration), h);
  }
  ctx.restore();
}

function drawGlitch(ctx: Ctx2D, W: number, H: number, p: number, t: number) {
  const canvas = ctx.canvas as AnyCanvas;
  const strength = 1 - p;
  for (let i = 0; i < 7; i++) {
    const y = Math.floor(hash(t * 31 + i) * H);
    const h = Math.floor((0.02 + hash(i * 7 + t) * 0.07) * H);
    const dx = (hash(t * 13 + i * 3) - 0.5) * W * 0.12 * strength;
    try {
      ctx.drawImage(canvas, 0, y, W, h, dx, y, W, h);
    } catch {}
  }
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  ctx.fillStyle = `rgba(255,0,80,${0.18 * strength})`;
  ctx.fillRect(-W * 0.01, 0, W, H);
  ctx.fillStyle = `rgba(0,240,255,${0.14 * strength})`;
  ctx.fillRect(W * 0.01, 0, W, H);
  ctx.restore();
}

function drawGrain(ctx: Ctx2D, W: number, H: number, scene: Scene, t: number) {
  if (!scene.noise) {
    const n = newCanvas(160, 160);
    const nctx = n.getContext("2d") as Ctx2D;
    const img = nctx.createImageData(160, 160);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.floor(hash(i * 0.37) * 255);
      img.data[i] = v;
      img.data[i + 1] = v;
      img.data[i + 2] = v;
      img.data[i + 3] = 34;
    }
    nctx.putImageData(img, 0, 0);
    scene.noise = n;
  }
  const ox = Math.floor(hash(Math.floor(t * 24)) * 160);
  const oy = Math.floor(hash(Math.floor(t * 24) + 9) * 160);
  ctx.save();
  ctx.globalCompositeOperation = "overlay";
  for (let x = -ox; x < W; x += 160) for (let y = -oy; y < H; y += 160) ctx.drawImage(scene.noise, x, y);
  ctx.restore();
}

// ---------------------------------------------------------------- captions

function fontFor(style: CaptionStyle, scene: Scene, size: number) {
  return `${style.italic ? "italic " : ""}${style.weight} ${Math.round(size)}px ${scene.fonts[style.font] || "sans-serif"}`;
}

function setSpacing(ctx: Ctx2D, px: number) {
  if ("letterSpacing" in ctx) (ctx as unknown as { letterSpacing: string }).letterSpacing = `${px.toFixed(1)}px`;
}

function drawCaption(ctx: Ctx2D, W: number, H: number, base: number, page: CaptionPage, t: number, scene: Scene) {
  const e = scene.clip.edits;
  const style = styleById(e.captionStyle);
  const size = style.size * base * e.captionScale * (W > H ? 0.8 : 1);
  const upper = style.uppercase && e.uppercase;
  ctx.save();
  ctx.font = fontFor(style, scene, size);
  setSpacing(ctx, (style.spacing ?? 0) * size);
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";

  const words = page.words.map((w) => ({ ...w, label: upper ? w.text.toLocaleUpperCase("pt-BR") : w.text }));
  const space = ctx.measureText(" ").width + (style.active.kind === "pill" ? size * 0.25 : 0);
  const maxW = W * (W > H ? 0.7 : 0.86);
  const lines: { items: typeof words; width: number }[] = [];
  let line: typeof words = [];
  let lw = 0;
  for (const w of words) {
    const ww = ctx.measureText(w.label).width;
    if (line.length && lw + space + ww > maxW) {
      lines.push({ items: line, width: lw });
      line = [];
      lw = 0;
    }
    lw += (line.length ? space : 0) + ww;
    line.push(w);
  }
  if (line.length) lines.push({ items: line, width: lw });

  const lh = size * (style.block ? 1.32 : 1.16);
  const cy = e.captionY * H;
  const top = cy - (lines.length * lh) / 2 + lh / 2;
  let activeIdx = -1;
  for (let k = 0; k < words.length; k++) if (words[k].s <= t) activeIdx = k;

  // page entrance
  const pe = clamp01((t - page.s) / 0.22);
  let alpha = 1;
  let sc = 1;
  let dy = 0;
  switch (style.entrance) {
    case "pop":
      sc = 0.72 + 0.28 * easeBack(pe);
      alpha = Math.min(1, pe * 3);
      break;
    case "slide":
      dy = size * 0.6 * (1 - easeOut(pe));
      alpha = Math.min(1, pe * 2.5);
      break;
    case "fade":
      alpha = easeOut(pe);
      break;
    case "zoom":
      sc = 1.35 - 0.35 * easeOut(pe);
      alpha = Math.min(1, pe * 2.5);
      break;
    case "drop":
      dy = -size * 0.9 * (1 - easeBack(pe));
      alpha = Math.min(1, pe * 3);
      break;
  }
  ctx.globalAlpha = alpha;
  ctx.translate(W / 2, cy + dy);
  ctx.rotate(((style.rotate ?? 0) * Math.PI) / 180);
  ctx.scale(sc, sc);
  ctx.translate(-W / 2, -cy);

  if (e.emojis) {
    const emoji = emojiFor(page.words.map((w) => w.text).join(" "));
    if (emoji) {
      const p = easeBack((t - page.s) / 0.25);
      ctx.save();
      ctx.font = `${Math.round(size * 1.15 * Math.max(0.01, p))}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText(emoji, W / 2, top - lh * 1.05);
      ctx.restore();
    }
  }

  let k = 0;
  lines.forEach((ln, li) => {
    const y = top + li * lh;
    let x = (W - ln.width) / 2;
    if (style.block) {
      const padX = size * 0.38;
      const padY = size * 0.12;
      ctx.fillStyle = style.block.color;
      roundRect(ctx, x - padX, y - lh / 2 - padY / 2 + size * 0.04, ln.width + padX * 2, lh + padY - size * 0.08, size * style.block.radius * 2);
      ctx.fill();
    }
    for (const w of ln.items) {
      const ww = ctx.measureText(w.label).width;
      const isActive = k === activeIdx;
      const spoken = k <= activeIdx;
      if (style.entrance === "word" && !spoken) {
        x += ww + space;
        k++;
        continue;
      }
      const pw = clamp01((t - w.s) / Math.max(0.08, w.e - w.s));
      const pop = isActive && style.active.scale > 1 ? 1 + (style.active.scale - 1) * easeBack((t - w.s) / 0.14) : 1;
      let jx = 0;
      let jy = 0;
      if (isActive && style.bounce) jy = -size * 0.16 * Math.sin(Math.PI * clamp01((t - w.s) / 0.28));
      if (isActive && style.shake && t - w.s < 0.18) {
        jx = (hash(t * 97 + k) - 0.5) * size * 0.12;
        jy += (hash(t * 53 + k) - 0.5) * size * 0.12;
      }

      ctx.save();
      ctx.translate(x + ww / 2 + jx, y + jy);
      ctx.scale(pop, pop);
      const fx = isActive ? style.active.kind : "none";
      const boxPadX = size * 0.14;

      if (fx === "box" || fx === "invert") {
        ctx.fillStyle = style.active.color;
        roundRect(ctx, -ww / 2 - boxPadX, -lh / 2 + size * 0.06, ww + boxPadX * 2, lh - size * 0.12, size * 0.16);
        ctx.fill();
      } else if (fx === "pill") {
        const colors = [style.active.color, style.active.color2 ?? style.active.color, style.active.color3 ?? style.active.color];
        ctx.fillStyle = colors[w.i % 3];
        roundRect(ctx, -ww / 2 - size * 0.22, -size * 0.62, ww + size * 0.44, size * 1.24, size * 0.62);
        ctx.fill();
      } else if (fx === "marker") {
        ctx.save();
        ctx.rotate(-0.04);
        ctx.fillStyle = style.active.color;
        ctx.globalAlpha *= 0.92;
        ctx.fillRect(-ww / 2 - size * 0.12, -size * 0.34, (ww + size * 0.24) * Math.max(0.15, easeOut(pw * 1.6)), size * 0.72);
        ctx.restore();
      }

      let fill: string | CanvasGradient = style.color;
      if (style.dim && !spoken) fill = style.dim;
      if (!isActive && e.keywordHighlight && w.key) fill = style.keyword ?? "#FFD447";
      if (fx === "color" || fx === "glow") fill = style.active.color;
      if (fx === "box" || fx === "invert" || fx === "pill" || fx === "marker") fill = style.active.text ?? "#000";
      if (fx === "gradient") {
        const g = ctx.createLinearGradient(-ww / 2, -size / 2, ww / 2, size / 2);
        g.addColorStop(0, style.active.color);
        g.addColorStop(1, style.active.color2 ?? style.active.color);
        fill = g;
      }

      const plainBg = fx === "box" || fx === "invert" || fx === "pill" || fx === "marker";
      if (style.glow) {
        ctx.shadowColor = style.glow;
        ctx.shadowBlur = size * 0.5;
      }
      if (fx === "glow") {
        ctx.shadowColor = style.active.color;
        ctx.shadowBlur = size * 0.7;
      }
      if (style.shadow && !plainBg && !style.glow && fx !== "glow") {
        ctx.shadowColor = style.shadow.color;
        ctx.shadowBlur = style.shadow.blur * size;
        ctx.shadowOffsetY = style.shadow.y * size;
        ctx.shadowOffsetX = (style.shadow.x ?? 0) * size;
      }
      if (fx === "outline") {
        ctx.lineJoin = "round";
        ctx.lineWidth = size * 0.26;
        ctx.strokeStyle = style.active.color;
        ctx.strokeText(w.label, -ww / 2, 0);
        ctx.shadowColor = "transparent";
      }
      if (style.stroke && !plainBg) {
        ctx.lineJoin = "round";
        ctx.miterLimit = 2;
        ctx.lineWidth = style.stroke.width * size;
        ctx.strokeStyle = style.stroke.color;
        ctx.strokeText(w.label, -ww / 2, 0);
        ctx.shadowColor = "transparent";
      }

      if (fx === "fill") {
        ctx.fillStyle = style.dim && !spoken ? style.dim : style.color;
        ctx.fillText(w.label, -ww / 2, 0);
        ctx.save();
        ctx.beginPath();
        ctx.rect(-ww / 2 - 2, -size, (ww + 4) * pw, size * 2);
        ctx.clip();
        ctx.shadowColor = "transparent";
        ctx.fillStyle = style.active.color;
        ctx.fillText(w.label, -ww / 2, 0);
        ctx.restore();
      } else if (style.entrance === "typewriter" && isActive) {
        const chars = Math.max(1, Math.ceil(w.label.length * pw));
        ctx.fillStyle = fill;
        ctx.fillText(w.label.slice(0, chars), -ww / 2, 0);
      } else {
        ctx.fillStyle = fill;
        ctx.fillText(w.label, -ww / 2, 0);
      }

      if (fx === "underline") {
        ctx.shadowColor = "transparent";
        ctx.fillStyle = style.active.color;
        ctx.fillRect(-ww / 2, size * 0.5, ww * Math.max(0.2, easeOut(pw * 1.4)), size * 0.11);
      }
      ctx.restore();
      x += ww + space;
      k++;
    }
  });
  ctx.restore();
}

// ---------------------------------------------------------------- overlays

function wrap(ctx: Ctx2D, text: string, maxW: number, maxLines = 3) {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(test).width > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else cur = test;
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    const head = lines.slice(0, maxLines);
    head[maxLines - 1] = `${head[maxLines - 1].replace(/\s+\S*$/, "")}…`;
    return head;
  }
  return lines;
}

function drawHookTitle(ctx: Ctx2D, W: number, H: number, base: number, text: string, t: number, scene: Scene, end = 3.2) {
  const kind = scene.clip.edits.hookStyle;
  const size = base * (W > H ? 0.056 : 0.07);
  const inP = easeOut(t / 0.35);
  const outP = t > end - 0.4 ? 1 - easeOut((t - (end - 0.4)) / 0.4) : 1;
  const alpha = inP * outP;
  if (alpha <= 0.01) return;
  const font = (w: number, s: number) => `${w} ${Math.round(s)}px ${scene.fonts.bricolage || "sans-serif"}`;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";

  if (kind === "banner") {
    ctx.font = font(800, size * 0.9);
    const lines = wrap(ctx, text.toLocaleUpperCase("pt-BR"), W * 0.84, 2);
    const lh = size * 1.1;
    const h = lines.length * lh + size * 0.8;
    const y = H * 0.12;
    const slide = (1 - inP) * W;
    ctx.fillStyle = "#FF5B3A";
    ctx.fillRect(-slide, y, W, h);
    ctx.fillStyle = "#FFD447";
    ctx.fillRect(-slide, y + h - size * 0.12, W, size * 0.12);
    ctx.fillStyle = "#ffffff";
    lines.forEach((l, i) => ctx.fillText(l, W / 2 - slide, y + size * 0.4 + lh / 2 + i * lh));
  } else if (kind === "sticker") {
    ctx.font = font(800, size);
    const lines = wrap(ctx, text, W * 0.72, 3);
    const lh = size * 1.15;
    const widest = Math.max(...lines.map((l) => ctx.measureText(l).width));
    const bw = widest + size * 1.2;
    const bh = lines.length * lh + size * 0.9;
    const cy = H * 0.17 + bh / 2;
    const s = 0.6 + 0.4 * easeBack(t / 0.4);
    ctx.translate(W / 2, cy);
    ctx.rotate((-4 * Math.PI) / 180);
    ctx.scale(s, s);
    ctx.fillStyle = "#111";
    roundRect(ctx, -bw / 2 + size * 0.12, -bh / 2 + size * 0.14, bw, bh, size * 0.3);
    ctx.fill();
    ctx.fillStyle = "#FFD447";
    roundRect(ctx, -bw / 2, -bh / 2, bw, bh, size * 0.3);
    ctx.fill();
    ctx.fillStyle = "#120d07";
    lines.forEach((l, i) => ctx.fillText(l, 0, -bh / 2 + size * 0.45 + lh / 2 + i * lh));
  } else if (kind === "neon") {
    ctx.font = font(800, size);
    const lines = wrap(ctx, text.toLocaleUpperCase("pt-BR"), W * 0.78, 3);
    const lh = size * 1.18;
    const widest = Math.max(...lines.map((l) => ctx.measureText(l).width));
    const bw = widest + size * 1.2;
    const bh = lines.length * lh + size * 0.9;
    const y = H * 0.15;
    ctx.fillStyle = "rgba(8,6,20,0.72)";
    roundRect(ctx, (W - bw) / 2, y, bw, bh, size * 0.3);
    ctx.fill();
    ctx.lineWidth = size * 0.08;
    ctx.strokeStyle = "#00F0FF";
    ctx.shadowColor = "#00F0FF";
    ctx.shadowBlur = size * 0.6;
    ctx.stroke();
    ctx.fillStyle = "#e9fdff";
    lines.forEach((l, i) => ctx.fillText(l, W / 2, y + size * 0.45 + lh / 2 + i * lh));
  } else if (kind === "minimal") {
    ctx.font = font(800, size * 0.92);
    const lines = wrap(ctx, text, W * 0.8, 3);
    const lh = size * 1.12;
    ctx.shadowColor = "rgba(0,0,0,0.75)";
    ctx.shadowBlur = size * 0.4;
    ctx.fillStyle = "#ffffff";
    lines.forEach((l, i) => ctx.fillText(l, W / 2, H * 0.13 + lh / 2 + i * lh - (1 - inP) * size));
  } else {
    ctx.font = font(800, size);
    const lines = wrap(ctx, text, W * 0.78, 3);
    const lh = size * 1.18;
    const widest = Math.max(...lines.map((l) => ctx.measureText(l).width));
    const padX = size * 0.6;
    const padY = size * 0.45;
    const boxW = widest + padX * 2;
    const boxH = lines.length * lh + padY * 2;
    const cy = H * (W > H ? 0.16 : 0.15) + boxH / 2 - (1 - inP) * size * 1.2;
    ctx.translate(W / 2, cy);
    ctx.rotate((-1.6 * Math.PI) / 180);
    ctx.shadowColor = "rgba(0,0,0,0.35)";
    ctx.shadowBlur = size * 0.6;
    ctx.shadowOffsetY = size * 0.18;
    ctx.fillStyle = "#ffffff";
    roundRect(ctx, -boxW / 2, -boxH / 2, boxW, boxH, size * 0.38);
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.fillStyle = "#FFD447";
    roundRect(ctx, -boxW / 2 + size * 0.25, -boxH / 2 - size * 0.36, size * 3.6, size * 0.72, size * 0.36);
    ctx.fill();
    ctx.fillStyle = "#120d07";
    ctx.font = font(800, size * 0.4);
    ctx.fillText("ASSISTA ATÉ O FIM", -boxW / 2 + size * 0.25 + size * 1.8, -boxH / 2 + size * 0.01);
    ctx.font = font(800, size);
    lines.forEach((l, i) => ctx.fillText(l, 0, -boxH / 2 + padY + lh / 2 + i * lh));
  }
  ctx.restore();
}

function drawCta(ctx: Ctx2D, W: number, H: number, base: number, text: string, t: number, scene: Scene, kind: "pill" | "card" | "arrow") {
  const size = base * 0.05;
  const p = Math.max(0.01, easeBack(t / 0.45));
  ctx.save();
  ctx.font = `800 ${Math.round(size)}px ${scene.fonts.bricolage || "sans-serif"}`;
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  const label = kind === "arrow" ? `${text} →` : text;
  const tw = ctx.measureText(label).width;
  const plus = size * 1.25;
  const w = tw + size * 1.4 + (kind === "pill" ? plus : 0);
  const h = size * 2.1;
  const y = H * (W > H ? 0.18 : 0.2);
  ctx.translate(W / 2, y);
  ctx.scale(p, p);
  ctx.shadowColor = "rgba(0,0,0,0.4)";
  ctx.shadowBlur = size * 0.8;
  ctx.shadowOffsetY = size * 0.25;
  ctx.fillStyle = kind === "card" ? "#ffffff" : "#FF5B3A";
  roundRect(ctx, -w / 2, -h / 2, w, h, kind === "card" ? size * 0.4 : h / 2);
  ctx.fill();
  ctx.shadowColor = "transparent";
  if (kind === "pill") {
    ctx.fillStyle = "#170804";
    ctx.beginPath();
    ctx.arc(-w / 2 + h / 2 + size * 0.1, 0, size * 0.62, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#FF5B3A";
    ctx.fillRect(-w / 2 + h / 2 + size * 0.1 - size * 0.32, -size * 0.07, size * 0.64, size * 0.14);
    ctx.fillRect(-w / 2 + h / 2 + size * 0.1 - size * 0.07, -size * 0.32, size * 0.14, size * 0.64);
  }
  ctx.fillStyle = kind === "card" ? "#120d07" : "#170804";
  ctx.fillText(label, kind === "pill" ? plus / 2 : 0, size * 0.04);
  ctx.restore();
}

// ---------------------------------------------------------------- fonts

export async function ensureFonts(fonts: Record<CaptionFont, string>, styleId: string) {
  const style = styleById(styleId);
  try {
    await Promise.all([document.fonts.load(`${style.italic ? "italic " : ""}${style.weight} 48px ${fonts[style.font]}`), document.fonts.load(`800 48px ${fonts.bricolage}`)]);
  } catch {}
}

export function resolveFonts(el: Element): Record<CaptionFont, string> {
  const cs = getComputedStyle(el);
  const keys: CaptionFont[] = ["anton", "montserrat", "archivo", "luckiest", "bebas", "poppins", "bricolage", "bangers", "oswald", "marker", "rubik", "lilita", "titan", "russo", "teko", "fredoka", "blackops", "kanit", "playfair", "caveat"];
  return Object.fromEntries(keys.map((k) => [k, cs.getPropertyValue(`--cap-${k}`).trim() || "sans-serif"])) as Record<CaptionFont, string>;
}
