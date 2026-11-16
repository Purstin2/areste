// Shared vocabulary for platforms, hooks and the demo dataset.
import { mulberry32 } from "./utils";

export type Platform = "youtube" | "tiktok" | "instagram" | "facebook";

export const PLATFORMS: Record<Platform, { label: string; format: string; color: string; order: number }> = {
  youtube: { label: "YouTube", format: "Shorts", color: "var(--series-1)", order: 0 },
  tiktok: { label: "TikTok", format: "Vídeo", color: "var(--series-2)", order: 1 },
  instagram: { label: "Instagram", format: "Reels", color: "var(--series-3)", order: 2 },
  facebook: { label: "Facebook", format: "Reels", color: "var(--series-4)", order: 3 },
};

export const PLATFORM_LIST = (Object.keys(PLATFORMS) as Platform[]).sort((a, b) => PLATFORMS[a].order - PLATFORMS[b].order);

export type HookType = "pergunta" | "erro" | "lista" | "segredo" | "historia" | "polemica";

export const HOOKS: Record<HookType, { label: string; example: string }> = {
  pergunta: { label: "Pergunta", example: "Você sabia que…?" },
  erro: { label: "Erro comum", example: "O erro que te deixa…" },
  lista: { label: "Número / lista", example: "3 hábitos que…" },
  segredo: { label: "Segredo / curiosidade", example: "Ninguém te conta isso…" },
  historia: { label: "História pessoal", example: "Quando eu quase desisti…" },
  polemica: { label: "Polêmica", example: "Pare de fazer isso…" },
};

export const HOOK_LIST = Object.keys(HOOKS) as HookType[];

export type Post = {
  id: string;
  title: string;
  platform: Platform;
  hook: HookType;
  durationSec: number;
  postedAt: string;
  weekday: number; // 0 = domingo
  hour: number;
  views24h: number;
  views7d: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
  avgWatchPct: number;
  followsGained: number;
  captionStyle: string;
  hue: number;
};

export type DayPoint = {
  date: string;
  followers: Record<Platform, number>;
  views: Record<Platform, number>;
};

export type Account = {
  platform: Platform;
  handle: string;
  followers: number;
  status: "connected" | "demo" | "pending" | "disconnected";
  mode: "oauth" | "public" | "demo";
};

export type Dataset = { daily: DayPoint[]; posts: Post[]; accounts: Account[]; source: "demo" | "live" };

const TITLES: Record<HookType, string[]> = {
  pergunta: [
    "Você sabe quanto custa seu café por ano?",
    "Por que ninguém fica rico com salário?",
    "Você também trava antes de gravar?",
    "Quanto você precisa para viver de renda?",
    "Sabia que dá para negociar o aluguel?",
  ],
  erro: [
    "O erro que te deixa sempre sem dinheiro",
    "O maior erro de quem começa a investir",
    "Pare de cometer esse erro no currículo",
    "O erro que derruba seu alcance",
  ],
  lista: [
    "3 apps que mudaram minha rotina",
    "5 hábitos de quem economiza sem sofrer",
    "3 perguntas para fazer na entrevista",
    "4 sinais de que você precisa de reserva",
  ],
  segredo: [
    "Ninguém te conta isso sobre o 13º",
    "O segredo dos bancos que você não sabe",
    "O truque do cartão que ninguém usa",
    "O que os gerentes não te falam",
  ],
  historia: [
    "Quando eu quase desisti de tudo",
    "Como paguei 40 mil de dívida",
    "Meu primeiro salário e o que eu fiz",
    "O dia que eu pedi demissão",
  ],
  polemica: [
    "Pare de guardar dinheiro na poupança",
    "Faculdade não é investimento (para todo mundo)",
    "CLT ou PJ? A resposta vai te irritar",
    "Viajar endividado não é viver",
  ],
};

// How each hook tends to perform relative to the median, per platform (the "truth" the lab should surface).
const HOOK_LIFT: Record<HookType, number> = {
  pergunta: 1.9,
  erro: 1.6,
  lista: 1.25,
  segredo: 1.35,
  historia: 0.85,
  polemica: 1.15,
};
const PLATFORM_BASE: Record<Platform, number> = { tiktok: 42000, instagram: 18000, youtube: 26000, facebook: 6000 };
const STYLES = ["Marca-texto", "Impacto", "Neon", "Clássico", "Pop"];

