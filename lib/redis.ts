import { Redis } from "@upstash/redis";

const url = process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.UPSTASH_REDIS_REST_TOKEN;

// IMPORTANT: force every underlying fetch() the Upstash client makes to bypass
// Next.js's fetch Data Cache. Without this, whichever cache option the SDK's
// bundled build happens to pass (it only self-defaults to "no-store" in its
// ESM build) is at the mercy of which module format Next's per-route bundler
// picks — leaving room for a route's very first redis.get() to get cached by
// Next indefinitely (regardless of Redis actually changing afterward, and
// invisible to browser-side cache-busting since it's a server-side cache).
// Being explicit here removes that ambiguity for every command this client issues.

// -----------------------------------------------------------------------------
// In-process LRU tier
// -----------------------------------------------------------------------------
// Upstash counts every command against the monthly quota. In a hot path like the
// market ticker (polls every 30–60s → mget indices + mget top-stocks + a
// write-through pipeline for each fresh Yahoo pull), a handful of open browser
// tabs can burn hundreds of commands per minute. An in-process LRU in front of
// Upstash:
//   • collapses repeated reads of the same key within a TTL window into a single
//     Upstash round-trip,
//   • acts as a soft fallback when Upstash is failing (quota exceeded, transient
//     error) — degraded reads return the last known value instead of null,
//   • is bounded so a runaway key-space can't OOM the serverless instance.
// The cache is per-process (Vercel spins many), so it doesn't replace Upstash —
// it just shields Upstash from repeat traffic on any single instance.
// -----------------------------------------------------------------------------

const LRU_MAX = 5000;
// Counting entries alone let 700 company pages read in a row (a search engine does that) fill 2 GB and stop the server.
const LRU_MAX_BYTES = 150_000_000;
// Request counters and other scraps are not worth dropping to make room, and dropping a counter would lift a daily limit.
const SCRAP_BYTES = 200;
const LRU_STALE_GRACE_MS = 5 * 60_000; // serve stale-on-fail up to 5 min past TTL
// Default read-cache TTL when the underlying Upstash TTL is unknown at set time.
// Values in Upstash typically live for minutes/hours (quotes ≥60s, movers 5m,
// universe hours, fundamentals 6–24h), so caching reads for only 60s meant every
// hot key still hit Upstash 60×/hour per process. 5 min is the right middle:
// enough to collapse per-page-load bursts without going stale relative to the
// actual Upstash TTLs.
const LRU_READ_CACHE_SEC = 300;

type LruEntry = { value: unknown; expiresAt: number; bytes: number };
// On globalThis because Next can load this module once per route bundle; separate
// maps would make every page rebuild the same data.
const shared = globalThis as typeof globalThis & { __stockaarLru?: Map<string, LruEntry>; __stockaarLruSize?: { bytes: number } };
const lru = (shared.__stockaarLru ??= new Map<string, LruEntry>());
const held = (shared.__stockaarLruSize ??= { bytes: 0 });

/** Roughly what a value takes in memory, from a few samples of each list, so a long price history costs microseconds to weigh. */
export function weigh(v: unknown, depth = 0): number {
  if (typeof v === "string") return 24 + v.length;
  if (typeof v !== "object" || v === null) return 8;
  const items = Array.isArray(v) ? v : Object.values(v), n = items.length;
  if (!n || depth > 7) return 32;
  const step = Math.max(1, Math.floor(n / 16));
  let sum = 0, seen = 0;
  for (let i = 0; i < n; i += step) { sum += weigh(items[i], depth + 1); seen++; }
  return Math.round(32 + (sum / seen + (Array.isArray(v) ? 0 : 16)) * n);
}
/** For tests: what the memory holds now. */
export const lruHeld = () => ({ entries: lru.size, bytes: held.bytes });

function lruGet(key: string, allowStale = false): { hit: boolean; value: unknown; stale: boolean } {
  const entry = lru.get(key);
  if (!entry) return { hit: false, value: null, stale: false };
  const now = Date.now();
  if (now <= entry.expiresAt) {
    // LRU touch
    lru.delete(key);
    lru.set(key, entry);
    return { hit: true, value: entry.value, stale: false };
  }
  if (allowStale && now - entry.expiresAt <= LRU_STALE_GRACE_MS) {
    return { hit: true, value: entry.value, stale: true };
  }
  lruDel(key);
  return { hit: false, value: null, stale: false };
}

