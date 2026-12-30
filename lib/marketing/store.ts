// Where a day's posts and the engine's memory are kept: the snapshot store (memory,
// then Redis, then this machine's disk) and, for scripts, a folder that a GitHub
// Actions cache carries from one run to the next. Either alone is enough, so the
// engine keeps working while Redis is down.
import fs from "node:fs/promises";
import path from "node:path";
import { loadSnapshot, saveSnapshot } from "@/lib/snapshot-store";
import type { Sent } from "./results";
import type { MemoryForStories } from "./stories";
import { BUNDLE_VERSION, CHANNELS, type Bundle } from "./types";

const BUNDLE_TTL_SEC = 10 * 86_400;
const MEMORY_TTL_SEC = 400 * 86_400;
const MEMORY_KEY = "marketing:memory:v1";
const POSTED_KEEP_MS = 30 * 86_400_000;

export const bundleKey = (task: string, date: string) => `marketing:${task}:${date}`;

export type Memory = MemoryForStories & {
  /** "date:post:channel" to when it went out, so a run that is repeated does not post twice. */
  posted: Record<string, string>;
  /** Companies the daily video was about, so it does not return to one within a week. */
  shorts: { date: string; symbol: string }[];
  /** Every post that went out, with its results once they are read. */
  sent: Sent[];
  /** Outreach rows are tracked in their own file; this is only the posting memory. */
  updatedAt: number;
};

export const emptyMemory = (): Memory => ({ featuredStocks: [], featuredCalls: {}, posted: {}, shorts: [], sent: [], updatedAt: 0 });

async function readJson<T>(file: string): Promise<T | null> {
  try {
    return JSON.parse(await fs.readFile(file, "utf8")) as T;
  } catch {
    return null;
  }
}

async function writeJson(file: string, value: unknown): Promise<void> {
  await fs.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(value, null, 2));
  await fs.rename(tmp, file);
}

const bundleFile = (dir: string, task: string, date: string) => path.join(dir, date, `${task}.json`);

export async function loadBundle(task: string, date: string, dir?: string): Promise<Bundle | null> {
  const stored = await loadSnapshot<Bundle>(bundleKey(task, date), 600).catch(() => null);
  if (isCurrent(stored)) return stored;
  const local = dir ? await readJson<Bundle>(bundleFile(dir, task, date)) : null;
  return isCurrent(local) ? local : null;
}

/** False for posts saved by an older version of the engine, whose wording or channels have changed since. */
export function isCurrent(b: Bundle | null | undefined): b is Bundle {
  return b?.version === BUNDLE_VERSION && b.posts.every((p) => CHANNELS.every((c) => typeof p.channels?.[c]?.text === "string"));
}

/** `shared`: false for posts on a topic somebody asked for, so that a draft never goes out as the day's real post. */
export async function saveBundle(b: Bundle, dir?: string, shared = true): Promise<void> {
  if (shared) await saveSnapshot(bundleKey(b.task, b.date), b, BUNDLE_TTL_SEC, 600).catch(() => {});
  if (dir) await writeJson(bundleFile(dir, b.task, b.date), b);
}

export async function loadMemory(dir?: string): Promise<Memory> {
  const [shared, local] = await Promise.all([
    loadSnapshot<Memory>(MEMORY_KEY, 60).catch(() => null),
    dir ? readJson<Memory>(path.join(dir, "memory.json")) : Promise.resolve(null),
  ]);
  const newest = [shared, local].filter((m): m is Memory => !!m?.posted).sort((a, b) => b.updatedAt - a.updatedAt)[0];
  return newest ? { ...emptyMemory(), ...newest } : emptyMemory();
}

export async function saveMemory(m: Memory, dir?: string): Promise<void> {
  const cutoff = Date.now() - POSTED_KEEP_MS;
  const posted = Object.fromEntries(Object.entries(m.posted).filter(([, at]) => Date.parse(at) > cutoff));
  const next: Memory = { ...m, posted, featuredStocks: m.featuredStocks.slice(-60), shorts: m.shorts.slice(-60), sent: m.sent.slice(-600), updatedAt: Date.now() };
  await saveSnapshot(MEMORY_KEY, next, MEMORY_TTL_SEC, 60).catch(() => {});
  if (dir) await writeJson(path.join(dir, "memory.json"), next);
}

export const postedKey = (date: string, post: string, channel: string) => `${date}:${post}:${channel}`;
