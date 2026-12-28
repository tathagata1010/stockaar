// Checks what "Made for you" learns: that it finds what a set of companies shares, that every
// trait means the same here as in the screener, and that nothing is claimed from too little.
import assert from "node:assert/strict";
import { blindPair, BLIND, blindSays, closeAt, has, leansOf, matchesOf, outsideOf, placeOf, screenOf, tasteOf, tasteWords, TRAITS, type Facts } from "../lib/taste";
import { againstOf, dayOf, knownTo, likedOf, noteOpen, NOBODY, noteTime, noteTool, type You } from "../lib/you";
import { doneToday, figuresFor, ideasOf, mostOpened, nextStop, readsMost, roundOf, runOfDays, sinceOf } from "../lib/you-made";
import { asSeeds } from "../lib/dots";
import { factsOf } from "../lib/you-facts";
import { cleanParams, describe, FILTERS, isActive, screen } from "../lib/screen";
import { ALL_SECTORS, NSE_SYMBOLS } from "../lib/nse-symbols";
import { toScanRow } from "../lib/scans";
import type { UniverseRow } from "../lib/universe";
import type { ScanData } from "../lib/scan-data";

const check = (name: string, work: () => void) => { try { work(); } catch (e) { console.error(`FAILED ${name}`); throw e; } };
const DAY = 86_400_000, NOW = Date.parse("2026-12-28T06:00:00Z");

// A made-up market of 300 companies whose figures follow from their place in the list.
const entries = NSE_SYMBOLS.slice(0, 300), universe = entries.map((entry, i) => ({
  entry, quote: { lastPrice: 100 + i, changePct: (i % 7) - 3 }, scorecard: null, signal: null, rangePosition: null, outlook: i % 3 ? null : { view: i % 2 ? "upbeat" : "positive" },
  fundamentals: { trailingPE: 8 + (i * 7) % 80, debtToEquity: (i * 13) % 160, earningsGrowth: ((i * 11) % 90 - 30) / 100, dividendYield: (i % 9) / 200, marketCap: (1 + (i * 37) % 900) * 1e10, beta: 0.4 + (i % 13) / 10, quarters: [{ end: "2026-09-30", profit: 10 }] },
  metrics: { roce: (i * 5) % 40, profit3: (i * 3) % 30 - 5, cash: (i * 17) % 150 },
})) as unknown as UniverseRow[];
const rows = Object.fromEntries(entries.map((e, i) => [e.symbol, { gapFromHigh: (i * 19) % 60, r1y: (i * 23) % 120 - 40, spark: [] }]));
const data = { universe, snap: { asOf: NOW, rows }, results: { bySymbol: {}, rows: Object.fromEntries(universe.map((u) => [u.entry.symbol, toScanRow(u, rows[u.entry.symbol] as never, [])])) } } as unknown as ScanData;
const days = Array.from({ length: 200 }, (_, i) => dayOf(NOW - (199 - i) * DAY)), f: Facts = factsOf(data, {}, { days, closes: days.map((_, i) => 25000 + i * 10) }, {});
const one = (s: string[]) => s.map((x) => ({ s: x, w: 1 })), byTrait = (...ids: string[]) => f.s.filter((_, i) => ids.every((t) => has(f, i, t)));

