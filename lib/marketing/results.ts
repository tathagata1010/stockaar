// How posts did, and what that says about the next one. Counts are read from each network
// that lets us (never written), a post's score is compared with that network's usual one,
// and choices that did better are made more often. Little data moves the choice little:
// with a new account the first weeks are mostly trying things out.
import { bufferCounts, usesBuffer } from "./buffer";
import { VOICES } from "./voice";
import { HOOKS } from "./short";
import type { AutoChannel } from "./types";

export type Counts = { views?: number; likes?: number; comments?: number; shares?: number; saves?: number };
/** One post on one network, kept in the engine's memory. */
export type Sent = { date: string; post: string; channel: AutoChannel; ref: string; url?: string; at: string; traits: Record<string, string>; counts?: Counts; readAt?: string };

const env = (k: string) => (process.env[k] ?? "").trim();
const DAY = 86_400_000;
const num = (x: unknown) => (typeof x === "number" ? x : typeof x === "string" && x !== "" && Number.isFinite(Number(x)) ? Number(x) : undefined);

async function json<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(20_000) });
  const body = (await res.json().catch(() => null)) as (T & { error?: { message?: string } | string }) | null;
  if (!res.ok || !body) throw new Error(`${res.status} ${(typeof body?.error === "object" ? body.error.message : body?.error) ?? ""}`.trim().slice(0, 160));
  return body;
}

type Reader = (refs: string[]) => Promise<Map<string, Counts>>;

const readBluesky: Reader = async (refs) => {
  const q = refs.slice(0, 25).map((r) => `uris=${encodeURIComponent(r)}`).join("&");
  const { posts } = await json<{ posts: { uri: string; likeCount?: number; replyCount?: number; repostCount?: number; quoteCount?: number }[] }>(`https://public.api.bsky.app/xrpc/app.bsky.feed.getPosts?${q}`);
  // The replies counted include our own thread, which is on every post alike.
  return new Map(posts.map((p) => [p.uri, { likes: p.likeCount, comments: p.replyCount, shares: (p.repostCount ?? 0) + (p.quoteCount ?? 0) }]));
};

const readMastodon: Reader = async (refs) => {
  const base = env("MASTODON_INSTANCE").replace(/\/+$/, "");
  const out = new Map<string, Counts>();
  for (const r of refs) {
    const s = await json<{ favourites_count?: number; replies_count?: number; reblogs_count?: number }>(`${base}/api/v1/statuses/${r}`);
    out.set(r, { likes: s.favourites_count, comments: s.replies_count, shares: s.reblogs_count });
  }
  return out;
};

/** Needs the "view your YouTube account" permission as well as the upload one (scripts/marketing/youtube-auth.mts asks for both). */
const readYouTube: Reader = async (refs) => {
  const { access_token } = await json<{ access_token: string }>("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({ client_id: env("YOUTUBE_CLIENT_ID"), client_secret: env("YOUTUBE_CLIENT_SECRET"), refresh_token: env("YOUTUBE_REFRESH_TOKEN"), grant_type: "refresh_token" }),
  });
  const { items } = await json<{ items: { id: string; statistics?: Record<string, string> }[] }>(`https://www.googleapis.com/youtube/v3/videos?part=statistics&id=${refs.slice(0, 50).join(",")}`, { headers: { Authorization: `Bearer ${access_token}` } });
  return new Map(items.map((v) => [v.id, { views: num(v.statistics?.viewCount), likes: num(v.statistics?.likeCount), comments: num(v.statistics?.commentCount) }]));
};

/** Likes and comments come with the posting permission; views, shares and saves need instagram_manage_insights too. */
const readInstagram: Reader = async (refs) => {
  const base = `https://${env("INSTAGRAM_GRAPH_HOST") || "graph.instagram.com"}/${env("INSTAGRAM_GRAPH_VERSION") || "v23.0"}`;
  const auth = { headers: { Authorization: `Bearer ${env("INSTAGRAM_ACCESS_TOKEN")}` } };
  const out = new Map<string, Counts>();
  for (const r of refs) {
    const m = await json<{ like_count?: number; comments_count?: number }>(`${base}/${r}?fields=like_count,comments_count`, auth);
    const more = await json<{ data: { name: string; values?: { value: number }[]; total_value?: { value: number } }[] }>(`${base}/${r}/insights?metric=views,shares,saved`, auth).catch(() => null);
    const of = (n: string) => { const x = more?.data.find((d) => d.name === n); return num(x?.total_value?.value ?? x?.values?.[0]?.value); };
    out.set(r, { likes: m.like_count, comments: m.comments_count, views: of("views"), shares: of("shares"), saves: of("saved") });
  }
  return out;
};

const READERS: Partial<Record<AutoChannel, () => Reader | null>> = {
  bluesky: () => readBluesky,
  mastodon: () => (env("MASTODON_INSTANCE") ? readMastodon : null),
  youtube: () => (env("YOUTUBE_REFRESH_TOKEN") ? readYouTube : null),
  instagram: () => (env("INSTAGRAM_ACCESS_TOKEN") ? readInstagram : null),
  x: () => (usesBuffer() ? bufferCounts : null),
  linkedin: () => (usesBuffer() ? bufferCounts : null),
};

