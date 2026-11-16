// Procedural "satisfying" backgrounds for the split layout (the dark-channel
// look). Drawn from scratch every frame: no stock footage, no licensing, and
// deterministic in time so preview and export match.

type Ctx2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export const BACKGROUNDS = [
  { id: "blur", name: "Vídeo desfocado" },
  { id: "ondas", name: "Ondas neon" },
  { id: "particulas", name: "Partículas" },
  { id: "tunel", name: "Túnel hipnótico" },
  { id: "aurora", name: "Aurora" },
] as const;

export type BackgroundId = (typeof BACKGROUNDS)[number]["id"];

const PALETTE = ["#FF5B3A", "#FFD447", "#B79DFF", "#5FE0A8"];

function seeded(n: number) {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
}

export function drawBackground(ctx: Ctx2D, id: BackgroundId, x: number, y: number, w: number, h: number, t: number) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = "#0d0a09";
  ctx.fillRect(x, y, w, h);

  if (id === "ondas") {
    for (let k = 0; k < 7; k++) {
      ctx.beginPath();
      const amp = h * (0.06 + k * 0.012);
      const freq = 2.2 + k * 0.35;
      const phase = t * (0.9 + k * 0.17) + k;
      for (let i = 0; i <= 64; i++) {
        const px = x + (i / 64) * w;
        const py = y + h * (0.22 + k * 0.1) + Math.sin((i / 64) * Math.PI * freq + phase) * amp;
        if (i) ctx.lineTo(px, py);
        else ctx.moveTo(px, py);
      }
      ctx.strokeStyle = PALETTE[k % PALETTE.length];
      ctx.globalAlpha = 0.85 - k * 0.08;
      ctx.lineWidth = Math.max(2, w * 0.008);
      ctx.shadowColor = PALETTE[k % PALETTE.length];
      ctx.shadowBlur = w * 0.03;
      ctx.stroke();
    }
  } else if (id === "particulas") {
    const n = 90;
    for (let i = 0; i < n; i++) {
      const sx = seeded(i);
      const speed = 0.04 + seeded(i + 100) * 0.12;
      const py = 1 - ((seeded(i + 200) + t * speed) % 1);
      const r = w * (0.004 + seeded(i + 300) * 0.012);
      const px = x + (sx + Math.sin(t * 0.6 + i) * 0.02) * w;
      ctx.globalAlpha = 0.35 + seeded(i + 400) * 0.65;
      ctx.fillStyle = PALETTE[i % PALETTE.length];
      ctx.shadowColor = ctx.fillStyle;
      ctx.shadowBlur = r * 4;
      ctx.beginPath();
      ctx.arc(px, y + py * h, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (id === "tunel") {
    const cx = x + w / 2;
    const cy = y + h / 2;
    for (let k = 18; k >= 0; k--) {
      const s = ((k + (t * 1.4) % 1) / 18) ** 1.6;
      const size = Math.max(w, h) * 1.3 * s;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t * 0.35 + k * 0.12);
      ctx.strokeStyle = PALETTE[k % PALETTE.length];
      ctx.globalAlpha = Math.min(1, s * 1.6);
      ctx.lineWidth = Math.max(2, w * 0.01 * s + 1);
      ctx.strokeRect(-size / 2, -size / 2, size, size);
      ctx.restore();
    }
  } else if (id === "aurora") {
    for (let k = 0; k < 4; k++) {
      const px = x + w * (0.5 + Math.sin(t * 0.4 + k * 1.7) * 0.38);
      const py = y + h * (0.5 + Math.cos(t * 0.33 + k * 2.1) * 0.32);
      const r = Math.max(w, h) * (0.45 + 0.1 * Math.sin(t + k));
      const g = ctx.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, `${PALETTE[k]}cc`);
      g.addColorStop(1, `${PALETTE[k]}00`);
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = g;
      ctx.fillRect(x, y, w, h);
    }
  }
  ctx.restore();
}
