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

// --- without Redis, memory still answers and daily limits still count
delete process.env.UPSTASH_REDIS_REST_URL;
delete (globalThis as { __stockaarLru?: unknown }).__stockaarLru;
const alone = (await import(`../lib/redis.ts?alone=${1}`)).redis as typeof redis;
await alone.set("k", 7, { ex: 60 });
assert.equal(await alone.get("k"), 7);
assert.deepEqual([await alone.incr("d"), await alone.incr("d")], [1, 2]);

// --- a thousand company pages in a row do not fill the server's memory, and a day's limit is not forgotten
{
  const { lruHeld, weigh } = await import("../lib/redis");
  const history = Array.from({ length: 5000 }, (_, i) => ({ t: 1_700_000_000_000 + i, c: i * 1.5, v: i }));
  assert(weigh(history) > 200_000 && weigh(history) < 1_000_000, `a long price history weighs ${weigh(history)}`);
  await redis.incr("today:someone");
  for (let i = 0; i < 1000; i++) await redis.set(`page:${i}`, history, { ex: 3600 });
  const { bytes, entries } = lruHeld();
  assert(bytes <= 150_000_000 && entries < 1000, `${entries} entries, ${bytes} bytes`);
  assert.equal(((await redis.get("page:999")) as unknown[]).length, 5000, "the newest are kept");
  assert.equal(await redis.incr("today:someone"), 2, "the counter is still there");
  await redis.del(...Array.from({ length: 1000 }, (_, i) => `page:${i}`));
  assert(lruHeld().bytes < 100_000, "what is dropped is no longer counted");
}

// --- lists for the whole market are worked out once per update, never once per visitor. A copy
// per page view is several megabytes each, which filled a server in December 2026.
{
  const until = Date.now() + 3_600_000, held = ((globalThis as { __stockaarSnapshots?: Map<string, unknown> }).__stockaarSnapshots ??= new Map());
  const put = (key: string, value: unknown) => held.set(key, { until, value });
  const { unpack } = await import("../lib/snapshot-store");
  const file = async (name: string) => unpack<never>(((await import(`../lib/snapshots/${name}.json`)) as { default: { gz: string } }).default.gz);
  put("universe:v6", { ...(await file("universe") as object), builtAt: Date.now() });
  put("statements:v1", { ...(await file("statements") as object), builtAt: Date.now() });
  put("outlook-signals:v1", { at: Date.now(), rows: [] });
  // Something new has come in for each of these, which is when the copies used to be made.
  for (const key of ["filed-results:v1", "owners:v1", "stakes:v1", "concalls:v1", "doc-notes:v1"]) put(key, {});
  const lists: Record<string, () => Promise<unknown>> = {
    filed: (await import("../lib/filed-results")).getFiled, owners: (await import("../lib/owners")).getOwners, stakes: (await import("../lib/stake-changes")).getStakes,
    calls: (await import("../lib/concalls")).getConcalls, notes: (await import("../lib/doc-notes")).getDocNotes, outlooks: (await import("../lib/outlook")).getOutlooks,
    statements: (await import("../lib/statements")).getStatements, market: (await import("../lib/universe")).getUniverse, investors: (await import("../lib/investors")).getInvestors,
  };
  for (const [name, get] of Object.entries(lists)) {
    const first = await get();
    assert(first && Object.keys(first).length > 0, `${name} is empty`);
    assert.equal(first === (await get()), true, `${name} is worked out again for every visitor`);
  }
  const before = await lists.investors();
  put("owners:v1", {});
  assert.equal(before === (await lists.investors()), false, "new filings are picked up");
  console.log("market-wide lists passed");
}

