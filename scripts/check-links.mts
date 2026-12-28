// Checks the web of companies behind "Connect the dots": that every link can be shown on file,
// that the shortest way is the shortest, and that each day has a fair pair.
import assert from "node:assert/strict";
import owners from "../lib/owners-seed.json";
import { because, clusterSeats, distances, DOTS_FROM, dotsNo, dotsRun, dotsShare, hubName, hubsOf, indexIn, isDotsDay, pairOn, plain, route, threadDots, type Games, type Web } from "../lib/links";
import { buildWeb } from "../lib/links-data";
import { NSE_SYMBOLS } from "../lib/nse-symbols";
import type { OwnersFile } from "../lib/owners";

const check = (name: string, work: () => void) => { try { work(); } catch (e) { console.error(`FAILED ${name}`); throw e; } };
const web = buildWeb(owners as unknown as OwnersFile, () => ({ mc: null, d: null }), 0), all = hubsOf(web), fair = hubsOf(web, true), at = (s: string) => indexIn(web, s);
const days = Array.from({ length: 120 }, (_, i) => new Date(Date.parse(DOTS_FROM) + i * 86_400_000).toISOString().slice(0, 10));

check("every company is there once, and nearly all are tied to another", () => {
  assert.equal(web.s.length, NSE_SYMBOLS.length); assert.equal(new Set(web.s).size, web.s.length);
  const alone = web.s.filter((_, i) => !all[i].length);
  assert.ok(alone.length <= 15, `alone: ${alone.join(" ")}`);
  assert.ok(JSON.stringify(web).length < 90_000, "the file stays small enough for a phone");
});
check("a hub has two members or more, each once, and an owner a share in each", () => {
  for (const h of web.h) {
    assert.ok(h.m.length >= 2, h.n); assert.equal(new Set(h.m).size, h.m.length, h.n);
    if (h.k === "owner") { assert.equal(h.p?.length, h.m.length); assert.ok(h.p!.every((p) => p > 0 && p <= 100), h.n); }
  }
  assert.equal(new Set(web.h.map((h) => `${h.k}:${hubName(h)}`)).size, web.h.length, "no two hubs share a name");
});
check("funds that hold nearly everything join nobody", () => assert.ok(!web.h.some((h) => /mutual fund|life insurance corp|vanguard|\betf\b|index/i.test(h.n))));
check("owner lines say what the filing says", () => {
  const h = web.h.findIndex((x) => x.k === "owner" && x.n === "Grasim Industries"), held = (owners as unknown as OwnersFile).ULTRACEMCO.holders.filter((o) => /^grasim ind/i.test(o.name)).reduce((s, o) => s + o.pct, 0);
  assert.ok(h >= 0 && held > 50);
  assert.equal(because(web, h, at("GRASIM"), at("ULTRACEMCO")), `Grasim Industries owns ${Math.round(held)}% of UltraTech Cement`);
  assert.equal(because(web, h, at("ULTRACEMCO"), at("GRASIM")), because(web, h, at("GRASIM"), at("ULTRACEMCO")));
});
check("the way found is connected at every step and no longer than the distance", () => {
  for (const hubs of [all, fair]) for (const [a, b] of [["TITAN", "PAYTM"], ["TCS", "ITC"], ["MARUTI", "SBIN"], ["DMART", "RELIANCE"], ["ASIANPAINT", "HAL"]]) {
    const from = at(a), to = at(b), far = distances(web, hubs, to)[from], way = route(web, hubs, from, to)!;
    assert.ok(far > 0, `${a} to ${b}`); assert.equal(way.length, far); assert.equal(way.at(-1)!.to, to);
    assert.equal(distances(web, hubs, from)[to], far, "the same both ways");
    let c = from; for (const s of way) { assert.ok(web.h[s.via].m.includes(c) && web.h[s.via].m.includes(s.to)); c = s.to; }
  }
});
check("each day has a pair of well-known companies three or four links apart", () => {
  const seen = new Set<string>();
  for (const d of days) {
    const p = pairOn(web, fair, d)!;
    assert.ok(p && (p.best === 3 || p.best === 4), d); assert.ok(web.big.includes(p.from) && web.big.includes(p.to));
    assert.deepEqual(pairOn(web, fair, d), p, "a day never changes"); seen.add(`${p.from}-${p.to}`);
    for (const s of route(web, fair, p.from, p.to)!) assert.ok(!web.h[s.via].quiet, "no owner few have heard of");
  }
  assert.ok(seen.size > 110, "hardly ever the same pair twice");
});
check("prices do not change a day's pair", () => {
  const other = buildWeb(owners as unknown as OwnersFile, (s) => ({ mc: s.length * 1e9 + s.charCodeAt(0), d: 1 })), p = pairOn(web, fair, days[3])!, q = pairOn(other, hubsOf(other, true), days[3])!;
  assert.deepEqual([web.s[p.from], web.s[p.to], p.best], [other.s[q.from], other.s[q.to], q.best]);
});
check("days, runs and the shared lines", () => {
  assert.equal(dotsNo(DOTS_FROM), 1); assert.ok(!isDotsDay("2026-12-24", "2027-01-01")); assert.ok(!isDotsDay("2027-01-02", "2027-01-01")); assert.ok(isDotsDay("2027-01-01", "2027-01-01"));
  const g = (done?: "won" | "shown") => ({ path: [{ h: "Tata group", s: "TCS" }, { h: "IT services", s: "INFY" }, { h: "x", s: "ITC" }], hints: 0, best: 3, done }), games: Games = { "2026-12-25": g("won"), "2026-12-26": g("won") };
  assert.equal(dotsRun(games, "2026-12-26"), 2); assert.equal(dotsRun(games, "2026-12-27"), 2, "today is still open"); assert.equal(dotsRun(games, "2026-12-28"), 0);
  const p = pairOn(web, fair, days[0])!, text = dotsShare(web, 1, { ...p, best: 3 }, g("won"), "https://x/dots");
  assert.match(text, /3 links, the fewest possible/); assert.ok(text.includes(plain(web.n[p.from])) && !text.includes("Tata group"), "the way is not given away");
});
check("everything stands inside the stage", () => {
  for (const [w, h] of [[288, 440], [326, 440], [720, 520], [820, 520]]) for (let n = 1; n <= (w < 560 ? 4 : 6); n++) {
    const seats = clusterSeats(n, w, h); assert.equal(seats.length, n);
    for (const s of seats) { assert.ok(s.x >= 52 && s.x <= w - 52, `${w} ${n} ${s.x}`); assert.ok(s.y >= (w < 560 ? 52 : 68) && s.y + (w < 560 ? 98 : 106) <= h + 1, `${w} ${n} ${s.y}`); }
  }
  assert.ok(threadDots({ x: 0, y: 0 }, { x: 200, y: 0 }, 40, 50).length >= 9);
});
console.log("links checks passed");