/** Keeps a value in this server's memory only, for data not worth a Redis write. */
export function rememberLocally(key: string, value: unknown, ttlSec: number): void {
  lruSet(key, value, ttlSec);
}

function lruSet(key: string, value: unknown, ttlSec: number) {
  if (lru.size >= LRU_MAX) {
    // Evict the oldest 5% in one pass — cheaper than trimming on every set.
    const drop = Math.max(1, Math.floor(LRU_MAX * 0.05));
    let i = 0;
    for (const k of lru.keys()) {
      lruDel(k);
      if (++i >= drop) break;
    }
  }
  lruDel(key);
  const bytes = weigh(value);
  lru.set(key, { value, expiresAt: Date.now() + ttlSec * 1000, bytes });
  held.bytes += bytes;
  // The least recently used go first, down to a tenth below the limit so this does not run on every write.
  if (held.bytes > LRU_MAX_BYTES) for (const [k, e] of lru) {
    if (k === key || e.bytes < SCRAP_BYTES) continue;
    lruDel(k);
    if (held.bytes <= LRU_MAX_BYTES * 0.9) break;
  }
}

function lruDel(key: string) {
  const was = lru.get(key);
  if (was) { held.bytes -= was.bytes; lru.delete(key); }
}

// -----------------------------------------------------------------------------
// Local dev without Upstash: silent no-op — everything served from LRU or
// fetched fresh, no warnings.
// -----------------------------------------------------------------------------
const noopRedis = {
  get: async () => null,
  set: async () => "OK",
  mget: async (...keys: string[]) => keys.map(() => null),
  del: async () => 0,
  incr: async () => 0,
  expire: async () => 0,
  pipeline: () => ({
    set: () => ({ exec: async () => [] }),
    get: () => ({ exec: async () => [] }),
    exec: async () => [],
  }),
} as unknown as Redis;

// -----------------------------------------------------------------------------
// Resilient + memoized wrapper
// -----------------------------------------------------------------------------
// Wraps live Upstash so command errors (monthly-cap, timeouts) degrade to
// stale-LRU-or-null instead of throwing, and short-circuits reads that were
// recently satisfied. Only the commands we actually use are intercepted; every
// other command passes through unmodified.
// -----------------------------------------------------------------------------
// After a connection failure, skip the network for a minute. Without this each
// uncached key waits out its own retries, which added 4 seconds to pages.
const RETRY_AFTER_MS = 60_000;
// When Upstash says the plan's request allowance is used up, every further call is
// refused too, so stop asking for a while instead of paying a round trip each time.
const QUOTA_PAUSE_MS = 10 * 60_000;
// A key that is not there is remembered for this long, so a page asking for the same
// missing key many times (the Yahoo crumb was asked 14 times per page) asks Upstash once.
const MISS_CACHE_SEC = 30;
// A read that got no answer held up every page that wanted the same key.
const NO_ANSWER_MS = 8_000;
const COUNTER_TTL_SEC = 26 * 60 * 60;

