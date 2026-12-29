// Checks the part that learns: that it follows what someone does, forgets what they stopped
// doing, keeps trying new things, obeys what they said, and does nothing when switched off.
import assert from "node:assert/strict";
import { judged, nextCard, NO_LEAN, HAND, type Card } from "../lib/deck";
import { sums } from "../lib/deck-data";
import { FEATURES, NEXT, type FeatureId } from "../lib/journeys";
import { COUNTS, dayOf, dice, draw, ENOUGH, habitsOf, ignored, knownInAll, liking, mixOf, momentOf, moved, NEW, note, ordered, usuallyNext, type Learnt } from "../lib/learner";
import { stepsFor } from "../lib/steps";

let n = 0;
const test = (name: string, work: () => void) => { try { work(); n++; } catch (e) { console.error(`FAILED ${name}`); throw e; } };
const DAY = 86_400_000, ist = (s: string) => Date.parse(`${s}+05:30`), EVENING = ist("2026-12-29T20:00:00"), MORNING = ist("2026-12-29T08:00:00");
const IDS = FEATURES.map((f) => f.id);
const many = (l: Learnt, times: number, id: FeatureId, by: number, at: number) => { for (let i = 0; i < times; i++) l = note(l, id, by, at); return l; };

test("the day is cut where the market opens and closes, in Indian time", () => {
  assert.deepEqual(["2026-12-29T08:00:00", "2026-12-29T09:14:00", "2026-12-29T09:15:00", "2026-12-29T15:29:00", "2026-12-29T15:30:00", "2026-12-29T23:59:00", "2026-12-30T01:00:00", "2026-12-27T11:00:00"].map((t) => momentOf(ist(t))), [0, 0, 1, 1, 2, 2, 2, 3]);
  assert.equal(dayOf(ist("2026-12-29T00:10:00")), "2026-12-29");
});
test("what is opened rises, what is passed over falls, and both fade", () => {
  const l = many(many(NEW, 6, "funds", COUNTS.opened, EVENING), 6, "world", COUNTS.skipped, EVENING);
  assert.ok(liking(l, "funds", EVENING) > 0.7 && liking(l, "world", EVENING) < 0.2);
  assert.ok(Math.abs(liking(l, "scans", EVENING) - 0.4) < 1e-9, "nothing known is a little under even");
  const later = EVENING + 84 * DAY;
  assert.ok(liking(l, "funds", later) < 0.55 && liking(l, "world", later) > 0.3, "a habit dropped for three months is nearly gone");
});
test("the time of day matters", () => {
  let l = many(NEW, 5, "world", COUNTS.opened, MORNING); l = many(l, 5, "results", COUNTS.opened, EVENING);
  assert.ok(liking(l, "world", MORNING) > liking(l, "results", MORNING) && liking(l, "results", EVENING) > liking(l, "world", EVENING));
  assert.deepEqual(habitsOf(l, EVENING).map((h) => [h.moment, h.id]), [[0, "world"], [2, "results"]]);
  assert.equal(ordered(["world", "results"], l, MORNING)[0], "world"); assert.equal(ordered(["results", "world"], l, EVENING)[0], "results");
});
test("a page keeps its order until enough is known, and does not reshuffle while it is read", () => {
  assert.deepEqual(ordered(IDS, NEW, EVENING), IDS);
  const l = many(NEW, 12, "funds", COUNTS.opened, EVENING); assert.ok(knownInAll(l, EVENING) > ENOUGH);
  const once = ordered(IDS, l, EVENING, "x"); assert.deepEqual(once, ordered(IDS, l, EVENING + 20 * 60_000, "x")); assert.equal(once.length, IDS.length); assert.equal(new Set(once).size, IDS.length);
  assert.ok(once.indexOf("funds") < 3);
});
test("something unknown still gets a turn, and a favourite gets most of them", () => {
  const l = many(many(NEW, 5, "funds", 1, EVENING), 5, "world", -1, EVENING), roll = dice("a"), won: Record<string, number> = { funds: 0, scans: 0, world: 0 };
  for (let i = 0; i < 2000; i++) { const d = (["funds", "scans", "world"] as const).map((id) => [id, draw(l, id, EVENING, roll)] as const).sort((a, b) => b[1] - a[1])[0][0]; won[d]++; }
  assert.ok(won.funds > 1500 && won.scans > 60 && won.world < won.scans, JSON.stringify(won));
});
test("draws are fair: their mean is what is believed", () => {
  const l = many(many(NEW, 4, "funds", 1, EVENING), 3, "funds", -1, EVENING), roll = dice("fair");
  let sum = 0; for (let i = 0; i < 20_000; i++) { const d = draw(l, "funds", EVENING, roll); assert.ok(d > 0 && d < 1); sum += d; }
  assert.ok(Math.abs(sum / 20_000 - liking(l, "funds", EVENING)) < 0.01);
});
test("where someone goes next is learnt from sittings, not from days apart", () => {
  let l = NEW, t = EVENING; for (let i = 0; i < 3; i++) { l = moved(l, "results", t); l = moved(l, "concalls", t + 60_000); t += DAY; }
  assert.equal(usuallyNext(l, "results"), "concalls"); assert.equal(usuallyNext(l, "concalls"), null, "a day later is another sitting"); assert.equal(usuallyNext(l, "results", ["concalls"]), null);
  for (let i = 0; i < 6; i++) { l = moved(l, "results", t); l = moved(l, "funds", t + 60_000); t += DAY; }
  assert.equal(usuallyNext(l, "results"), "funds", "a new habit overtakes the old one");
  assert.equal(usuallyNext(moved(moved(NEW, "results", EVENING), "funds", EVENING + 1), "results"), null, "once is not a habit");
});
test("their own word beats anything counted", () => {
  const l: Learnt = { ...many(NEW, 20, "funds", 1, EVENING), say: { funds: -1, world: 1 } };
  assert.equal(liking(l, "funds", EVENING), 0); assert.ok(liking(l, "world", EVENING) > 0.75); assert.ok(ignored(l, "funds", EVENING)); assert.equal(ordered(IDS, l, EVENING).at(-1), "funds");
});
test("switched off, nothing is counted and nothing moves", () => {
  const off: Learnt = { ...many(NEW, 20, "funds", 1, EVENING), on: false };
  assert.equal(note(off, "world", 1, EVENING), off); assert.equal(moved(off, "world", EVENING), off); assert.deepEqual(ordered(IDS, off, EVENING), IDS); assert.equal(usuallyNext(off, "funds"), null);
});
test("the three steps change one place at a time", () => {
  const usual = NEXT.results, why = (id: string) => `about ${id}`, ask = (l: Learnt | null, round: FeatureId | null = null) => stepsFor(usual, { here: "results", round, learnt: l, now: EVENING, all: IDS, why });
  assert.deepEqual(ask(null).map((s) => s.to), usual.map((s) => s.to)); assert.deepEqual(ask(NEW).map((s) => s.to), usual.map((s) => s.to));
  assert.equal(ask(NEW, "funds")[0].to, "funds"); assert.equal(ask(NEW, "funds").length, usual.length);
  const tired = many(many(NEW, 12, usual[1].to, COUNTS.passedBy, EVENING), 6, "materials", COUNTS.opened, EVENING), s = ask(tired);
  assert.deepEqual([s[0].to, s[1].to, s[1].mark, s[2].to], [usual[0].to, "materials", "Picked for you", usual[2].to]);
  let l = NEW; for (let i = 0; i < 3; i++) { l = moved(l, "results", EVENING + i * DAY); l = moved(l, "volume", EVENING + i * DAY + 1000); }
  const h = ask(l); assert.equal(h[0].to, "volume"); assert.equal(h[0].mark, "Where you usually go next"); assert.equal(new Set(h.map((x) => x.to)).size, usual.length);
});

