// Run: npx tsx scripts/check-launch.mts
import { TELL_KEY, worthTelling } from "../lib/tell-search";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { startOfIstDay } from "../lib/constants";
import { equityGainsTax, sipFutureValue } from "../lib/calculators";
import { POPULAR_COMPARISONS, compareSlug, parseCompareSlug } from "../lib/compare";
import { safeNext } from "../lib/safe-next";
import { sitemapUrl } from "../lib/seo";

const sip = sipFutureValue({ monthly: 10000, annualRatePct: 12, years: 10 });
const closedForm = 10000 * ((1.01 ** 120 - 1) / 0.01) * 1.01;
assert(Math.abs(sip.value - closedForm) < 0.01);
assert.equal(sip.invested, 1200000);
assert.equal(
  sipFutureValue({ monthly: 100, annualRatePct: 0, years: 2, stepUpPct: 10 }).invested.toFixed(2),
  "2520.00",
);

const base = { buyPrice: 500, sellPrice: 900, quantity: 500, buyDate: "2025-01-15" };
const long = equityGainsTax({ ...base, sellDate: "2026-01-16" });
assert(long.ok && long.term === "long" && long.taxable === 75000 && long.total === 9750);
const short = equityGainsTax({ ...base, sellDate: "2026-01-15" });
assert(short.ok && short.term === "short" && short.total === 41600);
const used = equityGainsTax({ ...base, sellDate: "2026-06-01", exemptionUsed: 125000 });
assert(used.ok && used.taxable === 200000);
const loss = equityGainsTax({ ...base, sellPrice: 100, sellDate: "2026-06-01" });
assert(loss.ok && loss.gain < 0 && loss.total === 0);
assert(!equityGainsTax({ ...base, sellDate: "2024-12-01" }).ok);
assert(!equityGainsTax({ ...base, buyDate: "2017-01-01", sellDate: "2026-06-01" }).ok);

assert.equal(compareSlug("TCS", "INFY"), "INFY-vs-TCS");
assert.deepEqual(parseCompareSlug("M%26M-vs-MARUTI"), ["M&M", "MARUTI"]);
assert.equal(parseCompareSlug("TCS-vs-TCS"), null);
assert.equal(parseCompareSlug("TCS-vs-NOSUCH"), null);
assert.equal(POPULAR_COMPARISONS.length, 20);

assert.equal(safeNext("/stock/TCS"), "/stock/TCS");
assert.equal(safeNext("/alerts?symbol=TCS"), "/alerts?symbol=TCS");
for (const bad of ["//evil.com", "/\\evil.com", "@evil.com", "https://evil.com", "", null]) {
  assert.equal(safeNext(bad), "/watchlist");
}
assert(sitemapUrl("/stock/M&M").endsWith("/stock/M%26M"));
// The tab icon and the phone icons exist, and the logo search engines read is a picture, not a vector.
for (const f of ["public/icon.svg", "app/icon.png", "app/favicon.ico", "app/apple-icon.png", "public/icon-192.png", "public/icon-512.png", "public/icon-maskable-512.png"]) assert(fs.statSync(f).size > 200, `${f} is missing`);
assert(!/linearGradient/.test(fs.readFileSync("public/icon.svg", "utf8")), "the icon follows the flat style");
assert(!fs.existsSync("app/icon.svg"), "Google shows no SVG beside a result: keep it in public/");
assert(/<div data-nosnippet/.test(fs.readFileSync("components/Footer.tsx", "utf8")), "the footer must not become a page's description on Google");
assert(fs.readFileSync("app/layout.tsx", "utf8").includes("icon-512.png"), "structured data logo must be a PNG");
// Every scheduled job exists, and every job route is scheduled (vercel.json).
{
  const { crons } = JSON.parse(fs.readFileSync("vercel.json", "utf8")) as { crons: { path: string; schedule: string }[] };
  const routes = fs.readdirSync("app/api/cron").filter((d) => fs.existsSync(`app/api/cron/${d}/route.ts`)).sort();
  assert.deepEqual([...new Set(crons.map((c) => c.path.replace("/api/cron/", "")))].sort(), routes, "every route in app/api/cron must be scheduled in vercel.json, and nothing else");
  const twice = crons.map((c) => c.path).filter((p, i, all) => all.indexOf(p) !== i);
  assert.deepEqual(twice, ["/api/cron/check-alerts"], "one schedule each, but for the alerts: every half hour all week, and twice as often while the market is open");
  for (const c of crons) assert.equal(c.schedule.split(" ").length, 5, c.path);
  for (const r of routes) assert.match(fs.readFileSync(`app/api/cron/${r}/route.ts`, "utf8"), /if \(!isJob\(req\)\)/, `${r} must check CRON_SECRET with isJob`);
  // Search engines trust a notice only if the same word is served at the site's root.
  assert.equal(fs.readFileSync(`public/${TELL_KEY}.txt`, "utf8"), TELL_KEY);
  const pages = [{ url: "a", changeFrequency: "daily" as const, priority: 0.9 }, { url: "b", changeFrequency: "monthly" as const, priority: 0.9 }];
  assert.deepEqual(worthTelling(pages, new Date("2026-12-29T16:20:00Z")), ["a"]);
  assert.deepEqual(worthTelling(pages, new Date("2027-01-02T16:20:00Z")), ["a", "b"], "everything on a Saturday");
  // 1:00 and 23:59 in India on 22 December both belong to that day.
  const day = Date.parse("2026-12-21T18:30:00Z");
  assert.equal(startOfIstDay(Date.parse("2026-12-21T19:30:00Z")), day);
  assert.equal(startOfIstDay(Date.parse("2026-12-22T18:29:00Z")), day);
}

// --- the name lives in one place, and nobody reads the old one
{
  const folders = ["app", "components", "lib", "public"], old = /Stockaar|STOCKAAR|[Ss]toc(<[^>]+>)?\u0915/;
  for (const folder of folders) for (const f of fs.readdirSync(folder, { recursive: true, encoding: "utf8" })) {
    const file = `${folder}/${f.replaceAll("\\", "/")}`;
    // The posts keep their own wording (scripts/check-marketing.mts).
    if (!/\.(tsx?|html|svg|js)$/.test(file) || file.startsWith("lib/marketing/")) continue;
    assert.doesNotMatch(fs.readFileSync(file, "utf8"), old, `${file} still says the old name`);
  }
}

// Vercel starts Node with require() of newer-style (ESM) packages switched off, on every version. A package that
// needs it works here and fails there: with jsdom 27 no outside article opened, while the build and tests passed.
const loadedByVercel = JSON.parse(fs.readFileSync("next.config.js", "utf8").match(/serverExternalPackages: (\[[^\]]+\])/)![1]) as string[];
for (const name of loadedByVercel) {
  const { stderr } = spawnSync(process.execPath, ["--no-experimental-require-module", "--input-type=module", "-e", `await import(${JSON.stringify(name)})`], { encoding: "utf8" });
  assert.doesNotMatch(stderr, /ERR_REQUIRE_ESM/, `${name} would not load on Vercel`);
}

console.log("launch checks passed");
