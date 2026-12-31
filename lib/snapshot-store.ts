// Market-wide snapshots are expensive to build and cheap to keep, so they get one
// more layer than ordinary cache entries: memory, then Redis, then local disk.
// Disk is what lets a restarted server answer at once when Redis is missing.
// The Redis copy is compressed and memory is checked first, because re-reading
// megabytes every few minutes would use up a free plan's monthly bandwidth.
//
// The snapshots every page needs have two more places to come from, so that a full or
// broken Redis never leaves visitors waiting (it did in December 2026):
//   - a copy GitHub builds several times a day and puts on this repository's "data"
//     branch (.github/workflows/snapshots.yml), read over GitHub's CDN at no cost;
//   - a copy that ships with the app, some days old but complete.
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";
import { redis } from "./redis";

const DIR = path.join(os.tmpdir(), "stockaar-snapshots");
const fileFor = (key: string) => path.join(DIR, `${key.replace(/[^a-z0-9.-]/gi, "_")}.json`);
const redisKey = (key: string) => `${key}:gz`;

type Stored<T> = { expiresAt: number; value: T };
// On globalThis because Next can load this module once per route bundle.
const shared = globalThis as typeof globalThis & { __stockaarSnapshots?: Map<string, { until: number; value: unknown }> };
const memory = (shared.__stockaarSnapshots ??= new Map());

export const pack = (value: unknown) => gzipSync(JSON.stringify(value)).toString("base64");
export const unpack = <T>(packed: string) => JSON.parse(gunzipSync(Buffer.from(packed, "base64")).toString("utf8")) as T;

function remember<T>(key: string, value: T, memorySec: number): T {
  memory.set(key, { until: Date.now() + memorySec * 1000, value });
  return value;
}

/** Snapshots that are published and shipped. The name of each file is its key with ":" as "-". */
export const PUBLISHED = ["technicals:v4", "universe:v6", "statements:v1", "index-days:v1", "stock-days:v1", "etf-days:v1", "futures-days:v1", "exchange-watch-days:v1", "payouts:v1", "funds:v1", "fund-prices:v1", "ipos:v1"] as const;
export const publishedName = (key: string) => `${key.replace(/:/g, "-")}.json.gz`;
/** Older than this, a published copy may mean the job has stopped, so Redis is asked as well. */
const RECENT_MS = 4 * 3_600_000;
type Copy<T> = { at: number; value: T };
/** Kept up by both the site and GitHub, several times a day: the copy built last is the right one, wherever it is. */
const NEWEST: ReadonlySet<string> = new Set(["ipos:v1"]);
const builtAt = (value: unknown) => (value as { builtAt?: number }).builtAt ?? 0;

/** Vercel names the repository it deployed from, so forks and local runs read nothing here. */
function publishedUrl(key: string): string | null {
  const { VERCEL_GIT_REPO_OWNER: owner, VERCEL_GIT_REPO_SLUG: repo, SNAPSHOT_URL: custom } = process.env;
  const base = custom ?? (owner && repo ? `https://raw.githubusercontent.com/${owner}/${repo}/data` : null);
  return base && (PUBLISHED as readonly string[]).includes(key) ? `${base}/${publishedName(key)}` : null;
}
async function published<T>(key: string): Promise<Copy<T> | null> {
  const url = publishedUrl(key);
  if (!url) return null;
  try {
    const r = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(6_000) });
    if (!r.ok) return null;
    const copy = JSON.parse(gunzipSync(Buffer.from(await r.arrayBuffer())).toString("utf8")) as Copy<T>;
    return typeof copy?.at === "number" && copy.value ? copy : null;
  } catch {
    return null;
  }
}
const SHIPPED: Record<string, () => Promise<{ default: { at: number; gz: string } }>> = {
  "technicals:v4": () => import("./snapshots/technicals.json"),
  "universe:v6": () => import("./snapshots/universe.json"),
  "statements:v1": () => import("./snapshots/statements.json"),
};
/** What the app was deployed with. Callers see its age and refresh it in the background. */
async function shipped<T>(key: string): Promise<T | null> {
  try {
    const gz = (await SHIPPED[key]?.())?.default.gz;
    return gz ? unpack<T>(gz) : null;
  } catch {
    return null;
  }
}

/** `memorySec` is how long one server may keep answering from memory before looking for a newer copy. */
export async function loadSnapshot<T>(key: string, memorySec = 30 * 60): Promise<T | null> {
  const held = memory.get(key);
  if (held && held.until > Date.now()) return held.value as T;
  // One request at a time per snapshot, however many parts of a page ask for it.
  const running = loading.get(key);
  if (running) return running as Promise<T | null>;
  const made = find<T>(key, memorySec).finally(() => loading.delete(key));
  loading.set(key, made);
  return made;
}
const loading = new Map<string, Promise<unknown>>();

async function find<T>(key: string, memorySec: number): Promise<T | null> {
  const copy = await published<T>(key);
  if (copy && !NEWEST.has(key) && Date.now() - copy.at < RECENT_MS) return remember(key, copy.value, memorySec);
  const packed = await redis.get<string>(redisKey(key)).catch(() => null);
  if (typeof packed === "string") {
    try {
      const own = unpack<T>(packed);
      return remember(key, copy && NEWEST.has(key) && builtAt(copy.value) > builtAt(own) ? copy.value : own, memorySec);
    } catch {
      console.warn(`[snapshot] ${key} in Redis is unreadable, using the disk copy`);
    }
  }
  if (copy && NEWEST.has(key)) return remember(key, copy.value, memorySec);
  try {
    const stored = JSON.parse(await fs.readFile(fileFor(key), "utf8")) as Stored<T>;
    if (stored.expiresAt > Date.now()) return remember(key, stored.value, Math.min(memorySec, (stored.expiresAt - Date.now()) / 1000));
  } catch { /* No copy on this machine. */ }
  if (copy) return remember(key, copy.value, memorySec);
  const old = await shipped<T>(key);
  // Held briefly: a newer copy may be only minutes away.
  return old ? remember(key, old, Math.min(memorySec, 300)) : null;
}

export async function saveSnapshot<T>(key: string, value: T, ttlSec: number, memorySec = 30 * 60): Promise<void> {
  remember(key, value, memorySec);
  await redis.set(redisKey(key), pack(value), { ex: ttlSec }).catch(() => {});
  try {
    await fs.mkdir(DIR, { recursive: true });
    // Write aside and rename, so a reader never sees half a file.
    const tmp = `${fileFor(key)}.${process.pid}.${Date.now()}`;
    await fs.writeFile(tmp, JSON.stringify({ expiresAt: Date.now() + ttlSec * 1000, value } satisfies Stored<T>));
    await fs.rename(tmp, fileFor(key));
  } catch (e) {
    console.warn("[snapshot] disk copy not saved:", (e as Error).message);
  }
}