// A made-up pool: twelve tools, ten cards each.
const TOOLS: FeatureId[] = ["market", "results", "calculators", "funds", "investors", "concalls", "flows", "materials", "world", "volume", "scans", "mood"];
const pool: Card[] = TOOLS.flatMap((to) => Array.from({ length: 10 }, (_, i): Card => ({ id: `${to}${i}`, to, ask: "", says: "", href: "/", open: "", s: to === "results" ? [`S${i}`] : undefined, play: i % 3 ? { kind: "share", of: 100, truth: 50, yes: "", no: "" } : i % 2 ? { kind: "read" } : { kind: "pick", options: ["a", "b"], right: 0, bars: [] } })));
const deal = (l: Learnt, size: number, lean = NO_LEAN, now = EVENING) => { const shown: string[] = [], out = []; for (let i = 0; i < size; i++) { const d = nextCard(pool, l, lean, shown, now); if (!d) break; shown.push(d.card.id); out.push(d); } return out; };

test("a first hand is varied and opens with something to guess", () => {
  const h = deal(NEW, HAND); assert.equal(h.length, HAND); assert.equal(new Set(h.map((d) => d.card.to)).size, HAND); assert.notEqual(h[0].card.play.kind, "read"); assert.ok(h.every((d) => d.why === null)); assert.equal(new Set(h.map((d) => d.card.id)).size, HAND);
});
test("a hand leans to what is liked, and always reaches for one thing new", () => {
  const l = many(many(NEW, 8, "funds", 1, EVENING), 8, "world", -1, EVENING); let funds = 0, world = 0;
  for (let d = 0; d < 40; d++) { const h = deal(l, HAND, NO_LEAN, EVENING + d * DAY / 24 / 60); funds += h.filter((x) => x.card.to === "funds").length; world += h.filter((x) => x.card.to === "world").length; assert.equal(h[3].why, "Something new for you"); assert.ok(h.every((x, i) => !i || !(x.card.to === "funds" && h[i - 1].card.to === "funds" && h[i - 2]?.card.to === "funds"))); }
  assert.ok(funds >= 60 && world <= 12, `${funds} funds, ${world} world in 40 hands`);
});
test("a topic turned down goes at once, and companies they know come first", () => {
  assert.ok(deal({ ...NEW, say: { funds: -1 } }, 40).every((d) => d.card.to !== "funds"));
  const h = deal(many(NEW, 3, "results", 1, EVENING), HAND, { s: new Map([["S7", 3]]), sec: new Map(), name: () => "Titan" });
  const own = h.find((d) => d.card.id === "results7"); assert.equal(own?.why, "You have looked at Titan");
});
test("no card comes twice until the pool runs out", () => {
  const met = pool.slice(0, 100).map((c) => c.id), h = deal({ ...NEW, met }, 20); assert.ok(h.every((d) => !met.includes(d.card.id))); assert.ok(nextCard(pool, { ...NEW, met: pool.map((c) => c.id) }, NO_LEAN, [], EVENING)); assert.equal(nextCard([], NEW, NO_LEAN, [], EVENING), null);
});
test("guesses are judged by how near they came", () => {
  const s = { kind: "share", of: 100, truth: 71, yes: "", no: "" } as const;
  assert.deepEqual([71, 68, 62, 40, 90].map((g) => judged(s, g)!.says), ["Exactly right", "Very close", "Close", "More than you thought", "Fewer than you thought"]);
  assert.equal(judged({ kind: "read" }, 0), null);
});
test("the sums on the cards agree with themselves", () => {
  const by = new Map(sums().map((c) => [c.id, c])), truth = (id: string) => { const p = by.get(id)!.play; return p.kind === "share" ? p.truth : p.kind === "pick" ? p.right : null; };
  assert.deepEqual(["calc:loan", "calc:sip", "calc:inflation", "calc:fees", "calc:climb", "calc:early", "calc:fd", "calc:double"].map(truth), [52, 76, 42, 24, 1, 1, 1, 0]);
});
test("the mix is a hundred dots, and names only what someone leans to", () => {
  const m = mixOf(IDS, many(NEW, 10, "funds", 1, EVENING), EVENING); assert.deepEqual(m.top.map((x) => x.id), ["funds"]); assert.equal(m.top[0].n + m.rest, 100); assert.ok(m.top[0].n > 15); assert.deepEqual(mixOf(IDS, NEW, EVENING), { top: [], rest: 100 });
});
console.log(`Learning: ${n} checks passed`);
process.exit(0);
