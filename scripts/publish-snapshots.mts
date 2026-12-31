// Builds the market-wide snapshots and writes them where the app can read them without
// Redis. Two uses:
//   npx tsx scripts/publish-snapshots.mts <folder>   for GitHub's "data" branch
//     (.github/workflows/snapshots.yml). The folder holds the files published last time;
//     one that cannot be rebuilt is left as it was.
//   npx tsx scripts/publish-snapshots.mts --ship     the copies that ship with the app
//     (lib/snapshots/). Run it before a release so a new deployment starts out recent.
// Needs no keys: everything comes from Yahoo's public prices and NSE's daily files.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync, gzipSync } from "node:zlib";

// This run must not spend the live site's Redis allowance, or read an old copy from it.
delete process.env.UPSTASH_REDIS_REST_URL;
delete process.env.UPSTASH_REDIS_REST_TOKEN;
const { loadSnapshot, publishedName, PUBLISHED, saveSnapshot } = await import("../lib/snapshot-store");
const { warmTechnicals } = await import("../lib/technical-universe");
const { warmUniverse } = await import("../lib/universe");
const { warmStatements } = await import("../lib/statements");
const { warmMarketDays, daysAfter, getIndexFile, getStockDays, getEtfDays, getPayouts } = await import("../lib/market-days");
const { warmFutures, getFutures, getWatch } = await import("../lib/futures-days");
const { FUNDS_KEY, getFundFile } = await import("../lib/funds/data");
const { FUND_PRICES_KEY, getFundPrices } = await import("../lib/funds/prices");
const { refreshFunds } = await import("../lib/funds/refresh");
const { IPOS_KEY, getIssues, warmIssues } = await import("../lib/ipo-data");
const { NSE_SYMBOLS } = await import("../lib/nse-symbols");

const ship = process.argv.includes("--ship"), out = process.argv.slice(2).find((a) => !a.startsWith("--"));
if (!ship && !out) throw new Error("Say where to write: a folder, or --ship");
// The time limit on a request does not keep Node running. With nothing else to wait for it would
// leave halfway through, having saved nothing.
setInterval(() => {}, 1_000);
const started = Date.now(), at = () => `${Math.round((Date.now() - started) / 1000)}s`;
/** Yearly figures change once a quarter, and reading them takes 750 requests. */
const STATEMENTS_EVERY = 6 * 86_400_000;

type Copy = { at: number; value: { builtAt?: number } };
const held = (key: string): Copy | null => {
  const file = out && path.join(out, publishedName(key));
  try { return file ? JSON.parse(gunzipSync(fs.readFileSync(file)).toString("utf8")) as Copy : null; } catch { return null; }
};
// Start from what was published, so the days files grow and unread companies keep their figures.
for (const key of PUBLISHED) { const copy = held(key); if (copy) await saveSnapshot(key, copy.value, 30 * 86_400); }

const problems: string[] = [];
async function part(name: string, work: () => Promise<string | null>) {
  try { const said = await work(); if (said === null) problems.push(name); console.log(`${at()} ${name}: ${said ?? "nothing usable came back"}`); }
  catch (e) { problems.push(name); console.log(`${at()} ${name}: ${(e as Error).message}`); }
}
const days = part("daily files", async () => { const r = await warmMarketDays(); return `indices to ${r.indices}, stocks to ${r.stocks}, added ${r.added.length}`; });
// One after the other: together they ask Yahoo for enough at once to be turned away.
await days;
await part("futures", async () => { const r = await warmFutures(daysAfter(new Date(Date.now() - 12 * 86_400_000).toISOString().slice(0, 10))); return `to ${r.futures}, watch list to ${r.watch}, added ${r.added}`; });
await part("new listings", async () => { const r = await warmIssues(); return r.lists || r.added.length ? `${r.issues} issues, ${r.lists} lists read, prices to ${r.day}` : null; });
await part("prices", async () => { const r = await warmTechnicals(); const n = r ? Object.keys(r.rows).length : 0; return n > NSE_SYMBOLS.length * 0.9 ? `${n} stocks` : null; });
await part("companies", async () => { let n = 0; for (let i = 0; i < 3; i++) { n = await warmUniverse(); const now = await loadSnapshot<{ builtAt: number }>("universe:v6"); if (now && Date.now() - now.builtAt < 60_000) break; } const saved = await loadSnapshot<{ rows: { quote: unknown; fundamentals: unknown }[] }>("universe:v6"); const full = saved?.rows.filter((r) => r.quote && r.fundamentals).length ?? 0; return full > NSE_SYMBOLS.length * 0.85 ? `${full} of ${n} complete` : null; });
const yearly = held("statements:v1") ?? (ship ? { at: 0, value: (await loadSnapshot<{ builtAt?: number }>("statements:v1")) ?? {} } : null);
if (Date.now() - (yearly?.value.builtAt ?? 0) > STATEMENTS_EVERY) await part("yearly figures", async () => { const n = await warmStatements(); return n > NSE_SYMBOLS.length * 0.6 ? `${n} companies` : null; });

