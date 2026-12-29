// The sky at the top of the dashboard: where the sun and moon stand, the countdown, and the day in one sentence.
import assert from "node:assert/strict";
import { briefName, clockOf, dayName, flightOf, headlineOf, heightAt, kitesOf, lineOf, litMoon, moonAge, newsOf, peersOf, shapeOf, skyAt, spread, STEPS, stepOf, timeOf, toneAt, whyOf, type DayLine } from "../lib/sky";
import { membersOf } from "../lib/index-members";
import { SYMBOL_META_BY_SYMBOL } from "../lib/nse-symbols";

let n = 0;
const test = (name: string, run: () => void) => { try { run(); n++; } catch (e) { console.error(`Failed: ${name}`); throw e; } };
const at = (t: string) => Date.parse(`${t}+05:30`);
const clock = (t: string) => { const now = at(t); return clockOf(skyAt(now).until - now).map((x) => `${x.n}${x.unit}`).join(" "); };

test("the sun crosses the sky with the market's own hours", () => {
  const open = skyAt(at("2026-12-29T09:15:00")), noon = skyAt(at("2026-12-29T12:22:30")), late = skyAt(at("2026-12-29T15:29:59"));
  assert.deepEqual([open.open, open.sun, open.moon], [true, 0, null]); assert.equal(noon.sun, 0.5); assert.ok(late.sun! > 0.999 && late.sun! < 1); assert.equal(heightAt(0.5), 1); assert.ok(heightAt(1.05) < 0 && heightAt(-0.05) < 0);
});
test("the moon is up whenever it is shut, across nights, weekends and holidays", () => {
  const night = skyAt(at("2026-12-29T00:27:00")); assert.ok(night.moon! > 0.49 && night.moon! < 0.52 && night.sun === null && !night.open);
  const xmas = skyAt(at("2026-12-25T12:00:00")); assert.equal(xmas.says, "The market opens on Monday at 9:15."); assert.ok(xmas.moon! > 0.15 && xmas.moon! < 0.3);
  assert.ok(skyAt(at("2026-12-29T09:14:00")).moon! > 0.99); assert.ok(skyAt(at("2026-12-29T15:31:00")).moon! < 0.01);
});
test("the sun shows just before the open and goes down just after the close", () => {
  assert.equal(skyAt(at("2026-12-29T08:00:00")).sun, null); assert.ok(skyAt(at("2026-12-29T09:00:00")).sun! < 0); assert.ok(skyAt(at("2026-12-29T15:45:00")).sun! > 1); assert.equal(skyAt(at("2026-12-29T16:30:00")).sun, null);
});
test("the countdown is right to the second", () => {
  assert.equal(clock("2026-12-29T00:26:48"), "08h 48m 12s"); assert.equal(clock("2026-12-29T15:29:30"), "00h 00m 30s"); assert.equal(clock("2026-12-26T12:00:00"), "1day 21h 15m 00s"); assert.equal(clock("2026-12-25T09:15:00"), "3days 00h 00m 00s");
});
test("the colour follows the hour in India", () => assert.deepEqual(["04:59", "05:00", "07:00", "16:59", "17:00", "19:00"].map((h) => toneAt(at(`2026-12-29T${h}:00`))), ["night", "dawn", "day", "day", "dusk", "night"]));
test("the moon has its true age", () => {
  // Full on 24 December 2026 and new on 8 January 2027.
  assert.ok(Math.abs(moonAge(Date.parse("2026-12-24T01:28:00Z")) - 0.5) < 0.03); const fresh = moonAge(Date.parse("2027-01-07T20:24:00Z")); assert.ok(Math.min(fresh, 1 - fresh) < 0.03);
  assert.match(litMoon(0.1, 10), /^M0 -10A10 10 0 0 1 0 10A8\.09 10 0 0 0/); assert.match(litMoon(0.65, 10), /^M0 -10A10 10 0 0 0 0 10A5\.88 10 0 0 0/);
});

