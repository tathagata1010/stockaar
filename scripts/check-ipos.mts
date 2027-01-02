// The IPO corner: prices read as NSE writes them, an issue is open only while bids are taken,
// and every sentence on the page matches the figures beside it.
import assert from "node:assert/strict";
import { refreshIssues, type Get } from "../lib/ipo-data";
import { addDay, addIssues, calledOff, moneyIn, readDetail, readIssue, readPrices, splitsIn, type Issue, type IssueFile } from "../lib/ipos";
import { alikeOf, findIssue, hundredOf, ipoHref, lapsOf, leadOf, nearOf, nth, pagesOf, pile, placeOf, placeSays, scaleOf, standingOf } from "../lib/ipo-page";
import { drawsFrom, LAST, listed, listsOn, luckyOf, nowOf, rowsOf, rushOf, rushSays, stageOf, statusSays, tally, water } from "../lib/ipo-view";
import SEED from "../lib/ipos-seed.json";

let n = 0;
const check = async (name: string, run: () => void | Promise<void>) => { await run(); n++; console.log(`  ok ${name}`); };
const ist = (text: string) => Date.parse(`${text}+05:30`);
console.log("IPO corner");

const line = { company: "Oswal Cables Limited", symbol: "OSWALCABLE", securityType: "Equity", ipoStartDate: "28-DEC-2026", ipoEndDate: "30-DEC-2026", listingDate: "-", priceRange: "Rs.100 to Rs.106", issuePrice: "                 -", issueType: "Fresh Issue" };
await check("a price is read as it is written, and a date stays on its day", () => {
  assert.deepEqual(readIssue(line), { s: "OSWALCABLE", n: "Oswal Cables", b: "main", open: "2026-12-28", close: "2026-12-30", lo: 100, hi: 106 });
  assert.equal(readIssue({ ...line, priceRange: "Rs 12 to Rs.13", issuePrice: " 13.00 " })!.at, 13);
  assert.equal(readIssue({ ...line, priceRange: "Rs.1,020 to Rs.1,075.50" })!.hi, 1075.5);
  // NSE's list of current issues names things differently.
  const now = readIssue({ companyName: "Example Foods Ltd.", symbol: "EXFOOD", series: "SME", issueStartDate: "04-Jan-2027", issueEndDate: "06-Jan-2027", issuePrice: "Rs.77 to Rs.81" })!;
  assert.deepEqual([now.n, now.b, now.open, now.lo, now.hi, now.at], ["Example Foods", "sme", "2027-01-04", 77, 81, undefined]);
});
await check("bonds, trusts and lines without a price are left out", () => {
  for (const wrong of [{ securityType: "DEBT" }, { securityType: "InvIT" }, { priceRange: "-", issuePrice: "-" }, { ipoEndDate: "-" }, { securityType: "SME", symbol: "129DCCL28A" }]) assert.equal(readIssue({ ...line, ...wrong }), null);
});
await check("the money is split between the company and earlier owners, or not shown", () => {
  assert.deepEqual(moneyIn("Fresh issue aggregating up to Rs. 3,000.00 million and Offer for Sale of up to 12,736,000 Equity shares (Anchor portion of 100 shares)", 106), { fresh: 300, sale: 135 });
  assert.deepEqual(moneyIn("Fresh Issue aggregating up to Rs. 500 crore", 100), { fresh: 500 });
  assert.deepEqual(moneyIn("Fresh issue as described in the prospectus and Offer for Sale of up to 1,00,00,000 Equity Shares", 100), {}, "half an answer is no answer");
});
await check("the least one person can ask for", () => {
  const info = (list: [string, string][]) => ({ issueInfo: { dataList: list.map(([title, value]) => ({ title, value })) } });
  assert.equal(readDetail(info([["Bid Lot", "141 Equity Shares and in multiples thereof"]]), 106, "main").lot, 141);
  assert.equal(readDetail(info([["Lot Size", "1600 Equity Shares"]]), 81, "sme").lot, 3200, "two lots on the small board");
});