export function demoDataset(days = 90, seed = 7): Dataset {
  const rnd = mulberry32(seed);
  const today = new Date();
  today.setHours(12, 0, 0, 0);

  const start: Record<Platform, number> = { tiktok: 131000, instagram: 81000, youtube: 33500, facebook: 11200 };
  const drift: Record<Platform, number> = { tiktok: 520, instagram: 160, youtube: 85, facebook: 9 };

  // posts first, so that viral posts create follower spikes
  const posts: Post[] = [];
  let pid = 0;
  for (let d = days - 1; d >= 0; d--) {
    const date = new Date(today.getTime() - d * 86_400_000);
    const perDay = rnd() < 0.72 ? 1 : rnd() < 0.5 ? 2 : 0;
    for (let k = 0; k < perDay; k++) {
      const platform: Platform = rnd() < 0.36 ? "tiktok" : rnd() < 0.55 ? "instagram" : rnd() < 0.82 ? "youtube" : "facebook";
      const hook = (Object.keys(HOOK_LIFT) as HookType[])[Math.floor(rnd() * 6)];
      const titles = TITLES[hook];
      const hour = [7, 9, 12, 12, 18, 19, 20, 21, 22][Math.floor(rnd() * 9)];
      const eveningLift = hour >= 18 && hour <= 21 ? 1.3 : hour === 12 ? 1.1 : 0.8;
      const weekday = date.getDay();
      const weekendLift = weekday === 0 || weekday === 6 ? 1.12 : 1;
      const dur = Math.round(18 + rnd() * 70);
      const durLift = dur < 35 ? 1.15 : dur < 60 ? 1.05 : 0.88;
      const noise = Math.exp((rnd() - 0.5) * 1.3);
      const viral = rnd() < 0.05 ? 3 + rnd() * 4 : 1;
      const views7d = Math.round(PLATFORM_BASE[platform] * HOOK_LIFT[hook] * eveningLift * weekendLift * durLift * noise * viral);
      const ageDays = d;
      const views = ageDays === 0 ? Math.round(views7d * 0.35) : views7d;
      const eng = 0.04 + rnd() * 0.05;
      posts.push({
        id: `p${++pid}`,
        title: titles[Math.floor(rnd() * titles.length)],
        platform,
        hook,
        durationSec: dur,
        postedAt: new Date(date.getTime() + (hour - 12) * 3_600_000).toISOString(),
        weekday,
        hour,
        views24h: Math.round(views * (0.42 + rnd() * 0.2)),
        views7d: views,
        likes: Math.round(views * eng),
        comments: Math.round(views * eng * 0.06),
        shares: Math.round(views * eng * (hook === "polemica" ? 0.4 : 0.18)),
        saves: Math.round(views * eng * (hook === "lista" ? 0.5 : 0.2)),
        avgWatchPct: Math.min(0.92, 0.32 + rnd() * 0.3 + (dur < 35 ? 0.12 : 0)),
        followsGained: Math.round(views * (0.002 + rnd() * 0.004)),
        captionStyle: STYLES[Math.floor(rnd() * STYLES.length)],
        hue: Math.floor(rnd() * 360),
      });
    }
  }

  const daily: DayPoint[] = [];
  const f = { ...start };
  for (let d = days - 1; d >= 0; d--) {
    const date = new Date(today.getTime() - d * 86_400_000);
    const key = date.toISOString().slice(0, 10);
    const dayPosts = posts.filter((p) => p.postedAt.slice(0, 10) === key);
    const views = { tiktok: 0, instagram: 0, youtube: 0, facebook: 0 } as Record<Platform, number>;
    for (const p of PLATFORM_LIST) {
      const gained = dayPosts.filter((x) => x.platform === p).reduce((s, x) => s + x.followsGained, 0);
      f[p] = Math.round(f[p] + drift[p] * (0.6 + rnd() * 0.8) + gained);
      views[p] = Math.round(PLATFORM_BASE[p] * (0.5 + rnd() * 0.6) + dayPosts.filter((x) => x.platform === p).reduce((s, x) => s + x.views24h, 0));
    }
    daily.push({ date: key, followers: { ...f }, views });
  }

  const last = daily[daily.length - 1].followers;
  const accounts: Account[] = [
    { platform: "tiktok", handle: "@biarocha", followers: last.tiktok, status: "demo", mode: "demo" },
    { platform: "instagram", handle: "@bia.rocha", followers: last.instagram, status: "demo", mode: "demo" },
    { platform: "youtube", handle: "@BiaRochaFinancas", followers: last.youtube, status: "demo", mode: "demo" },
    { platform: "facebook", handle: "Bia Rocha", followers: last.facebook, status: "demo", mode: "demo" },
  ];

  return { daily, posts: posts.reverse(), accounts, source: "demo" };
}
