import { cn } from "@/lib/utils";

// A wall of vertical clips made from real video takes (free Pexels footage),
// with the karaoke captions the Clipo burns in. Images are tiny WebPs and
// the motion is pure CSS.

type Clip = {
  src: string;
  words: string[];
  hl: number;
  platform: "TikTok" | "Reels" | "Shorts";
  dur: string;
  y?: number; // caption position (% from top)
};

const CLIPS: Clip[] = [
  { src: "/covers/c0.webp", words: ["O", "ERRO", "QUE", "TE", "TRAVA"], hl: 1, platform: "TikTok", dur: "0:38" },
  { src: "/covers/c3.webp", words: ["ELE", "ESPEROU", "O", "DIA", "TODO"], hl: 1, platform: "Reels", dur: "0:21" },
  { src: "/covers/c6.webp", words: ["COMO", "SE", "ERGUE", "UM", "PRÉDIO"], hl: 2, platform: "Shorts", dur: "0:47", y: 62 },
  { src: "/covers/c9.webp", words: ["NINGUÉM", "TE", "CONTA", "ISSO"], hl: 0, platform: "Reels", dur: "0:52" },
  { src: "/covers/c7.webp", words: ["3", "SEGREDOS", "DA", "FRITURA"], hl: 1, platform: "TikTok", dur: "0:33", y: 30 },
  { src: "/covers/c10.webp", words: ["ELA", "NÃO", "LIGA", "PRA", "NADA"], hl: 2, platform: "Shorts", dur: "0:18", y: 30 },
  { src: "/covers/c1.webp", words: ["EU", "QUASE", "DESISTI"], hl: 1, platform: "Reels", dur: "1:04" },
  { src: "/covers/c8.webp", words: ["PARE", "DE", "TREINAR", "ASSIM"], hl: 0, platform: "TikTok", dur: "0:29" },
  { src: "/covers/c4.webp", words: ["ADOTEI", "OS", "CINCO"], hl: 0, platform: "Reels", dur: "0:26" },
  { src: "/covers/c12.webp", words: ["O", "DELINEADO", "EM", "10s"], hl: 1, platform: "TikTok", dur: "0:41", y: 70 },
  { src: "/covers/c5.webp", words: ["DIA", "DE", "OBRA", "PESADA"], hl: 2, platform: "Shorts", dur: "0:55", y: 68 },
  { src: "/covers/c11.webp", words: ["PRIMEIRA", "MANOBRA"], hl: 0, platform: "Reels", dur: "0:24", y: 30 },
  { src: "/covers/c2.webp", words: ["COMO", "EU", "GRAVO", "SOZINHA"], hl: 2, platform: "Shorts", dur: "0:44" },
];

const DOT: Record<Clip["platform"], string> = { TikTok: "#5ee6d0", Reels: "#c59bff", Shorts: "#ff6a45" };

export function ClipCard({ clip, delay = 0, className, eager = false }: { clip: Clip; delay?: number; className?: string; eager?: boolean }) {
  return (
    <figure className={cn("relative aspect-[9/16] w-full overflow-hidden rounded-[20px] bg-[#1a1411] shadow-[0_30px_60px_-30px_rgba(0,0,0,0.8)] ring-1 ring-white/10", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={clip.src}
        alt=""
        width={360}
        height={640}
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        className="absolute inset-0 size-full object-cover [animation:kenburns_14s_ease-in-out_infinite_alternate]"
        style={{ animationDelay: `${-delay * 2}s` }}
      />
      <div className="absolute inset-0 bg-gradient-to-b from-black/35 via-transparent to-black/55" />

      <div className="absolute left-2.5 right-2.5 top-2.5 flex items-center justify-between">
        <span className="inline-flex items-center gap-1 rounded-full bg-black/45 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-white/90 backdrop-blur-sm">
          <span className="size-1.5 rounded-full" style={{ background: DOT[clip.platform] }} />
          {clip.platform}
        </span>
        <span className="rounded-full bg-black/45 px-2 py-0.5 font-mono text-[10px] text-white/85 backdrop-blur-sm">{clip.dur}</span>
      </div>

      {/* karaoke caption, the way Clipo burns it in */}
      <figcaption
        className="absolute inset-x-3 flex -translate-y-1/2 flex-wrap justify-center gap-x-1 gap-y-0.5 text-center font-display text-[clamp(11px,1.15vw,17px)] font-extrabold uppercase leading-[1.05] tracking-[-0.02em] text-white [text-shadow:0_2px_0_rgba(0,0,0,.6),0_0_14px_rgba(0,0,0,.45)]"
        style={{ top: `${clip.y ?? 64}%` }}
      >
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

      <div className="absolute inset-x-2.5 bottom-2.5 h-1 overflow-hidden rounded-full bg-white/20">
        <span className="block h-full w-1/2 rounded-full bg-[var(--accent)] [animation:progress_9s_linear_infinite]" style={{ animationDelay: `${-delay * 3}s` }} />
      </div>
    </figure>
  );
}

function Column({ clips, dir, duration, offset }: { clips: Clip[]; dir: "up" | "down"; duration: number; offset: number }) {
  const list = [...clips, ...clips];
  return (
    <div className="relative h-full overflow-hidden" style={{ marginTop: offset }}>
      <div className={cn("flex flex-col gap-4", dir === "up" ? "animate-marquee-up" : "animate-marquee-down")} style={{ ["--marquee-duration" as string]: `${duration}s` }}>
        {list.map((c, i) => (
          <ClipCard key={i} clip={c} delay={i * 0.37} eager={i < 2} />
        ))}
      </div>
    </div>
  );
}

export function ClipWall() {
  return (
    <div className="absolute inset-0 grid grid-cols-3 gap-4 px-6" aria-hidden="true">
      <Column clips={[CLIPS[0], CLIPS[1], CLIPS[2], CLIPS[3]]} dir="up" duration={52} offset={-120} />
      <Column clips={[CLIPS[4], CLIPS[5], CLIPS[6], CLIPS[7], CLIPS[12]]} dir="down" duration={60} offset={0} />
      <Column clips={[CLIPS[8], CLIPS[9], CLIPS[10], CLIPS[11]]} dir="up" duration={56} offset={-260} />
    </div>
  );
}

export function ClipFan() {
  return (
    <div className="relative mx-auto flex h-[220px] w-full max-w-[320px] items-end justify-center" aria-hidden="true">
      <div className="absolute bottom-0 left-[6%] w-[30%] -rotate-[9deg]">
        <ClipCard clip={CLIPS[1]} delay={0.4} eager />
      </div>
      <div className="absolute bottom-0 right-[6%] w-[30%] rotate-[9deg]">
        <ClipCard clip={CLIPS[6]} delay={0.9} eager />
      </div>
      <div className="relative z-10 w-[36%] -translate-y-2">
        <ClipCard clip={CLIPS[0]} eager />
      </div>
    </div>
  );
}
