import { cn } from "@/lib/utils";

// Pure-CSS wall of vertical clips: no JS, no images, cheap to paint.

type Clip = {
  hue: [string, string, string];
  words: string[];
  hl: number;
  platform: "TikTok" | "Reels" | "Shorts";
  views: string;
  score: number;
  dur: string;
  skin: string;
};

const CLIPS: Clip[] = [
  { hue: ["#5b2a1c", "#c2532f", "#f2a65a"], words: ["O", "ERRO", "QUE", "TE", "TRAVA"], hl: 1, platform: "TikTok", views: "1,2 mi", score: 96, dur: "0:38", skin: "#e2a47e" },
  { hue: ["#1f2a24", "#3f6b52", "#c9d98f"], words: ["NINGUÉM", "TE", "CONTA", "ISSO"], hl: 0, platform: "Reels", views: "482 mil", score: 91, dur: "0:52", skin: "#c98d6a" },
  { hue: ["#2b1d33", "#7b4a8f", "#f0b3c8"], words: ["3", "HÁBITOS", "QUE", "MUDARAM", "TUDO"], hl: 1, platform: "Shorts", views: "910 mil", score: 94, dur: "0:44", skin: "#f1c3a0" },
  { hue: ["#3a2a12", "#a8741f", "#ffe08a"], words: ["PARE", "DE", "FAZER", "ISSO"], hl: 0, platform: "TikTok", views: "2,4 mi", score: 98, dur: "0:29", skin: "#b9805c" },
  { hue: ["#13262b", "#2f6f72", "#ffc38a"], words: ["EU", "QUASE", "DESISTI"], hl: 1, platform: "Reels", views: "305 mil", score: 88, dur: "1:04", skin: "#d9a07c" },
  { hue: ["#301815", "#93382c", "#ffb199"], words: ["A", "VERDADE", "SOBRE", "DINHEIRO"], hl: 1, platform: "Shorts", views: "1,7 mi", score: 95, dur: "0:47", skin: "#8f5d43" },
  { hue: ["#221f12", "#6c6a2b", "#e7e2a1"], words: ["VOCÊ", "ESTÁ", "FAZENDO", "ERRADO"], hl: 3, platform: "TikTok", views: "640 mil", score: 90, dur: "0:35", skin: "#e8b48f" },
  { hue: ["#2a1620", "#8a3a5c", "#ffc7a8"], words: ["ISSO", "MUDOU", "MEU", "CANAL"], hl: 1, platform: "Reels", views: "1,1 mi", score: 93, dur: "0:41", skin: "#c48765" },
  { hue: ["#14211c", "#2f5d4c", "#b8f0cf"], words: ["O", "SEGREDO", "DOS", "VIRAIS"], hl: 1, platform: "Shorts", views: "777 mil", score: 92, dur: "0:58", skin: "#a8714f" },
];

function PlatformGlyph({ p }: { p: Clip["platform"] }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-black/45 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-white/90 backdrop-blur-sm">
      <span
        className="size-1.5 rounded-full"
        style={{ background: p === "TikTok" ? "#5ee6d0" : p === "Reels" ? "#c59bff" : "#ff6a45" }}
      />
      {p}
    </span>
  );
}

