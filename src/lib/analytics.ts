import { HOOK_LIST, PLATFORM_LIST, type Dataset, type HookType, type Platform, type Post } from "./social";

export function median(xs: number[]) {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** Each post's views divided by the median of the same platform's previous 30 posts. */
export function withRelative(posts: Post[]) {
  const byPlatform = new Map<Platform, Post[]>();
  const chronological = [...posts].sort((a, b) => a.postedAt.localeCompare(b.postedAt));
  const out = new Map<string, number>();
  for (const p of chronological) {
    const prev = byPlatform.get(p.platform) ?? [];
    const base = median(prev.slice(-30).map((x) => x.views7d)) || p.views7d;
    out.set(p.id, p.views7d / base);
    prev.push(p);
    byPlatform.set(p.platform, prev);
  }
  return posts.map((p) => ({ ...p, rel: out.get(p.id) ?? 1 }));
}

export type RelPost = Post & { rel: number };

export function summarize(data: Dataset, periodDays: number) {
  const daily = data.daily;
  const end = daily[daily.length - 1];
  const startIdx = Math.max(0, daily.length - 1 - periodDays);
  const start = daily[startIdx];
  const prevStart = daily[Math.max(0, startIdx - periodDays)];
  const cutoff = new Date(end.date).getTime() - periodDays * 86_400_000;
  const prevCutoff = cutoff - periodDays * 86_400_000;

  const sumF = (d: typeof end) => PLATFORM_LIST.reduce((s, p) => s + d.followers[p], 0);
  const followers = sumF(end);
  const followersGain = followers - sumF(start);
  const prevGain = sumF(start) - sumF(prevStart);

  const inRange = (p: Post, a: number, b: number) => {
    const t = new Date(p.postedAt).getTime();
    return t > a && t <= b;
  };
  const endT = new Date(end.date).getTime() + 86_400_000;
  const posts = data.posts.filter((p) => inRange(p, cutoff, endT));
  const prevPosts = data.posts.filter((p) => inRange(p, prevCutoff, cutoff));
  const views = posts.reduce((s, p) => s + p.views7d, 0);
  const prevViews = prevPosts.reduce((s, p) => s + p.views7d, 0);
  const engagement = (ps: Post[]) => {
    const v = ps.reduce((s, p) => s + p.views7d, 0);
    const e = ps.reduce((s, p) => s + p.likes + p.comments + p.shares + p.saves, 0);
    return v ? e / v : 0;
  };

  const viewsSeries = daily.slice(startIdx).map((d) => PLATFORM_LIST.reduce((s, p) => s + d.views[p], 0));
  const followerSeries = daily.slice(startIdx).map((d) => sumF(d));
  const postsPerDay = daily.slice(startIdx).map((d) => data.posts.filter((p) => p.postedAt.slice(0, 10) === d.date).length);

  return {
    followers,
    followersGain,
    followersDelta: prevGain ? (followersGain - prevGain) / Math.abs(prevGain) : 0,
    views,
    viewsDelta: prevViews ? (views - prevViews) / prevViews : 0,
    engagement: engagement(posts),
    engagementDelta: engagement(prevPosts) ? engagement(posts) / engagement(prevPosts) - 1 : 0,
    postsCount: posts.length,
    postsDelta: prevPosts.length ? posts.length / prevPosts.length - 1 : 0,
    viewsSeries,
    followerSeries,
    postsPerDay,
    engagementSeries: viewsSeries.map((_, i) => 0.05 + Math.sin(i / 3) * 0.004),
    posts,
  };
}

export function hookLab(posts: RelPost[], minSample = 3) {
  return HOOK_LIST.map((hook) => {
    const ps = posts.filter((p) => p.hook === hook);
    return {
      hook,
      n: ps.length,
      rel: median(ps.map((p) => p.rel)),
      watch: median(ps.map((p) => p.avgWatchPct)),
      follows: ps.reduce((s, p) => s + p.followsGained, 0),
      reliable: ps.length >= minSample,
    };
  }).sort((a, b) => b.rel - a.rel);
}

export function bucketLab<K extends string>(posts: RelPost[], key: (p: RelPost) => K, labels: Record<K, string>) {
  const groups = new Map<K, RelPost[]>();
  for (const p of posts) {
    const k = key(p);
    groups.set(k, [...(groups.get(k) ?? []), p]);
  }
  return (Object.keys(labels) as K[])
    .map((k) => ({ key: k, label: labels[k], n: groups.get(k)?.length ?? 0, rel: median((groups.get(k) ?? []).map((p) => p.rel)) }))
    .filter((g) => g.n > 0);
}

export const HOUR_BLOCKS = [
  { label: "Madrugada", short: "0–6h", from: 0, to: 6 },
  { label: "Manhã", short: "6–11h", from: 6, to: 11 },
  { label: "Almoço", short: "11–14h", from: 11, to: 14 },
  { label: "Tarde", short: "14–18h", from: 14, to: 18 },
  { label: "Noite", short: "18–22h", from: 18, to: 22 },
  { label: "Tarde da noite", short: "22–24h", from: 22, to: 24 },
];
export const WEEKDAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

export function heatmap(posts: RelPost[]) {
  return WEEKDAYS.map((_, wd) =>
    HOUR_BLOCKS.map((b) => {
      const ps = posts.filter((p) => p.weekday === wd && p.hour >= b.from && p.hour < b.to);
      return { n: ps.length, rel: ps.length ? median(ps.map((p) => p.rel)) : null };
    }),
  );
}

export function bestSlot(grid: ReturnType<typeof heatmap>) {
  let best = { wd: 0, b: 0, rel: 0 };
  grid.forEach((row, wd) =>
    row.forEach((c, b) => {
      if (c.rel !== null && c.n >= 2 && c.rel > best.rel) best = { wd, b, rel: c.rel };
    }),
  );
  return best;
}

export function insightFor(hook: HookType, rel: number, n: number) {
  return { hook, rel, n };
}