// AMFI's figures are new once a day, so the first run of a day reads them and the rest leave it alone.
const FUNDS_EVERY = 18 * 3_600_000;
let funds: { list: unknown; prices: unknown } | null = null;
if (!ship) await part("mutual funds", async () => {
  const was = await getFundFile(), prices = await getFundPrices();
  if (Date.now() - was.builtAt < FUNDS_EVERY) return `kept, as of ${was.day}`;
  const r = await refreshFunds({ funds: was, prices, most: 12 });
  if (r.funds.funds.length < was.funds.length * 0.9) return null;
  funds = { list: r.funds, prices: r.prices };
  return `${r.funds.funds.length} for ${r.funds.day}, ${r.added} days of prices added`;
});

/** Smallest acceptable size of each, so an empty file never replaces a good one. */
const values: Record<string, unknown> = {
  "technicals:v4": problems.includes("prices") ? null : await loadSnapshot("technicals:v4"),
  "universe:v6": problems.includes("companies") ? null : await loadSnapshot("universe:v6"),
  "statements:v1": problems.includes("yearly figures") ? null : await loadSnapshot("statements:v1"),
  "index-days:v1": await getIndexFile(), "stock-days:v1": await getStockDays(), "etf-days:v1": await getEtfDays(),
  "futures-days:v1": await getFutures(), "exchange-watch-days:v1": await getWatch(), "payouts:v1": await getPayouts(), [IPOS_KEY]: await getIssues(),
  // Nothing new still says the held copy is right, once there is one.
  [FUNDS_KEY]: funds ? (funds as { list: unknown }).list : held(FUNDS_KEY)?.value, [FUND_PRICES_KEY]: funds ? (funds as { prices: unknown }).prices : held(FUND_PRICES_KEY)?.value,
};
const LIB = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "lib", "snapshots");
for (const key of PUBLISHED) {
  const value = values[key];
  if (!value) { console.log(`${key}: kept as it was`); continue; }
  if (ship) {
    if (key.includes("days") || key === "payouts:v1" || key.startsWith("fund") || key === IPOS_KEY) continue; // lib/*-seed.json, from npm run days, payouts, funds and ipos.
    const file = path.join(LIB, `${key.split(":")[0]}.json`), text = JSON.stringify({ at: Date.now(), gz: gzipSync(JSON.stringify(value), { level: 9 }).toString("base64") });
    fs.mkdirSync(LIB, { recursive: true }); fs.writeFileSync(`${file}.new`, text); fs.renameSync(`${file}.new`, file);
    console.log(`${path.basename(file)}: ${Math.round(text.length / 1024)} KB`);
  } else {
    // The time says when it was last known to be right, which a days file with nothing to add still is.
    const file = path.join(out!, publishedName(key)), gz = gzipSync(JSON.stringify({ at: Date.now(), value } satisfies { at: number; value: unknown }), { level: 9 });
    fs.mkdirSync(out!, { recursive: true }); fs.writeFileSync(file, gz);
    console.log(`${path.basename(file)}: ${Math.round(gz.length / 1024)} KB`);
  }
}
console.log(`${at()} done${problems.length ? `, without ${problems.join(", ")}` : ""}`);
// Prices are what the site cannot do without.
process.exit(problems.includes("prices") && problems.includes("companies") ? 1 : 0);
