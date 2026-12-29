// The watchlist of somebody without an account, and the voice that tells the stories.
// Run: npx tsx scripts/check-saved.mts
import assert from "node:assert/strict";
import { PLANS } from "../lib/constants";
import { add, drop, lineUp, MOST, noted, parseKept, priced, rowsOf, type Kept } from "../lib/saved";
import type { Facts } from "../lib/taste";
import { bestVoice, type Heard } from "../lib/voice-pick";

const DAY = 86_400_000, now = Date.UTC(2026, 11, 29, 6), one = (s: string, more: Partial<Kept> = {}): Kept => ({ s, x: "NSE", p: 100, at: now - 10 * DAY, ...more });

// --- the list
assert.equal(MOST, PLANS.free.maxWatchlistItems, "signing up never means losing one");
let list: Kept[] = [];
for (let i = 0; i < MOST + 3; i++) list = add(list, one(`S${i}`));
assert.equal(list.length, MOST);
assert.equal(list[0].s, `S${MOST - 1}`, "the newest first");
const two = [one("A"), one("B")];
assert.equal(add(two, one("A")), two, "never twice");
assert.equal(drop(two, "Z"), two);
assert.deepEqual(drop(two, "A").map((k) => k.s), ["B"]);
assert.equal(priced([one("A", { p: null })], "A", 50)[0].p, 50);
assert.equal(priced(two, "A", 50), two, "the first price stays");

// --- whatever a browser hands back
for (const bad of [null, "", "{", "5", "{}", '"x"', "[1,null]", '[{"s":"<b>","at":1}]', '[{"s":"TCS"}]', '[{"s":5,"at":1}]']) assert.deepEqual(parseKept(bad), [], String(bad));
assert.deepEqual(parseKept('[{"s":"M&M","x":"XYZ","p":-4,"at":5,"evil":1},{"s":"M&M","at":6}]'), [{ s: "M&M", x: "NSE", p: null, at: 5 }]);
assert.equal(parseKept(JSON.stringify(Array.from({ length: 40 }, (_, i) => one(`S${i}`)))).length, MOST);

// --- beside today's prices
const f = { at: "2026-12-29", secs: ["IT"], s: ["A", "B"], n: ["Alpha", "Beta"], c: [0, 0], p: [120, 30], d: [1, -2], q: ["2026-09-30", "2026-09-30"], k: ["2026-12-25", null], splits: { B: [["2026-12-24", 5]] } } as unknown as Facts;
const rows = rowsOf([one("A"), one("B"), one("C"), one("A", { s: "A2", at: now - 1000 })], f, () => null, (s) => (s === "C" ? "Gamma" : undefined), now);
assert.equal(Math.round(rows[0].since!), 20);
assert.equal(rows[0].news, "call");
assert.equal(Math.round(rows[1].since!), 50, "a split of five is allowed for: 30 a share is 150 for what cost 100");
assert.deepEqual([rows[2].n, rows[2].price, rows[2].since], ["Gamma", null, null]);
assert.equal(rowsOf([one("A")], f, () => [90, -3] as const, () => undefined, now)[0].price, 90, "a live price comes first");
assert.equal(rowsOf([one("A", { at: now - 3_600_000 })], f, () => null, () => undefined, now)[0].since, null, "not on the day it was saved");
assert.equal(rowsOf([one("A", { q: "2026-06-30" })], f, () => null, () => undefined, now)[0].news, "results");
assert.equal(noted([one("A"), one("Z")], f)[0].q, "2026-09-30");
const known = [one("A", { q: "2026-06-30" })];
assert.equal(noted(known, f), known, "the quarter it had when saved is kept");

// --- everyone on one line
const many = Array.from({ length: 15 }, (_, i) => ({ s: `S${i}`, today: (i - 7) * 0.05 })), { spots, edge } = lineUp([...many, { s: "none", today: null }], 0.1);
assert.equal(spots.length, 15);
assert.equal(edge, 1, "at least one percent each way, so that a quiet day looks quiet");
for (const a of spots) { assert.ok(a.x >= 0.05 - 1e-9 && a.x <= 0.95 + 1e-9); for (const b of spots) if (a !== b && a.up === b.up) assert.ok(Math.abs(a.x - b.x) >= 0.1 - 1e-9, "no two logos touch"); }
assert.equal(lineUp([{ s: "A", today: 7.2 }], 0.1).edge, 8);

// --- the voice: an Indian man where the device has one
const v = (name: string, lang = "en-IN", voiceURI = name): Heard => ({ name, lang, voiceURI, default: false });
const US = v("Google US English", "en-US"), pick = (...all: Heard[]) => bestVoice(all)?.name;
assert.match(pick(US, v("Microsoft Neerja Online (Natural) - English (India)"), v("Microsoft Prabhat Online (Natural) - English (India)"))!, /Prabhat/);
assert.equal(pick(US, v("Veena"), v("Rishi"), v("Samantha (Enhanced)", "en-US")), "Rishi");
assert.equal(pick(v("Rishi"), v("Aman")), "Aman", "the better of two");
assert.match(pick(v("English India A", "en_IN", "en-in-x-ena-network"), v("English India B", "en_IN", "en-in-x-end-local"))!, /B/);
assert.equal(pick(US, v("Microsoft Heera - English (India)"), v("Microsoft Ravi - English (India)")), "Microsoft Ravi - English (India)");
assert.equal(pick(v("Lekha", "hi-IN"), US), "Google US English");
assert.equal(pick(v("Lekha", "hi-IN")), undefined, "no English voice at all");
console.log("saved list and voice checks passed");
