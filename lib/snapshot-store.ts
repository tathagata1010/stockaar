// Market-wide snapshots are expensive to build and cheap to keep, so they get one
// more layer than ordinary cache entries: memory, then Redis, then local disk.
// Disk is what lets a restarted server answer at once when Redis is missing.
// The Redis copy is compressed and memory is checked first, because re-reading
// megabytes every few minutes would use up a free plan's monthly bandwidth.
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

/** `memorySec` is how long one server may keep answering from memory before looking for a newer copy. */
export async function loadSnapshot<T>(key: string, memorySec = 30 * 60): Promise<T | null> {
  const held = memory.get(key);
  if (held && held.until > Date.now()) return held.value as T;
  const packed = await redis.get<string>(redisKey(key)).catch(() => null);
  if (typeof packed === "string") {
    try {
      return remember(key, unpack<T>(packed), memorySec);
    } catch {
      console.warn(`[snapshot] ${key} in Redis is unreadable, using the disk copy`);
    }
  }
  try {
    const stored = JSON.parse(await fs.readFile(fileFor(key), "utf8")) as Stored<T>;
    if (stored.expiresAt < Date.now()) return null;
    return remember(key, stored.value, Math.min(memorySec, (stored.expiresAt - Date.now()) / 1000));
  } catch {
    return null;
  }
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
