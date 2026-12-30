// The turn of the year (lib/new-year.ts): when it shows, how many dots it has and what they say.
//   npx tsx scripts/check-new-year.mts
import assert from "node:assert/strict";
import { asYear, cleanName, closing, marketDays, nameIn, seasonAt, tellDay, yearDays } from "../lib/new-year";
import { spell } from "../lib/dot-type";
import { said } from "../lib/spoken";

const ist = (s: string) => Date.parse(`${s}+05:30`);
// It comes and goes by itself, on India's clock.
assert.equal(seasonAt(ist("2026-12-28T23:59:59")), null);
assert.deepEqual([seasonAt(ist("2026-12-29T00:00:00"))?.year, seasonAt(ist("2026-12-31T23:59:59"))?.over, seasonAt(ist("2027-01-01T00:00:00"))?.over], [2026, false, true]);
assert.equal(seasonAt(ist("2027-01-05T23:59:59"))?.next, 2027);
assert.equal(seasonAt(ist("2027-01-06T00:00:00")), null);
assert.equal(seasonAt(ist("2027-01-20T12:00:00"), 31)?.year, 2026, "a wish can still be opened later in January");
assert.equal(seasonAt(ist("2027-02-01T00:00:00"), 31), null);
assert.equal(seasonAt(ist("2027-12-30T12:00:00"))?.next, 2028, "and again next year");

// The market days of a year: no weekends, no holidays, and nothing claimed for a year without a list.
const d27 = marketDays(2027)!;
assert.ok(d27.length > 240 && d27.length < 256 && d27[0] === "2027-01-01" && !d27.includes("2027-01-26"));
assert.equal(marketDays(2031), null);
// A dot for each day that traded, against the close before it, and the rest of the year after them.
const days = ["2025-12-31", ...marketDays(2026)!.slice(0, -2)], closes = days.map((_, i) => 100 + (i % 2)), y = yearDays(2026, days, closes);
assert.equal(y.done.length, days.length - 1); assert.equal(y.left, 2); assert.deepEqual(y.done[0], ["2026-01-01", 1]); assert.ok(y.known && y.ahead === d27.length);
assert.equal(yearDays(2026, days.slice(60), closes.slice(60)).done.length, 0, "a year is not told by halves");
assert.equal(tellDay(["2026-04-08", 3.8]), "8 April: the Nifty rose 3.8%"); assert.equal(tellDay(["2026-04-09", 0]), "9 April: the Nifty hardly moved");

// Digits: exactly as many dots as asked for, all inside the box, and none on top of another.
for (const text of ["2026", "2027", "2028", "2029"]) for (const [w, h] of [[326, 196], [340, 380], [560, 270], [1100, 300]]) for (const n of [245, 251]) {
  const dots = asYear(text, n, w, h, () => "fg", { sky: 0.36, foot: 30, most: 260 });
  assert.equal(dots.length, n);
  assert.ok(dots.every((l) => l.x - l.r >= -1 && l.x + l.r <= w + 1 && l.y - l.r >= 0 && l.y + l.r <= h - 18), `${text} leaves its box of ${w} by ${h}`);
  assert.ok(Math.min(...dots.map((l) => l.y)) > h * 0.15, `${text} leaves no sky in ${w} by ${h}`);
  let near = 9; dots.forEach((a, i) => { for (let j = i + 1; j < n; j++) near = Math.min(near, Math.hypot(a.x - dots[j].x, a.y - dots[j].y) / a.r); });
  assert.ok(near > 0.9, `${text}: two dots are ${near.toFixed(2)} of a radius apart`);
}

// A name on a wish can be in any script, and can never carry an address or a tag.
assert.equal(cleanName("  प्रिया  शर्मा "), "प्रिया शर्मा"); assert.equal(cleanName("Dr. A. K. O'Neil-Rao"), "Dr. A. K. O'Neil-Rao");
for (const bad of ["<b>x</b>", "http://bad.example/1", "bad.example", "a@b.c", "123"]) assert.ok(!/[<>:/@\d]|\.\S/.test(cleanName(bad)), bad);
assert.ok(cleanName("a".repeat(80)).length <= 24); assert.equal(nameIn("#Rahul%20S"), "Rahul S"); assert.equal(nameIn("#%E0%A4%A"), ""); assert.equal(nameIn(""), "");

// The film's last picture fits its hundred dots and can be said aloud.
const last = closing({ year: 2026, ahead: d27.length });
assert.ok(last.kind === "figure" && spell(last.text)!.cells.length <= 100);
for (const s of [last.says, ...last.note.split(/(?<=\.) /)]) assert.ok(said(s).every((x) => x.length > 0), s);
console.log(`new year ok: ${y.done.length + y.left} market days in 2026, ${d27.length} in 2027`);