const issue: Issue = { s: "A", n: "A", b: "main", open: "2026-12-28", close: "2026-12-30", lo: 100, hi: 106 };
await check("open only while bids are taken, and three working days to the first trade", () => {
  assert.deepEqual(["2026-12-28T09:59", "2026-12-28T10:00", "2026-12-30T16:59", "2026-12-30T17:00"].map((t) => stageOf(issue, ist(t))), ["soon", "open", "open", "closed"]);
  assert.equal(stageOf({ ...issue, on: "2027-01-04" }, ist("2027-01-04T12:00")), "listed");
  assert.equal(listsOn(issue), "2027-01-04", "a weekend is not counted");
  assert.equal(listsOn({ ...issue, close: "2027-01-22" }), "2027-01-28", "nor is Republic Day");
});

const HEAD = "SYMBOL, SERIES, DATE1, PREV_CLOSE, OPEN_PRICE, HIGH_PRICE, LOW_PRICE, LAST_PRICE, CLOSE_PRICE", fill = Array.from({ length: 500 }, (_, i) => `X${i}, EQ, 01-Jan-2027, 1, 1, 1, 1, 1, 1`).join("\n");
const csv = (rows: string[]) => `${HEAD}\n${rows.join("\n")}\n${fill}`;
await check("the first day, the last price, and a split undone", () => {
  const file: IssueFile = { builtAt: 0, day: "2026-12-29", list: [structuredClone(issue), { ...structuredClone(issue), s: "OLD" }] };
  addDay(file, "2026-12-30", readPrices(csv(["OLD, EQ, , 90, 91, 0, 0, 0, 92"])));
  assert.deepEqual(file.list.map((i) => i.s), ["A"], "a company that was already trading is not a new listing");
  addDay(file, "2027-01-04", readPrices(csv(["A, EQ, , 106, 120, 0, 0, 0, 130"])));
  assert.deepEqual([file.list[0].on, file.list[0].at, file.list[0].first, file.list[0].now], ["2027-01-04", 106, [120, 130], 130]);
  addDay(file, "2027-01-05", readPrices(csv(["A, EQ, , 130, 27, 0, 0, 0, 28"])), new Map([["A", 0.2]]));
  assert.equal(file.list[0].now, 140, "five shares of ₹28 for one of ₹140");
  addDay(file, "2027-01-05", readPrices(csv(["A, EQ, , 130, 27, 0, 0, 0, 99"])));
  assert.equal(file.list[0].now, 140, "a day is counted once");
  const half = readPrices(csv(["A, EQ, , 28, 14.3, 0, 0, 0, 14"]));
  assert.equal(splitsIn(file, half).get("A"), 0.5); assert.equal(splitsIn(file, readPrices(csv(["A, EQ, , 28, 23, 0, 0, 0, 22"]))).size, 0, "a bad day is not a split");
});
await check("what could not be read is left as it was", async () => {
  const was: IssueFile = { builtAt: 5, day: "2026-12-30", list: [{ ...structuredClone(issue), asked: { all: 2 }, lot: 141 }] }, now = ist("2026-12-31T12:00");
  const none = await refreshIssues(was, async () => { throw new Error("NSE 403"); }, now);
  assert.deepEqual(none.file, was);
  const get: Get = async (url) => (url.includes("past-issues") ? JSON.stringify([line, { ...line, symbol: "A" }]) : url.includes("ipo-") || url.includes("upcoming") || url.includes("Actions") ? "[]" : null);
  const some = await refreshIssues(was, get, now);
  assert.deepEqual([some.file.list.length, some.file.list.find((i) => i.s === "A")!.lot, some.file.builtAt], [2, 141, now]);
  const old = await refreshIssues(was, async (url) => (url.includes("past-issues") ? JSON.stringify([{ ...line, symbol: "OLD", ipoStartDate: "01-DEC-2025", ipoEndDate: "03-DEC-2025" }]) : url.includes(".csv") ? null : "[]"), now);
  assert.deepEqual(old.file.list.map((i) => i.s), ["A"], "an issue from before we began to look is not taken for a new one");
  const late: IssueFile = { builtAt: 0, day: "2027-02-01", list: [structuredClone(issue)] }; addDay(late, "2027-02-02", readPrices(csv(["A, EQ, , 90, 91, 0, 0, 0, 92"]))); assert.equal(late.list[0].on, undefined);
  const again = structuredClone(some.file); addIssues(again, [readIssue(line)!]); assert.equal(again.list.length, 2, "one line for one issue");
});

