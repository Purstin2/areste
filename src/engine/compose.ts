import { captionWords, emojiFor, paginate, styleById, type CaptionFont, type CaptionPage, type CaptionStyle } from "./captions";
import { drawBackground, type BackgroundId } from "./backgrounds";
import { buildTimeline, type Timeline } from "./timing";
import type { Clip, Format, Project } from "./types";

// One deterministic renderer shared by the live preview and the exporter.
// Given a source frame and a time, it paints the finished vertical clip.

type Ctx2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export type Scene = {
  clip: Clip;
  timeline: Timeline;
  pages: CaptionPage[];
  cropX: (t: number) => number;
  fonts: Record<CaptionFont, string>;
  scratch?: OffscreenCanvas | HTMLCanvasElement; // tiny canvas used for the cheap blur
};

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
  project: Pick<Project, "words" | "silences" | "retakes" | "fillers" | "settings">,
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
  return { clip, timeline, pages, cropX, fonts };
}

const easeOut = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
const easeBack = (t: number) => {
  const x = Math.min(1, Math.max(0, t));
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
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
  const rr = Math.min(r, h / 2, w / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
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
  let tiny = scene.scratch;
  if (!tiny) {
    tiny = typeof OffscreenCanvas !== "undefined" ? new OffscreenCanvas(36, 64) : document.createElement("canvas");
    tiny.width = 36;
    tiny.height = 64;
    scene.scratch = tiny;
  }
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

export function drawFrame(ctx: Ctx2D, W: number, H: number, src: CanvasImageSource | null, srcW: number, srcH: number, tSrc: number, scene: Scene) {
  const { clip, timeline, pages } = scene;
  const e = clip.edits;
  const tOut = timeline.toOutput(tSrc) ?? 0;

  ctx.save();
  ctx.fillStyle = "#0b0908";
  ctx.fillRect(0, 0, W, H);

  // camera: punch-in zoom alternating per caption page
  const { page, idx } = pageAt(pages, tSrc);
  let zoom = 1;
  if (e.zoomPunch && idx >= 0) {
    const target = idx % 2 ? 1.1 : 1;
    const prev = idx % 2 ? 1 : 1.1;
    const startedAt = pages[idx].s;
    zoom = prev + (target - prev) * easeOut((tSrc - startedAt) / 0.16);
  }
  const cx = e.reframe === "manual" ? e.manualX : e.reframe === "auto" ? scene.cropX(tSrc) : 0.5;

  if (src && srcW && srcH) {
    if (e.layout === "blur") {
      drawBlurred(ctx, scene, src, srcW, srcH, 0, 0, W, H);
      const fw = W;
      let fh = (W * srcH) / srcW;
      let w2 = fw;
      if (fh > H * 0.62) {
        fh = H * 0.62;
        w2 = (fh * srcW) / srcH;
      }
      drawSource(ctx, src, srcW, srcH, (W - w2) / 2, (H - fh) / 2 - H * 0.04, w2, fh, 0.5, zoom > 1 ? 1.04 : 1);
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
  }

  const base = Math.min(W, H);

  // captions
  if (page) drawCaption(ctx, W, H, base, page, tSrc, scene);

  // hook title (first seconds)
  if (e.showHookTitle && e.hookTitle && tOut < 3.2) drawHookTitle(ctx, W, H, base, e.hookTitle, tOut, scene);

  // CTA (last seconds)
  if (e.cta.enabled && e.cta.text && tOut > timeline.duration - 2.8) drawCta(ctx, W, H, base, e.cta.text, tOut - (timeline.duration - 2.8), scene, e.cta.style);

  // progress bar
  if (e.progressBar) {
    const h = Math.max(5, Math.round(H * 0.0045));
    ctx.fillStyle = "rgba(255,255,255,0.22)";
    ctx.fillRect(0, H - h, W, h);
    ctx.fillStyle = "#FF5B3A";
    ctx.fillRect(0, H - h, (W * tOut) / Math.max(0.1, timeline.duration), h);
  }
  ctx.restore();
}

function fontFor(style: CaptionStyle, scene: Scene, size: number) {
  return `${style.weight} ${Math.round(size)}px ${scene.fonts[style.font] || "sans-serif"}`;
}

function drawCaption(ctx: Ctx2D, W: number, H: number, base: number, page: CaptionPage, t: number, scene: Scene) {
  const e = scene.clip.edits;
  const style = styleById(e.captionStyle);
  const size = style.size * base * e.captionScale * (W > H ? 0.8 : 1);
  const upper = style.uppercase && e.uppercase;
  ctx.font = fontFor(style, scene, size);
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";

  const words = page.words.map((w) => ({ ...w, label: upper ? w.text.toLocaleUpperCase("pt-BR") : w.text }));
  const space = ctx.measureText(" ").width;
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

  const lh = size * 1.14;
  const cy = e.captionY * H;
  const top = cy - (lines.length * lh) / 2 + lh / 2;
  let activeIdx = -1;
  for (let k = 0; k < words.length; k++) if (words[k].s <= t) activeIdx = k;

  // optional emoji above the block
  if (e.emojis) {
    const emoji = emojiFor(page.words.map((w) => w.text).join(" "));
    if (emoji) {
      const p = easeBack((t - page.s) / 0.25);
      ctx.save();
      ctx.font = `${Math.round(size * 1.15 * p)}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText(emoji, W / 2, top - lh * 1.05);
      ctx.restore();
      ctx.font = fontFor(style, scene, size);
    }
  }

  let k = 0;
  lines.forEach((ln, li) => {
    const y = top + li * lh;
    let x = (W - ln.width) / 2;
    if (style.block) {
      const padX = size * 0.35;
      const padY = size * 0.18;
      ctx.fillStyle = style.block.color;
      roundRect(ctx, x - padX, y - lh / 2 - padY / 2, ln.width + padX * 2, lh + padY, size * style.block.radius);
      ctx.fill();
    }
    for (const w of ln.items) {
      const ww = ctx.measureText(w.label).width;
      const isActive = k === activeIdx;
      const spoken = k <= activeIdx;
      const pop = isActive && style.active.scale > 1 ? 1 + (style.active.scale - 1) * easeBack((t - w.s) / 0.14) : 1;

      ctx.save();
      ctx.translate(x + ww / 2, y);
      ctx.scale(pop, pop);
      if (isActive && style.active.kind === "box") {
        const padX = size * 0.14;
        ctx.fillStyle = style.active.color;
        roundRect(ctx, -ww / 2 - padX, -lh / 2 + size * 0.04, ww + padX * 2, lh - size * 0.08, size * 0.16);
        ctx.fill();
      }
      let fill = style.color;
      if (style.dim && !spoken) fill = style.dim;
      if (isActive && style.active.kind === "color") fill = style.active.color;
      if (isActive && style.active.kind === "box") fill = style.active.text ?? "#000";

      const withStroke = style.stroke && !(isActive && style.active.kind === "box");
      if (style.shadow) {
        ctx.shadowColor = style.shadow.color;
        ctx.shadowBlur = style.shadow.blur * size;
        ctx.shadowOffsetY = style.shadow.y * size;
      }
      if (withStroke && style.stroke) {
        ctx.lineJoin = "round";
        ctx.miterLimit = 2;
        ctx.lineWidth = style.stroke.width * size;
        ctx.strokeStyle = style.stroke.color;
        ctx.strokeText(w.label, -ww / 2, 0);
        ctx.shadowColor = "transparent";
      }
      ctx.fillStyle = fill;
      ctx.fillText(w.label, -ww / 2, 0);
      if (isActive && style.active.kind === "underline") {
        ctx.shadowColor = "transparent";
        ctx.fillStyle = style.active.color;
        ctx.fillRect(-ww / 2, lh * 0.32, ww, size * 0.12);
      }
      ctx.restore();
      x += ww + space;
      k++;
    }
  });
}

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

function drawHookTitle(ctx: Ctx2D, W: number, H: number, base: number, text: string, t: number, scene: Scene) {
  const size = base * (W > H ? 0.056 : 0.07);
  const inP = easeOut(t / 0.35);
  const outP = t > 2.8 ? 1 - easeOut((t - 2.8) / 0.4) : 1;
  const alpha = inP * outP;
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `800 ${Math.round(size)}px ${scene.fonts.bricolage || "sans-serif"}`;
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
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
  ctx.font = `800 ${Math.round(size * 0.4)}px ${scene.fonts.bricolage || "sans-serif"}`;
  ctx.fillText("ASSISTA ATÉ O FIM", -boxW / 2 + size * 0.25 + size * 1.8, -boxH / 2 + size * 0.01);
  ctx.font = `800 ${Math.round(size)}px ${scene.fonts.bricolage || "sans-serif"}`;
  lines.forEach((l, i) => ctx.fillText(l, 0, -boxH / 2 + padY + lh / 2 + i * lh));
  ctx.restore();
}

function drawCta(ctx: Ctx2D, W: number, H: number, base: number, text: string, t: number, scene: Scene, kind: "pill" | "card" | "arrow") {
  const size = base * 0.05;
  const p = easeBack(t / 0.45);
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

export async function ensureFonts(fonts: Record<CaptionFont, string>, styleId: string) {
  const style = styleById(styleId);
  try {
    await Promise.all([
      document.fonts.load(`${style.weight} 48px ${fonts[style.font]}`),
      document.fonts.load(`800 48px ${fonts.bricolage}`),
    ]);
  } catch {}
}

export function resolveFonts(el: Element): Record<CaptionFont, string> {
  const cs = getComputedStyle(el);
  const get = (v: string) => cs.getPropertyValue(v).trim() || "sans-serif";
  return {
    anton: get("--cap-anton"),
    montserrat: get("--cap-montserrat"),
    archivo: get("--cap-archivo"),
    luckiest: get("--cap-luckiest"),
    bebas: get("--cap-bebas"),
    poppins: get("--cap-poppins"),
    bricolage: get("--cap-bricolage"),
  };
}