export function ClipCard({ clip, delay = 0, className }: { clip: Clip; delay?: number; className?: string }) {
  const [c1, c2, c3] = clip.hue;
  return (
    <figure
      className={cn(
        "relative aspect-[9/16] w-full overflow-hidden rounded-[20px] shadow-[0_30px_60px_-30px_rgba(0,0,0,0.8)] ring-1 ring-white/10",
        className,
      )}
      style={{
        background: `radial-gradient(120% 70% at 70% 0%, ${c3}55 0%, transparent 55%), radial-gradient(90% 60% at 10% 100%, ${c2} 0%, transparent 70%), linear-gradient(160deg, ${c2} 0%, ${c1} 75%)`,
      }}
    >
      {/* subject silhouette */}
      <svg viewBox="0 0 90 160" className="absolute inset-x-0 bottom-0 h-[78%] w-full" aria-hidden="true">
        <defs>
          <radialGradient id={`face-${clip.words[0]}-${clip.score}`} cx="45%" cy="35%" r="65%">
            <stop offset="0%" stopColor={clip.skin} />
            <stop offset="100%" stopColor={c1} />
          </radialGradient>
        </defs>
        <path d="M8 160c2-30 16-46 37-46s35 16 37 46z" fill={c1} opacity="0.92" />
        <ellipse cx="45" cy="78" rx="19" ry="23" fill={`url(#face-${clip.words[0]}-${clip.score})`} />
        <path d="M24 74c0-18 9-29 22-29 14 0 22 11 21 27-6-8-14-12-22-12-8 0-15 5-21 14z" fill={c1} opacity="0.85" />
      </svg>
      <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-black/55" />

      <div className="absolute left-2.5 right-2.5 top-2.5 flex items-center justify-between">
        <PlatformGlyph p={clip.platform} />
        <span className="rounded-full bg-black/45 px-2 py-0.5 font-mono text-[10px] text-white/85 backdrop-blur-sm">{clip.dur}</span>
      </div>

      {/* karaoke caption */}
      <figcaption className="absolute inset-x-3 top-[52%] flex flex-wrap justify-center gap-x-1 gap-y-0.5 text-center font-display text-[clamp(11px,1.15vw,17px)] font-extrabold uppercase leading-[1.05] tracking-[-0.02em] text-white [text-shadow:0_2px_0_rgba(0,0,0,.55),0_0_12px_rgba(0,0,0,.4)]">
        {clip.words.map((w, i) => (
          <span
            key={i}
            className="rounded-[4px] px-[3px]"
            style={{
              animation: `karaoke ${clip.words.length * 0.55}s steps(1) infinite`,
              animationDelay: `${delay + i * 0.55 - clip.words.length * 0.55 * 0.22}s`,
            }}
          >
            {w}
          </span>
        ))}
      </figcaption>

      <div className="absolute inset-x-2.5 bottom-2.5 flex items-center justify-between">
        <span className="inline-flex items-center gap-1 rounded-full bg-black/50 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-sm">
          <svg viewBox="0 0 16 16" className="size-2.5" aria-hidden="true"><path d="M8 2l5 8H3z" fill="#5fe0a8" /></svg>
          {clip.views}
        </span>
        <span className="rounded-full bg-[var(--butter)] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#120d07]">
          {clip.score}
        </span>
      </div>
    </figure>
  );
}

function Column({ clips, dir, duration, offset }: { clips: Clip[]; dir: "up" | "down"; duration: number; offset: number }) {
  const list = [...clips, ...clips];
  return (
    <div className="relative h-full overflow-hidden" style={{ marginTop: offset }}>
      <div
        className={cn("flex flex-col gap-4", dir === "up" ? "animate-marquee-up" : "animate-marquee-down")}
        style={{ ["--marquee-duration" as string]: `${duration}s` }}
      >
        {list.map((c, i) => (
          <ClipCard key={i} clip={c} delay={i * 0.37} />
        ))}
      </div>
    </div>
  );
}

export function ClipWall() {
  return (
    <div className="absolute inset-0 grid grid-cols-3 gap-4 px-6" aria-hidden="true">
      <Column clips={[CLIPS[0], CLIPS[1], CLIPS[2]]} dir="up" duration={46} offset={-120} />
      <Column clips={[CLIPS[3], CLIPS[4], CLIPS[5]]} dir="down" duration={54} offset={0} />
      <Column clips={[CLIPS[6], CLIPS[7], CLIPS[8]]} dir="up" duration={50} offset={-260} />
    </div>
  );
}

export function ClipFan() {
  return (
    <div className="relative mx-auto flex h-[220px] w-full max-w-[320px] items-end justify-center" aria-hidden="true">
      <div className="absolute bottom-0 left-[6%] w-[30%] -rotate-[9deg]">
        <ClipCard clip={CLIPS[1]} delay={0.4} />
      </div>
      <div className="absolute bottom-0 right-[6%] w-[30%] rotate-[9deg]">
        <ClipCard clip={CLIPS[5]} delay={0.9} />
      </div>
      <div className="relative z-10 w-[36%] -translate-y-2">
        <ClipCard clip={CLIPS[3]} />
      </div>
    </div>
  );
}