const day = (before: number, ...p: number[]): DayLine => ({ day: "2026-12-28", before, at: p.map((x, i) => ({ step: (i / (p.length - 1)) * STEPS, p: x })) });
test("a day is told by its turns", () => {
  const told = (p: number[], open = false) => shapeOf(day(100, ...p), open);
  assert.equal(told([99.6, 99.4, 99.8, 100.2, 100.4]), "won back its early loss"); assert.equal(told([99.6, 99.4, 99.8, 100.2, 100.4], true), "has won back its early loss");
  assert.equal(told([100.4, 100.5, 100.1, 99.8, 99.5]), "lost its early gain"); assert.equal(told([100, 100.05, 100.1, 100.05, 100.02]), "hardly moved");
  assert.equal(told([100, 100.3, 100.6, 100.8, 101]), "climbed all day"); assert.equal(told([100, 100.3, 100.6, 100.8, 101], true), "has climbed since the open"); assert.equal(told([100, 99.7, 99.4, 99.2, 99]), "slid all day");
  assert.equal(told([100, 100.5, 101, 100.5, 100.1]), "rose, then slipped"); assert.equal(told([100, 99.5, 99, 99.5, 99.9]), "fell, then recovered some"); assert.equal(told([100, 100.5, 101, 100.2, 99.9]), "rose, then fell");
  assert.equal(told([100.5, 100.9, 100, 99.8, 100.3]), "swung both ways");
});
test("a quiet day is never told as a dramatic one", () => { for (let i = 0; i < 200; i++) { const p = Array.from({ length: 76 }, (_, k) => 100 + Math.sin(i + k / 7) * 0.12); assert.equal(shapeOf(day(100, ...p)), "hardly moved"); } });
test("a day told as climbing or won back ends higher, and the other way round", () => {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5;
  for (let i = 0; i < 4000; i++) {
    let v = 100 + rnd(); const p = Array.from({ length: 76 }, () => (v += rnd() * 0.25)), s = shapeOf(day(100, ...p)), last = p.at(-1)!;
    if (s === "won back its early loss") assert.ok(p[0] < 100 && last > 100); if (s === "lost its early gain") assert.ok(p[0] > 100 && last < 100);
    if (/^climbed|won it all back/.test(s)) assert.ok(last > p[0], s); if (/^slid|gave it all back/.test(s)) assert.ok(last < p[0], s); assert.ok(s.length <= 30, s);
  }
});
test("the headline says when most companies went the other way, and only then", () => {
  const l = day(100, 99.6, 99.4, 99.8, 100.2, 100.4), now = at("2026-12-29T01:00:00"), say = (move: number, up: number, down: number, t = now, open = false) => headlineOf(l, t, move, up, down, open);
  assert.equal(say(0.44, 330, 415), "Yesterday the Nifty won back its early loss, yet most stocks fell"); assert.equal(say(0.44, 520, 225), "Yesterday the Nifty won back its early loss, and most stocks rose too"); assert.equal(say(0.44, 380, 365), "Yesterday the Nifty won back its early loss");
  assert.equal(say(0.44, 330, 415, at("2026-12-28T13:00:00"), true), "So far today the Nifty has won back its early loss, yet most stocks are down"); assert.equal(say(0.44, 330, 415, at("2026-12-28T18:00:00")), "Today the Nifty won back its early loss, yet most stocks fell"); assert.equal(say(0.44, 380, 365, at("2026-12-30T08:00:00")), "On Monday the Nifty won back its early loss");
  assert.equal(headlineOf(null, now, 0.4, 330, 415), "330 of 745 stocks rose"); assert.equal(headlineOf(null, now, null, 0, 0), "");
});
test("a move is told with facts, two at most, and never with a cause", () => {
  const k = { s: "X", n: "X", m: 2.3, peers: "pharma stocks", pm: 0.04, hi: 2.9, lo: 37 };
  assert.equal(whyOf(k), "Other pharma stocks hardly moved, so this rise is its own. 3% below its one-year high."); assert.equal(whyOf({ ...k, pm: 1.2 }), "Other pharma stocks rose too, by 1.2% on average. 3% below its one-year high.");
  assert.equal(whyOf({ ...k, pm: -0.6, hi: 0.4 }), "It is at its highest price in a year. Other pharma stocks fell, so this rise is its own."); assert.equal(whyOf({ ...k, v: 2.4, news: "It reported results on 28 December." }), "It reported results on 28 December. 2.4 times the usual number of shares changed hands.");
  assert.equal(whyOf({ ...k, m: -2, pm: -0.5, hi: 24, lo: 1 }), "It is close to its lowest price in a year. Other pharma stocks fell only 0.5%."); assert.equal(whyOf({ s: "X", n: "X", m: 1 }), "");
  for (const x of [{ ...k, v: 9, news: "It announced a deal on 1 May." }, { ...k, m: -3, pm: 2 }]) assert.doesNotMatch(whyOf(x), /because|due to|after|buy(?!back)|sell/i); assert.equal(peersOf("Other"), undefined);
});
test("news counts only if that day's price could know it, and only if it is news", () => {
  const a = (t: string, kind = "results", text = "Unaudited financial results", symbol = "X") => ({ symbol, kind, text, at: new Date(at(t)).toISOString() }), read = (...x: ReturnType<typeof a>[]) => newsOf(x, "X", "2026-12-28");
  assert.equal(read(a("2026-12-28T11:00:00")), "It reported results on 28 December."); assert.equal(read(a("2026-12-28T15:45:00")), undefined);
  // 28 December is a Monday after a holiday Friday, so everything since Thursday's close counts.
  assert.equal(read(a("2026-12-24T18:00:00", "payout", "Interim dividend of Rs 4")), "It announced a dividend on 24 December."); assert.equal(read(a("2026-12-24T11:00:00")), undefined);
  assert.equal(read(a("2026-12-28T11:00:00", "results", "The Exchange had sought clarification for the quarter ended")), undefined); assert.equal(read(a("2026-12-28T11:00:00", "trouble", "Orders passed")), undefined); assert.equal(read(a("2026-12-28T11:00:00", "deals", "Acquisition", "Y")), undefined);
});
test("the day's own prices make the line, in order and inside the day", () => {
  const t = (h: string) => at(`2026-12-28T${h}:00`), l = lineOf([{ t: at("2026-12-26T15:00:00"), p: 1 }, { t: t("09:15"), p: 25185 }, { t: t("09:20"), p: 25200 }, { t: t("09:20"), p: 25200 }, { t: t("15:30"), p: 25391 }], 25280)!;
  assert.deepEqual([l.day, l.at.map((x) => x.step)], ["2026-12-28", [0, 1, STEPS]]); assert.equal(lineOf([], 1), null); assert.equal(lineOf([{ t: t("09:15"), p: 5 }], 0), null);
  assert.equal(stepOf(t("10:15")), 12); assert.deepEqual([0, 12, 45, STEPS].map(timeOf), ["9:15", "10:15", "1:00", "3:30"]);
  assert.deepEqual(["2026-12-28T20:00:00", "2026-12-29T08:00:00", "2026-12-30T08:00:00"].map((x) => dayName("2026-12-28", at(x))), ["Today", "Yesterday", "Monday"]);
});
test("kites are the ends of the list, and fly in order", () => {
  const all = [3, -2, 0.1, 1, -0.5, 60, 2].map((m, i) => ({ s: String(i), n: "", m })), k = kitesOf(all, 3, 2); assert.deepEqual(k.map((x) => x.m), [-2, -0.5, 1, 2, 3]);
  const f = flightOf(k.map((x) => x.m)); assert.ok(f.every((v, i) => v >= 0 && v <= 1 && (!i || v > f[i - 1]))); assert.equal(flightOf([0, 0.2])[0], 0.5); assert.ok(flightOf([0, 0.2])[1] < 0.6);
});
test("a kite steps aside for the moon, to the side with room, and stays in the picture", () => {
  const hang = (body: number | null) => spread([60, 180, 300].map((x) => ({ x, half: 40, from: 44 })), body, 358);
  assert.deepEqual(hang(null), [60, 180, 300]); assert.deepEqual(hang(120), [56, 184, 300]);
  assert.deepEqual(hang(65), [129, 180, 300]); assert.deepEqual(hang(190), [60, 126, 300]);
  for (let b = 28; b <= 330; b += 3) hang(b).forEach((x) => assert.ok(x >= 44 && x <= 318, `${x} for a moon at ${b}`));
});
test("every name in the Nifty 50 fits on a kite", () => { const names = membersOf("nifty-50").map((s) => briefName(s, SYMBOL_META_BY_SYMBOL[s]?.name ?? s)); assert.ok(names.length >= 50 && names.every((x) => x.length <= 13 && x.length > 1), names.filter((x) => x.length > 13).join()); assert.equal(new Set(names).size, names.length); });
console.log(`Sky: ${n} checks passed`);
process.exit(0);