/** Fresh counts for posts between one day and two weeks old, at most once a day each. */
export async function readResults(sent: Sent[], now = Date.now(), readers = READERS): Promise<{ sent: Sent[]; notes: string[] }> {
  const notes: string[] = [];
  const due = sent.filter((s) => s.ref && now - Date.parse(s.at) > 0.8 * DAY && now - Date.parse(s.at) < 14 * DAY && (!s.readAt || now - Date.parse(s.readAt) > 0.8 * DAY));
  const found = new Map<string, Counts>();
  for (const channel of new Set(due.map((s) => s.channel))) {
    const read = readers[channel]?.();
    if (!read) continue;
    const refs = due.filter((s) => s.channel === channel).map((s) => s.ref);
    try {
      for (const [ref, c] of await read(refs)) found.set(`${channel}:${ref}`, c);
    } catch (e) {
      notes.push(`${channel}: results not read (${(e as Error).message})`);
    }
  }
  return { notes, sent: sent.map((s) => (found.has(`${s.channel}:${s.ref}`) ? { ...s, counts: found.get(`${s.channel}:${s.ref}`), readAt: new Date(now).toISOString() } : s)) };
}

/** Passing something on is worth more than a like; a view alone is worth little. */
export const points = (c: Counts) => (c.likes ?? 0) + 2 * (c.comments ?? 0) + 3 * (c.shares ?? 0) + 3 * (c.saves ?? 0) + (c.views ?? 0) / 50;

const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };

/** Each post against its own network's usual: 0 is usual, 1 twice as good, −1 half. Averaged over the networks it went to. */
export function postScores(sent: Sent[]): { traits: Record<string, string>; score: number }[] {
  const read = sent.filter((s) => s.counts);
  const usual = new Map<string, number>();
  for (const c of new Set(read.map((s) => s.channel))) usual.set(c, median(read.filter((s) => s.channel === c).map((s) => points(s.counts!))));
  const by = new Map<string, { traits: Record<string, string>; scores: number[] }>();
  for (const s of read) {
    const k = `${s.date}:${s.post}`;
    const at = by.get(k) ?? by.set(k, { traits: s.traits, scores: [] }).get(k)!;
    at.scores.push(Math.max(-2, Math.min(2, Math.log2((points(s.counts!) + 1) / (usual.get(s.channel)! + 1)))));
  }
  return [...by.values()].map((x) => ({ traits: x.traits, score: x.scores.reduce((a, b) => a + b, 0) / x.scores.length }));
}

export type Learned = Record<string, Record<string, { n: number; mean: number }>>;

/** What each choice (opening, topic, voice) has earned. Four imaginary usual posts keep one lucky video from deciding. */
export function learn(sent: Sent[]): Learned {
  const out: Learned = {};
  for (const p of postScores(sent)) for (const [trait, value] of Object.entries(p.traits)) {
    const t = ((out[trait] ??= {})[value] ??= { n: 0, mean: 0 });
    t.mean += p.score;
    t.n++;
  }
  for (const t of Object.values(out)) for (const v of Object.values(t)) v.mean /= v.n + 4;
  return out;
}

/**
 * The choice to make now: what did best, with a bonus for what was tried least, so nothing is
 * written off early. Before there are any results the choices simply take turns by date.
 */
export function choose<T extends string>(trait: string, options: readonly T[], learned: Learned, date: string): T {
  const known = learned[trait] ?? {};
  const total = options.reduce((n, o) => n + (known[o]?.n ?? 0), 0);
  const turn = Math.floor(Date.parse(date) / DAY);
  const value = (o: T) => (known[o]?.mean ?? 0) + 0.6 * Math.sqrt(Math.log(total + 1) / ((known[o]?.n ?? 0) + 1));
  return options.map((o, i) => ({ o, v: value(o), t: (((i - turn) % options.length) + options.length) % options.length })).sort((a, b) => b.v - a.v || a.t - b.t)[0].o;
}

/** How strongly to favour a kind of topic: between 0.7 and 1.4, and 1 without results. */
export const leanOf = (trait: string, value: string, learned: Learned) => Math.max(0.7, Math.min(1.4, 2 ** ((learned[trait]?.[value]?.mean ?? 0) / 2)));

/** A short table for the run's summary. */
export function resultsTable(learned: Learned): string[] {
  const rows = Object.entries(learned).filter(([t]) => t !== "kind" || Object.keys(learned.kind).length > 1).flatMap(([t, vs]) => Object.entries(vs).sort((a, b) => b[1].mean - a[1].mean).map(([v, s]) => `| ${t} | ${v} | ${s.n} | ${s.mean >= 0 ? "+" : "−"}${Math.abs(s.mean).toFixed(2)} |`));
  return rows.length ? ["", "### What is working", "", "0 is a usual post on that network; +1 would be twice as good.", "", "| Choice | Option | Posts | Score |", "| --- | --- | --- | --- |", ...rows] : [];
}

export const OPTIONS = { hook: HOOKS, voice: VOICES };