check("a trait here is the same filter in the screener, with the same companies", () => {
  for (const t of TRAITS) {
    const filter = FILTERS.find((x) => x.name === t.k);
    assert.ok(filter ? isActive(filter, t.v) : describe(t.k, t.v), t.id);
    assert.deepEqual(cleanParams({ [t.k]: t.v }, ALL_SECTORS), { [t.k]: t.v }, `${t.id} survives in a link`);
    assert.deepEqual(byTrait(t.id), screen(universe, rows as never, null, { [t.k]: t.v }).map((r) => r.entry.symbol), t.id);
  }
  assert.equal(new Set(TRAITS.map((t) => t.id)).size, TRAITS.length); assert.ok(TRAITS.length < 31, "one bit each");
});
const both = byTrait("debt", "quality");
check("what they share is found, said and counted right", () => {
  const mine = both.slice(0, 8), leans = leansOf(f, one(mine)), taste = tasteOf(leans);
  assert.ok(taste.some((t) => t.id === "debt") && taste.some((t) => t.id === "quality"), taste.map((t) => t.id).join());
  assert.ok(taste.length <= 4); assert.equal(new Set(taste.map((t) => t.group)).size, taste.length, "one of a kind");
  for (const t of taste) { assert.equal(t.n, mine.filter((s) => has(f, placeOf(f, s), t.id)).length); assert.equal(t.of, 8); }
  assert.match(tasteWords(taste), / and /); assert.equal(tasteWords(taste.slice(0, 1)), taste[0].many); assert.equal(tasteWords([]), "");
  const link = screenOf(f, taste), asked = Object.fromEntries(new URL(link.href, "https://x").searchParams);
  assert.equal(screen(universe, rows as never, null, asked).length, link.count, "the count on the button is the count in the screener");
});
check("matches are new to them, in order, and as close as is said", () => {
  const mine = both.slice(0, 6), leans = leansOf(f, one(mine)), taste = tasteOf(leans), list = matchesOf(f, leans, taste, new Set(mine)), near = closeAt(list, taste.length);
  assert.equal(list.length, f.s.length - 6); assert.ok(!list.some((m) => mine.includes(f.s[m.i])));
  for (let i = 1; i < list.length; i++) assert.ok(list[i - 1].n > list[i].n || (list[i - 1].n === list[i].n && list[i - 1].like >= list[i].like));
  for (const m of list) assert.equal(m.n, taste.filter((t) => has(f, m.i, t.id)).length);
  assert.ok(near >= 1 && near <= taste.length && list.filter((m) => m.n >= near).length >= 8);
  const away = outsideOf(f, list, "2026-12-28")!; assert.equal(away.n, Math.min(...list.slice().sort((a, b) => (f.mc[b.i] ?? 0) - (f.mc[a.i] ?? 0)).slice(0, 200).map((m) => m.n)));
  assert.deepEqual(outsideOf(f, list, "2026-12-28"), away, "the same all day");
});
check("little evidence claims nothing", () => {
  assert.deepEqual(leansOf(f, []), []); assert.deepEqual(leansOf(f, one(["NOSUCH"])), []);
  for (const n of [1, 2]) assert.deepEqual(tasteOf(leansOf(f, one(f.s.slice(0, n)))), [], `${n} companies`);
  // A spread like the market's own should rarely look like a taste.
  let loud = 0; for (let k = 0; k < 40; k++) loud += tasteOf(leansOf(f, one(Array.from({ length: 12 }, (_, j) => f.s[(k * 7 + j * 23) % f.s.length])))).length;
  assert.ok(loud / 40 < 1.5, `${loud / 40} traits claimed from an ordinary spread`);
});
check("turning things down, and switching a trait off or on, changes it", () => {
  const mine = both.slice(0, 6), before = leansOf(f, one(mine)), z = (l: typeof before, id: string) => l.find((x) => x.id === id)!.z;
  const after = leansOf(f, one(mine), byTrait("debt").slice(20, 26).map((s) => ({ s, w: 0.6 })));
  assert.ok(z(after, "debt") < z(before, "debt")); 
  assert.ok(!tasteOf(before, [], ["debt"]).some((t) => t.id === "debt")); assert.ok(tasteOf(before, ["income"], []).some((t) => t.id === "income"));
});