/** `offline`: there is no Redis behind it, so memory answers everything and limits are still counted. */
function makeResilientRedis(real: Redis, offline = false): Redis {
  let warned = false;
  let downUntil = offline ? Infinity : 0;
  const isDown = () => Date.now() < downUntil;
  const onErr = (e: unknown, op: string) => {
    // An UpstashError is an answer (quota, oversized value); anything else means nobody answered.
    if ((e as Error)?.name !== "UpstashError") downUntil = Date.now() + RETRY_AFTER_MS;
    else if (/max requests limit|limit exceeded/i.test((e as Error).message ?? "")) downUntil = Date.now() + QUOTA_PAUSE_MS;
    if (!warned) {
      console.warn(
        `[redis] command failed (${op}) — degrading to LRU/cache-miss:`,
        (e as Error).message?.slice(0, 200),
      );
      warned = true;
    }
  };
  async function remote<T>(op: string, call: () => Promise<T>, fallback: () => T): Promise<T> {
    if (isDown()) return fallback();
    try {
      return await call();
    } catch (e) {
      onErr(e, op);
      return fallback();
    }
  }
  const inflight = new Map<string, Promise<unknown>>();
  const stale = <T,>(key: string): T | null => {
    const hit = lruGet(key, true);
    return hit.hit ? (hit.value as T | null) : null;
  };

  const wrapped = {
    async get<T = unknown>(key: string): Promise<T | null> {
      const hit = lruGet(key);
      if (hit.hit) return hit.value as T | null;
      // Parallel reads of one key share a single request.
      const running = inflight.get(key);
      if (running) return running as Promise<T | null>;
      const made = remote("get", async () => {
        const v = await (real.get as (k: string) => Promise<T | null>)(key);
        lruSet(key, v, v != null ? LRU_READ_CACHE_SEC : MISS_CACHE_SEC);
        return v;
      }, () => stale<T>(key)).finally(() => inflight.delete(key));
      inflight.set(key, made);
      return made;
    },

    async mget<T = unknown>(...keys: string[]): Promise<(T | null)[]> {
      const out: (T | null)[] = new Array(keys.length).fill(null);
      const missIdx: number[] = [];
      const missKeys: string[] = [];
      keys.forEach((k, i) => {
        const hit = lruGet(k);
        if (hit.hit) out[i] = hit.value as T | null;
        else {
          missIdx.push(i);
          missKeys.push(k);
        }
      });
      if (missKeys.length === 0) return out;
      return remote("mget", async () => {
        const fresh = await (real.mget as (...k: string[]) => Promise<(T | null)[]>)(...missKeys);
        fresh.forEach((v, j) => {
          out[missIdx[j]] = v;
          lruSet(missKeys[j], v, v != null ? LRU_READ_CACHE_SEC : MISS_CACHE_SEC);
        });
        return out;
      }, () => {
        missKeys.forEach((k, j) => { out[missIdx[j]] = stale<T>(k); });
        return out;
      });
    },

    async set(key: string, value: unknown, opts?: { ex?: number }): Promise<string | null> {
      lruSet(key, value, opts?.ex ?? 60);
      return remote("set", () =>
        (real.set as (k: string, v: unknown, o?: { ex?: number }) => Promise<string | null>)(key, value, opts),
      () => "OK");
    },

    async del(...keys: string[]): Promise<number> {
      keys.forEach(lruDel);
      return remote("del", () => (real.del as (...k: string[]) => Promise<number>)(...keys), () => 0);
    },

    async incr(key: string): Promise<number> {
      return remote("incr", async () => {
        const n = await (real.incr as (k: string) => Promise<number>)(key);
        lruDel(key);
        return n;
      }, () => {
        // Count in this process instead, so daily limits still hold while Redis is away.
        const n = (stale<number>(key) ?? 0) + 1;
        lruSet(key, n, COUNTER_TTL_SEC);
        return n;
      });
    },

    async expire(key: string, seconds: number): Promise<number> {
      return remote("expire", () => (real.expire as (k: string, s: number) => Promise<number>)(key, seconds), () => 0);
    },

    pipeline(): ReturnType<Redis["pipeline"]> {
      const pipe = real.pipeline();
      // Mirror sets from the pipeline into the LRU so subsequent reads on this
      // process short-circuit even before pipe.exec() lands in Upstash.
      const origSet = pipe.set.bind(pipe);
      pipe.set = ((k: string, v: unknown, o?: { ex?: number }) => {
        lruSet(k, v, o?.ex ?? 60);
        // Cast around Upstash's discriminated SetCommandOptions union — every
        // call site in this repo uses the { ex } shape.
        return (origSet as (k: string, v: unknown, o?: unknown) => unknown)(k, v, o);
      }) as typeof pipe.set;
      const origExec = pipe.exec.bind(pipe);
      pipe.exec = (async () => remote<unknown[]>("pipeline.exec", () => origExec(), () => [])) as typeof pipe.exec;
      return pipe;
    },
  };

  // Return a proxy so commands we didn't intercept still work.
  return new Proxy(real, {
    get(target, prop) {
      if (prop in wrapped) return (wrapped as Record<string, unknown>)[prop as string];
      return Reflect.get(target, prop);
    },
  });
}

// Development and builds share the live site's monthly allowance if they use its Redis, and
// used up a good part of it. They keep to memory and disk unless REDIS_IN_DEV is set.
const away = process.env.NODE_ENV === "development" && process.env.REDIS_IN_DEV !== "1";

export const redis: Redis =
  url && token && !away
    ? makeResilientRedis(new Redis({ url, token, cache: "no-store", retry: { retries: 1, backoff: () => 200 }, signal: () => AbortSignal.timeout(NO_ANSWER_MS) }))
    : makeResilientRedis(noopRedis, true);