// --- every request to another site ends at a limit. Next keeps a second copy of an answer that was
// asked for without one, and Node 20 never lets go of it: company pages left a megabyte each.
{
  const { readdirSync, readFileSync } = await import("node:fs");
  const files = ["lib", "app"].flatMap((dir) => (readdirSync(dir, { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f)).map((f) => `${dir}/${f.replaceAll("\\", "/")}`)).filter((f) => !f.startsWith("lib/marketing/"));
  const open: string[] = [];
  for (const f of files) {
    const code = readFileSync(f, "utf8").replace(/^\s*(\/\/|\*).*$/gm, "");
    if (/^\s*"use client"/.test(code)) continue;
    for (const m of code.matchAll(/(?<![\w.])fetch\(\s*[`"'\w]/g)) {
      let depth = 0, end = m.index!;
      for (let i = m.index! + 5; i < code.length; i++) { if (code[i] === "(") depth++; else if (code[i] === ")" && --depth === 0) { end = i; break; } }
      const call = code.slice(m.index!, end);
      if (!/signal/.test(call) && !/^fetch\(\s*[`"']\//.test(call)) open.push(`${f}: ${call.slice(0, 70).replace(/\s+/g, " ")}`);
    }
  }
  assert.deepEqual(open, [], "requests without a time limit");
  // The database and the cache make their own requests, so their clients are given the limit.
  for (const f of ["lib/supabase/service.ts", "lib/supabase/server.ts", "lib/supabase/middleware.ts", "lib/auth/prove.ts"]) assert.match(readFileSync(f, "utf8"), /global: limited/, `${f} waits without a limit`);
  const { createServer } = await import("node:http"), { Redis } = await import("@upstash/redis"), { createClient } = await import("@supabase/supabase-js"), { withLimit } = await import("../lib/supabase/limited");
  (globalThis as { WebSocket?: unknown }).WebSocket ??= class {}; // Next has one, plain Node 20 has not
  const silent = createServer(() => {}).listen(0);
  await new Promise((r) => silent.once("listening", r));
  const url = `http://127.0.0.1:${(silent.address() as { port: number }).port}`;
  const answer = await createClient(url, "key", { auth: { persistSession: false }, global: { fetch: withLimit(50) } }).from("t").select("*");
  assert(answer.error, "a database that does not answer is an error, not a wait");
  await assert.rejects(new Redis({ url, token: "t", retry: { retries: 1, backoff: () => 5 }, signal: () => AbortSignal.timeout(50) }).get("k"), { name: "TimeoutError" });
  assert.match(readFileSync("lib/redis.ts", "utf8"), /signal: \(\) => AbortSignal\.timeout\(NO_ANSWER_MS\)/, "the cache waits without a limit");
  silent.closeAllConnections(); silent.close();
  console.log("time limits on outside requests passed");
}

// --- prices read after the last close stay current until the market opens again
const { isMarketOpen, marketDay, sinceLastClose } = await import("../lib/constants");
const ist = (s: string) => Date.parse(`${s}+05:30`);
const cases: [string, string, boolean][] = [
  ["2026-12-23T16:10", "2026-12-23T23:00", true], ["2026-12-23T16:10", "2026-12-24T09:00", true], ["2026-12-23T16:10", "2026-12-24T09:20", false],
  ["2026-12-23T15:00", "2026-12-23T17:00", false], ["2026-12-18T16:10", "2026-12-20T12:00", true], ["2026-12-18T16:10", "2026-12-21T08:00", true],
  ["2026-12-18T16:10", "2026-12-21T10:00", false], ["2026-12-17T16:10", "2026-12-19T12:00", false],
  // Christmas 2026 is a Friday: Thursday's close is still the latest on Sunday, and on Monday before nine.
  ["2026-12-24T16:10", "2026-12-25T11:00", true], ["2026-12-24T16:10", "2026-12-27T12:00", true], ["2026-12-24T16:10", "2026-12-28T10:00", false],
];
for (const [at, now, want] of cases) assert.equal(sinceLastClose(ist(at), ist(now)), want, `read ${at}, now ${now}`);

// --- on 29 December 2026 the source went back and forth between the Sensex close and the price before the closing trades
const { isFinal } = await import("../lib/pulse");
const { closingLevel, bestOf } = await import("../lib/market");
const day = [{ at: 920, p: 81894.1 }, { at: 925, p: 81906.21875 }], early = [...day, { at: 930, p: 81906.21875 }], whole = [...day, { at: 930, p: 82181.9765625 }];
for (const bars of [day, early, whole]) assert.equal(closingLevel(82181.98, bars), 82181.98, "the closing figure is known whatever the last bar says");
assert.equal(closingLevel(81906.22, whole), 82181.98, "the early price is put right by a bar that has the closing trades");
for (const bars of [day, early]) assert.equal(closingLevel(81906.22, bars), null, "the early price is never taken for the close");
assert.equal(closingLevel(82181.98, []), null, "with nothing to compare, nobody knows");
{
  const q = (lastPrice: number, closed?: boolean, yahooSymbol = "^BSESN") => ({ name: "Sensex", yahooSymbol, lastPrice, closed }) as unknown as Parameters<typeof bestOf>[0];
  const at = (s: string) => Date.parse(`${s}:00+05:30`), kept = { quote: q(82181.98, true), builtAt: at("2026-12-29T18:00") }, night = at("2026-12-29T21:50");
  assert.equal(bestOf(q(81906.22), kept, night).lastPrice, 82181.98, "an early price never replaces the closing figure");
  assert.equal(bestOf(q(82181.98, true), { quote: q(1, true), builtAt: kept.builtAt }, night).lastPrice, 82181.98, "a fresh closing figure is taken");
  assert.equal(bestOf(q(83000), kept, at("2026-12-30T16:00")).lastPrice, 83000, "yesterday's close does not stand in for today's");
  assert.equal(bestOf(q(62849.75, undefined, "^NSEBANK"), kept, night).lastPrice, 62849.75, "one index is not another");
}
const shut = [{ closed: true }, { closed: true }, { closed: true }];
assert(isFinal(shut, ist("2026-12-29T16:37")) && isFinal(shut, ist("2026-12-30T08:00")), "closing figures are in");
assert(!isFinal(shut, ist("2026-12-29T16:20")), "the closing trades may still be arriving");
assert(!isFinal([{ closed: true }, {}, { closed: true }], ist("2026-12-29T16:37")), "one index is still before the close");
assert(!isFinal(shut.slice(1), ist("2026-12-29T16:37")), "one index is missing");
assert.deepEqual(["2026-12-24T11:00", "2026-12-25T11:00", "2026-12-27T11:00", "2026-12-24T09:14", "2026-12-24T15:31"].map((t) => isMarketOpen(new Date(ist(t)))), [true, false, false, false, false]);
assert.deepEqual(marketDay(ist("2026-12-24T14:10")), { open: true, at: 295 / 375, minutes: 80 });
assert.deepEqual(marketDay(ist("2026-12-24T08:45")), { open: false, opens: "today at 9:15", minutes: 30 });
assert.equal((marketDay(ist("2026-12-24T16:00")) as { opens: string }).opens, "on Monday at 9:15");
assert.equal((marketDay(ist("2026-12-27T20:00")) as { opens: string }).opens, "tomorrow at 9:15");

// --- market data: a recent published copy is used; without one the shipped copy answers
const { gzipSync } = await import("node:zlib");
const { loadSnapshot, publishedName } = await import("../lib/snapshot-store");
process.env.SNAPSHOT_URL = "http://data.test";
const asked: string[] = [];
globalThis.fetch = (async (u: unknown) => {
  asked.push(String(u));
  return String(u).endsWith(publishedName("technicals:v4")) ? new Response(gzipSync(JSON.stringify({ at: Date.now(), value: { builtAt: 5 } }))) : new Response("no", { status: 404 });
}) as typeof fetch;
const both = await Promise.all([loadSnapshot<{ builtAt: number }>("technicals:v4"), loadSnapshot("technicals:v4")]);
assert.equal(both[0]?.builtAt, 5);
assert.equal(asked.length, 1, "two parts of a page share one download");
assert.equal(await loadSnapshot("not-published:v1"), null);
assert.equal(asked.length, 1, "other snapshots are never looked for there");
console.log("published copies and market hours passed");

// --- the shared price file: what did not change keeps its place, so nothing redraws for it
const { takePulse, tickNow } = await import("../lib/live");
takePulse({ at: 1, indices: {}, stocks: { TCS: [100, 1], ITC: [50, -1] } });
const [tcs, itc] = [tickNow("TCS"), tickNow("ITC")];
takePulse({ at: 2, indices: {}, stocks: { TCS: [100, 1], ITC: [51, 1] } });
assert.equal(tickNow("TCS"), tcs);
assert.notEqual(tickNow("ITC"), itc);
assert.deepEqual(tickNow("ITC"), [51, 1]);
assert.equal(tickNow("NOT-COVERED"), null);
console.log("shared prices passed");

// --- a slow source never holds up a page
const { soon } = await import("../lib/utils");
const wait = (ms: number) => new Promise<string>((done) => setTimeout(() => done("late"), ms));
assert.equal(await soon(Promise.resolve(7), 50), 7);
assert.equal(await soon(wait(500), 20), null);
assert.equal(await soon(Promise.reject(new Error("down")), 50), null);
console.log("slow sources passed");

// --- a request to Yahoo ends at its limit even while memory is being cleaned up
const { timeLimit } = await import("../lib/yahoo/client");
const asleep = (signal: AbortSignal) => new Promise<string>((_, no) => signal.addEventListener("abort", () => no(signal.reason)));
await assert.rejects(asleep(timeLimit(20).signal), { name: "TimeoutError" });
const caller = new AbortController(), both2 = asleep(timeLimit(5_000, caller.signal).signal);
caller.abort();
await assert.rejects(both2, { name: "AbortError" });
console.log("time limits passed");

// --- a refresh in which Yahoo answered only its last batch must not stand for the market
const { complete, priced, withPrices } = await import("../lib/universe");
const board = (quoted: number) => Array.from({ length: 750 }, (_, i) => ({ quote: i < quoted ? ({} as never) : null, fundamentals: {} as never }));
assert.equal(priced(board(30)), false);
assert.equal(complete(board(30)), false);
assert.equal(complete(board(745)), true);
// The ones without a price get one, and the ones that had one keep it.
const quote = (symbol: string, lastPrice: number) => ({ symbol, exchange: "NSE" as const, lastPrice, change: 1, changePct: 1, dayHigh: 1, dayLow: 1, updatedAt: 0 });
const listed = (symbol: string, q: ReturnType<typeof quote> | null) => ({ entry: { symbol, exchange: "NSE" }, quote: q, fundamentals: null, scorecard: null, signal: null, rangePosition: null }) as never;
assert.deepEqual(withPrices([listed("A", quote("A", 5)), listed("B", null), listed("C", null)], [quote("A", 9), quote("B", 7)]).map((r) => r.quote?.lastPrice ?? null), [5, 7, null]);
// Without the day's prices the picture still draws everyone, and claims nothing about the day.
const { everyoneOf, tellingOf } = await import("../lib/field-facts");
const plain = Array.from({ length: 12 }, () => ({ sec: "IT", d: null, hi: 1, r3m: 1, pe: null, roe: null }));
assert.equal(everyoneOf(plain).n, 12);
assert.ok(!/session/.test(everyoneOf(plain).says + tellingOf(plain, plain).finding));
assert.match(tellingOf(plain.map((k) => ({ ...k, d: -1 })), plain).finding, /Not one rose/);
console.log("half-empty price lists passed");
process.exit(0);