check("visits add up, a reload does not, and old interest fades", () => {
  let y: You = noteOpen(NOBODY, "TCS", NOW, { price: 100, q: "2026-06-30" });
  assert.deepEqual(NOBODY.c, {}, "nothing is shared between people");
  y = noteOpen(y, "TCS", NOW + 60_000, { price: 120 }); assert.equal(y.c.TCS.n, 1); assert.equal(y.c.TCS.p0, 100, "the first price is kept");
  y = noteOpen(y, "TCS", NOW + DAY, { price: 130, q: "2026-09-30" }); assert.equal(y.c.TCS.n, 2); assert.equal(y.c.TCS.q, "2026-09-30");
  y = noteTime(y, "TCS", "value", 30); y = noteTime(y, "INFY", "price", 5); assert.equal(y.c.TCS.s, 30); assert.ok(!y.c.INFY); assert.deepEqual(readsMost(y), ["value"]);
  const w = (t: number) => likedOf(y, [], t)[0].w; assert.ok(Math.abs(w(NOW + 46 * DAY) / w(NOW + DAY) - 0.5) < 0.01);
  for (let i = 0; i < 200; i++) y = noteOpen(y, `S${i}`, NOW + 2 * DAY + i, {}); assert.equal(Object.keys(y.c).length, 150); assert.ok(!y.c.TCS, "the oldest makes room");
  const p: You = { ...NOBODY, pick: ["ITC"], no: ["SBIN"], blind: [{ day: "d", won: "TITAN", lost: "IDEA" }] };
  assert.deepEqual(likedOf(p, ["HAL"], NOW).map((x) => x.s).sort(), ["HAL", "ITC", "TITAN"]); assert.deepEqual(againstOf(p).map((x) => x.s), ["SBIN", "IDEA"]); assert.ok(knownTo(p, ["HAL"]).has("SBIN"));
});
check("the move since the first look allows for a split and is set beside the Nifty", () => {
  const s = f.s[5], c = { n: 2, s: 0, t0: NOW - 50 * DAY, at: NOW - DAY, q: "2026-06-30" }, y: You = { ...NOBODY, c: { [s]: { ...c, p0: 210 }, [f.s[6]]: { ...c, p0: 100, t0: NOW }, GONE: { ...c, p0: 5 } } };
  const r = sinceOf({ ...f, splits: { [s]: [[dayOf(NOW - 20 * DAY), 2]] } }, y, (x) => (x === s ? 105 : undefined), NOW);
  assert.equal(r.rows.length, 2); assert.equal(r.rows[0].move, 0); assert.equal(r.rows[1].move, null, "nothing to compare on the first day"); assert.equal(r.rows[0].news, "results");
  assert.ok(Math.abs(r.nifty! - (26990 / 26490 - 1) * 100) < 0.01, String(r.nifty));
});
check("the round is theirs once they come back, in their order", () => {
  let y = NOBODY; assert.ok(roundOf(y.path).every((s) => !s.yours)); assert.equal(roundOf(y.path).length, 4);
  for (const d of [3, 2, 0]) for (const t of ["results", "stock", "mood"] as const) y = noteTool(y, t, NOW - d * DAY);
  y = noteTool(y, "mood", NOW); assert.deepEqual(doneToday(y.path, NOW), ["results", "stock", "mood"]);
  const r = roundOf(y.path); assert.deepEqual(r.slice(0, 2).map((s) => [s.id, s.yours, s.days]), [["results", true, 3], ["mood", true, 3]]);
  assert.equal(new Set(r.map((s) => s.id)).size, 4); assert.deepEqual(doneToday(y.path, NOW + DAY), []);
  assert.equal(nextStop(y.path, "results", NOW), null, "all done today"); assert.equal(nextStop(y.path.slice(0, 2), "results", NOW), "mood"); assert.equal(nextStop(y.path, "world", NOW), null); assert.equal(nextStop(y.path, undefined, NOW), null);
  // 28 December 2026 is a Monday: Friday and Monday are two days in a row.
  const came = (...d: string[]): You["path"] => d.map((x) => [x, ["scans"]]);
  assert.equal(runOfDays(came("2026-12-24", "2026-12-25", "2026-12-28"), NOW), 3); assert.equal(runOfDays(came("2026-12-24", "2026-12-25"), NOW), 2, "today is still open"); assert.equal(runOfDays(came("2026-12-24"), NOW), 0); assert.equal(runOfDays([], NOW), 0);
});
check("ready-made tools use their own companies and lead somewhere", () => {
  const same = f.s.filter((_, i) => f.c[i] === f.c[0]).slice(0, 2), other = f.s.filter((_, i) => f.c[i] !== f.c[0]).slice(0, 3), five = [...same, ...other];
  const c = Object.fromEntries(five.map((s, i) => [s, { n: 5 - i, s: 0, t0: NOW, p0: 1, at: NOW }])), y: You = { ...NOBODY, c, read: { value: 90, shareholding: 200 } };
  assert.deepEqual(mostOpened(y, f), five); assert.deepEqual(figuresFor(y), ["mc", "pe"]); assert.deepEqual(figuresFor(NOBODY), ["pe", "ey"]);
  const ideas = ideasOf(f, y, []); assert.ok(ideas.length >= 3 && ideas.length <= 4); assert.equal(ideas[0].href, `/compare/${encodeURIComponent([...same].sort().join("-vs-"))}`);
  for (const x of ideas) { assert.ok(!/undefined/.test(x.title + x.why + x.href), x.title); assert.ok(x.faces.every((s) => placeOf(f, s) >= 0)); }
  assert.deepEqual(ideasOf(f, NOBODY, []), []);
});
check("in the picture every company has its own place, theirs in the middle", () => {
  for (const [w, h] of [[300, 260], [520, 340]]) {
    const kind = Array.from({ length: 750 }, (_, i) => (i % 60 === 0 ? 0 : i % 20 === 1 ? 1 : 2)), looks = asSeeds(kind, w, h, ["mark", "d1", "soft"]), far = (i: number) => Math.hypot(looks[i].x - w / 2, looks[i].y - h / 2);
    assert.equal(looks.filter(Boolean).length, 750); assert.ok(looks.every((l) => l.x - l.r >= 0 && l.x + l.r <= w && l.y - l.r >= 0 && l.y + l.r <= h));
    const edge = (k: number, pick: (...v: number[]) => number) => pick(...kind.flatMap((x, i) => (x === k ? [far(i)] : []))); assert.ok(edge(0, Math.max) < edge(1, Math.min) && edge(1, Math.max) < edge(2, Math.min));
  }
});
check("a blind pair is a real choice, and the picks are read back right", () => {
  const picks: { won: string; lost: string }[] = [], used = new Set<string>();
  for (let k = 0; k < 20; k++) {
    const p = blindPair(f, k * 997, used); assert.ok(p, `pair ${k}`);
    const better = BLIND.map(({ k: key, up }) => (up ? f[key][p[0]]! > f[key][p[1]]! : f[key][p[0]]! < f[key][p[1]]!)); assert.equal(better.filter(Boolean).length, 2);
    for (const i of p) { assert.ok(!used.has(f.s[i])); used.add(f.s[i]); }
    if (k < 5) picks.push(f.ey[p[0]]! > f.ey[p[1]]! ? { won: f.s[p[0]], lost: f.s[p[1]] } : { won: f.s[p[1]], lost: f.s[p[0]] });
  }
  const said = blindSays(f, picks)!; assert.equal(said.of, 5); assert.equal(said.took[0].n, 5); assert.equal(blindSays(f, []), null);
  if (said.took.some((t) => t.n <= 3)) assert.match(said.text, /^You took .+ every time, and .+\.$/);
});
console.log("made for you: ok");
