// Run: npx tsx scripts/check-cache.mts
// Points the cache at an address where nothing answers and checks the app copes.
import assert from "node:assert/strict";

process.env.UPSTASH_REDIS_REST_URL = "http://127.0.0.1:9";
process.env.UPSTASH_REDIS_REST_TOKEN = "test";
const { redis } = await import("../lib/redis");

assert.equal(await redis.get("first"), null);
const t0 = performance.now();
for (let i = 0; i < 50; i++) assert.equal(await redis.get(`missing:${i}`), null);
const ms = Math.round(performance.now() - t0);
assert(ms < 200, `50 misses took ${ms}ms while Redis is down`);

assert.deepEqual([await redis.incr("limit"), await redis.incr("limit"), await redis.incr("limit")], [1, 2, 3], "limits still count");
await redis.set("k", { a: 1 }, { ex: 60 });
assert.deepEqual(await redis.get("k"), { a: 1 });
assert.deepEqual(await redis.mget("k", "nope"), [{ a: 1 }, null]);
const pipe = redis.pipeline();
pipe.set("p", 5, { ex: 60 });
await pipe.exec();
assert.equal(await redis.get("p"), 5);
await redis.del("k");
assert.equal(await redis.get("k"), null);
console.log(`cache checks passed (50 misses in ${ms}ms)`);