const seed = SEED as unknown as IssueFile, main = rowsOf(seed, "main"), last = main.slice(0, LAST), at = ist("2026-12-31T12:00");
await check("the file that ships holds a year of listings, none of them absurd", () => {
  assert.equal(last.length, LAST); assert(rowsOf(seed, "sme").length >= 60);
  for (const i of seed.list) { assert(i.lo >= 1 && i.hi >= i.lo && i.hi < 20_000, `${i.s} costs ${i.lo} to ${i.hi}`); if (i.on) assert(i.on > i.close, `${i.s} traded before it closed`); }
  for (const r of main) { assert(r.one > -60 && r.one < 150, `${r.s} ${r.one}% on day one`); assert(r.to > -98 && r.to < 900, `${r.s} ${r.to}% now`); if (r.lot) assert(r.lot * r.at > 9_000 && r.lot * r.at < 16_000, `one lot of ${r.s} costs ${r.lot * r.at}`); }
  assert(main.filter((r) => r.all).length > main.length * 0.8, "most say how often they were asked for");
});
await check("the headline counts the dots", () => {
  const t = tally(last), rows = [...last].reverse(), one = water(rows, "one", 340, 290), to = water(rows, "to", 340, 290);
  assert.equal(one.looks.filter((l) => l.c === "up").length, t.one); assert.equal(to.looks.filter((l) => l.c === "up").length, t.now);
  assert.equal(one.line, to.line, "the waterline stays where it is");
  const newest = new Date(rows.at(-1)!.on).toLocaleDateString("en-IN", { month: "short", timeZone: "UTC" });
  for (const w of [260, 324, 340, 520, 600, 671, 760, 1100]) { const m = water(rows, "to", w, 290).months; assert.equal(m.at(-1)!.label, newest, `the newest month is named at ${w} px`); m.slice(1).forEach((x, i) => assert(x.x - m[i].x > 44, "no two names touch")); }
  for (const p of [one, to]) p.looks.forEach((l, i) => { const v = rows[i][p === one ? "one" : "to"]; assert(l.x > 0 && l.x < 340 && l.y > 0 && l.y < 290 - 20); if (Math.abs(v) > 0.5) assert.equal(l.y < p.line, v > 0, `${rows[i].s} is on its side of the water`); });
});
await check("what is said about each one is true of it", () => {
  assert.equal(last.filter((r) => r.says.startsWith("The best of")).length, 1); assert.equal(last.filter((r) => r.says.startsWith("The hardest fall")).length, 1);
  for (const r of main) {
    assert(r.says.length > 15 && r.says.length <= 96, `${r.s}: ${r.says}`);
    if (/below the price|still down/.test(r.says)) assert(r.to < 0, r.s); if (/Those who held on|doubled|tripled/.test(r.says)) assert(r.to > 0, r.s);
    assert(!/\b(buy|sell|avoid|recommend|target)\b/i.test(r.says), r.says);
  }
  assert(new Set(main.map((r) => r.says.replace(/[\d,.]+/g, ""))).size >= 8, "not one sentence for all of them");
});
await check("the groups add up, and the odds are odds", () => {
  const groups = rushOf(main); assert(groups.length >= 2 && groups.reduce((a, g) => a + g.n, 0) <= main.length); assert(rushSays(groups).length > 30);
  assert.deepEqual([0.4, 1, 2, 7.84, 500].map((t) => luckyOf(t)), [100, 100, 50, 13, 1]);
  assert(drawsFrom(seed, at).every((d) => d.times > 0));
});
await check("the top line and the cards agree about today", () => {
  const cards = nowOf(seed, at); assert(cards.length >= 4 && cards.length <= 8);
  const file: IssueFile = { builtAt: 0, day: "2026-12-30", list: [issue, { ...issue, s: "B", open: "2027-01-05", close: "2027-01-07" }] };
  assert.equal(statusSays(file, ist("2026-12-29T12:00")), "One IPO is open now. One more opens from Tuesday 5 January.");
  assert.equal(statusSays(file, at), "No IPO is open right now. One is waiting to list, the first around Monday 4 January. One more opens from Tuesday 5 January.");
});
await check("every issue has one page of its own, found by its name or its letters", () => {
  const pages = pagesOf(seed), hrefs = pages.map(ipoHref);
  assert.equal(new Set(hrefs).size, hrefs.length, "no two share an address"); assert(hrefs.every((h) => /^\/ipos\/[a-z0-9-]{2,}$/.test(h)));
  for (const i of pages) assert.equal(findIssue(seed, ipoHref(i).slice(6)), i);
  assert.equal(findIssue(seed, pages[0].s.toUpperCase())?.s, pages[0].s); assert.equal(findIssue(seed, "no-such-company"), undefined);
  assert(calledOff({ n: "Example Foods - Issue Withdrawn" }) && !calledOff({ n: "Withdrawn Steel" }));
  const off: IssueFile = { builtAt: 0, day: "2026-12-30", list: [issue, { ...issue, s: "B", n: "B Foods - Issue Withdrawn" }, { ...issue, s: "C", n: "C Steel (Withdrawal option)", on: "2026-12-30", at: 106, first: [110, 111], now: 111 }] };
  assert.deepEqual(pagesOf(off).map((i) => i.s), ["A"]); assert.equal(rowsOf(off, "main").length, 0, "and it is not counted among the listings");
});
await check("what stands at the top of a page is where the issue stands", () => {
  const says = (t: string, more: Partial<Issue> = {}) => leadOf({ ...issue, ...more }, undefined, ist(t));
  assert.equal(says("2026-12-27T12:00"), "Bids open at 10 in the morning on Monday 28 December.");
  assert.match(says("2026-12-29T12:00", { asked: { all: 2.4 } }), /^Open for bids until 5 in the evening on Wednesday 30 December\. Asked for 2\.4 times over so far\.$/);
  assert.match(says("2026-12-31T12:00"), /should start trading around Monday 4 January/); assert.match(says("2027-01-06T12:00"), /any day now/);
  assert.equal(standingOf(issue, ist("2027-01-08T12:00")), "closed"); assert.equal(standingOf(issue, ist("2027-01-12T12:00")), "away"); assert.match(says("2027-01-12T12:00"), /no trading in it since/);
});
await check("a hundred rupees, dot by dot", () => {
  const listing = { ...issue, on: "2026-12-30", at: 100, first: [107, 99] as [number, number], now: 96 }, laps = lapsOf(listing, "2027-01-01");
  assert.deepEqual(laps.map((l) => hundredOf(l.each, 100)), [100, 107, 99, 96]); assert.equal(lapsOf(listing, "2026-12-30").length, 3, "no 'now' on the first day");
  for (const r of pagesOf(seed).filter(listed)) {
    const sums = lapsOf(r, seed.day).map((l) => hundredOf(l.each, r.at)), scale = scaleOf(sums);
    for (const h of sums) for (const [w, tall] of [[280, 200], [560, 240]]) {
      const { looks, ground } = pile(h, scale, w, tall), seen = looks.filter((l) => l.a !== 0), count = (c: string) => seen.filter((l) => l.c === c).length;
      assert.equal(looks.length, scale.dots, "the same dots at every stop, so that each can move");
      assert.equal(count("d1") + count("down"), Math.round(100 / scale.unit), `${r.s}: what was paid is all there`); assert.equal(count("up"), Math.max(0, Math.round(h / scale.unit) - Math.round(100 / scale.unit)));
      for (const l of seen) { assert(l.x > 0 && l.x < w && l.y > 0 && l.y < tall, `${r.s} ${h}: a dot outside`); assert.equal(l.y > ground, l.c === "down", "only what was lost is under the ground"); }
    }
  }
});
await check("its place among the others, and the ones like it", () => {
  for (const r of main) { const p = placeOf(main, r.slug)!; assert(p.one >= 1 && p.one <= p.of && p.now >= 1 && p.now <= p.of); const near = nearOf(main, r); assert(near.length === 6 && !near.some((x) => x.slug === r.slug)); }
  const same = main.slice(0, 12).map((r) => ({ ...r, one: 5, to: 5 })); assert.deepEqual(placeOf(same, same[7].slug), { of: 12, one: 1, now: 1 }, "equals share the better place"); assert.equal(placeOf(main.slice(0, 5), main[0].slug), null);
  assert.equal(placeSays({ one: 3, now: 1 }), "3rd on its first day, 1st now: it gained on the others"); assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 102, 113].map(nth), ["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "102nd", "113th"]);
  for (const r of main) { const like = alikeOf(main, r.all, r.slug); if (like) assert(like.n >= 5 && like.one <= like.n && like.now <= like.n && like.n < main.length); }
  assert.equal(alikeOf(main, undefined, "x"), null);
});
console.log(`${n} IPO checks passed`);
process.exit(0);
