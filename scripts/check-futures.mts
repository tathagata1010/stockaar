// Checks what the futures, funds, watch-list, riddle, year, world and basket pages say, on
// small made-up files with known answers and on the data that ships with the app.
// Run: npx tsx scripts/check-futures.mts
import assert from "node:assert/strict";
import { addContracts, addPeople, betRecord, emptyFutures, moveOf, placed, readContracts, readFunds, readPeople, riseOf } from "../lib/futures";
import { betsSay, betsView, futuresOf, spansOf } from "../lib/futures-view";
import { FLAGS, follow, readWatch } from "../lib/exchange-watch";
import { getFutures, getWatch } from "../lib/futures-days";
import { getIndexFile, getStockDays } from "../lib/market-days";
import { membersOf } from "../lib/index-members";
import { answerOn, cluesOf, compare, isRiddleDay, numberOf, RIDDLE_FROM, runOf, shareText, SKIPPED, stillFit, type Guess, type Known } from "../lib/riddle";
import { yearFilm } from "../lib/year-film";
import { DAY, hoursOf, MARKETS, readWorld } from "../lib/world-hours";
import { basketOf, basketSays, MONEY, worthOf } from "../lib/basket";
import { asLetter, asLists, asRank } from "../lib/dots";
import { NSE_SYMBOLS } from "../lib/nse-symbols";
import { DOTS } from "../lib/story";

let n = 0;
const check = (name: string, run: () => void) => { run(); n++; console.log(`ok  ${name}`); };

/* ---------- Futures ---------- */
const HEAD = "TradDt,FinInstrmTp,TckrSymb,XpryDt,StrkPric,OptnTp,UndrlygPric,OpnIntrst";
const book = (day: string, rows: string[]) => [HEAD, ...rows.map((r) => `${day},${r}`)].join("\n");
check("contracts: every expiry is added up, and the next monthly one is read for options", () => {
  const c = readContracts(book("2026-12-29", ["STF,AAA,2026-12-29,,,100,5000", "STF,AAA,2027-01-27,,,100,7000", "STO,AAA,2026-12-29,90,PE,100,99999", "STO,AAA,2027-01-27,110,CE,100,400", "STO,AAA,2027-01-27,120,CE,100,900", "STO,AAA,2027-01-27,90,PE,100,300", "STO,AAA,2027-01-27,130,PE,100,5000"]))!;
  assert.equal(c.stocks.get("AAA")!.oi, 12000);
  // On the day a contract ends, the month after is the one that says something. Puts far above the price are not a floor.
  assert.deepEqual(c.ranges.AAA, { e: "2027-01-27", pc: 408, hi: 120, lo: 90 });
  assert.equal(readContracts("a,b,c\n1,2,3"), null);
});
check("contracts: a split hides the days before it", () => {
  const f = emptyFutures(), day = (d: string, px: number, oi: number) => addContracts(f, { day: d, stocks: new Map([["AAA", { px, oi }]]), ranges: {}, chains: {} });
  assert.ok(day("2026-01-01", 1000, 5000)); assert.ok(day("2026-01-02", 200, 25000)); assert.ok(!day("2026-01-02", 200, 25000));
  assert.deepEqual(f.oi.AAA, [null, 25]);
  assert.equal(placed(f, 1).length, 0);
});
check("moves: price and open contracts together name the side", () => {
  assert.equal(moveOf(2, 3), "buyers-in"); assert.equal(moveOf(2, -3), "sellers-out"); assert.equal(moveOf(-2, 3), "sellers-in"); assert.equal(moveOf(-2, -3), "buyers-out");
});
check("people: read only for the day asked", () => {
  const t = '"Participant wise Open Interest (no. of contracts) in Equity Derivatives as on Dec 23, 2026"\nClient Type,Future Index Long,Future Index Short\nClient,185377,65988\nDII,60000,40000\nFII,56095,162681\nPro,1,1\nTOTAL,1,1';
  const p = readPeople(t, "2026-12-23")!;
  assert.equal(Math.round(riseOf(p.fii)), 26); assert.equal(Math.round(riseOf(p.client)), 74);
  assert.equal(readPeople(t, "2026-12-22"), null);
  const f = emptyFutures(); addPeople(f, "2026-12-21", p); addPeople(f, "2026-12-23", p);
  assert.equal(f.people.weeks.length, 1); assert.equal(f.people.days.length, 2);
});
check("funds: both sides of the same day, or nothing", () => {
  const row = (category: string, date = "24-Dec-2026") => ({ category, date, buyValue: "10", sellValue: "8" });
  assert.deepEqual(readFunds([row("DII"), row("FII/FPI")]), { day: "2026-12-24", fii: [10, 8], dii: [10, 8] });
  assert.equal(readFunds([row("DII"), row("FII/FPI", "23-Dec-2026")]), null); assert.equal(readFunds("a page"), null);
});
check("record: only weeks with three months after them count", () => {
  const share = Array.from({ length: 60 }, (_, i) => (i % 2 ? 20 : 80)), nifty = Array.from({ length: 60 }, (_, i) => 100 + i), r = betRecord(share, nifty, [0, 30]);
  assert.equal(r.any!.n, 47); assert.equal(r.then!.n, 23); assert.equal(r.any!.up, 100);
});

const file = await getFutures(), index = await getIndexFile(), stocks = await getStockDays(), watch = await getWatch();
check("shipped futures: whole, recent and in step", () => {
  assert.ok(file.days.length > 21 && Object.keys(file.oi).length > 180 && file.people.days.length > 200 && file.people.weeks.length > 400);
  for (const [s, v] of Object.entries(file.oi)) { assert.equal(v.length, file.days.length, s); assert.equal(file.px[s].length, file.days.length, s); }
  for (const list of Object.values(file.people.w)) assert.equal(list.length, file.people.weeks.length);
  assert.ok(file.chains.NIFTY.rows.length > 20 && file.ranges.NIFTY.lo <= file.chains.NIFTY.at && file.ranges.NIFTY.hi >= file.chains.NIFTY.at);
});
check("shipped bets: the sentence and the table agree with the file", () => {
  const v = betsView(file, index), last = file.people.d.fii.at(-1)!;
  assert.equal(v.now, Math.round((last[0] / (last[0] + last[1])) * 100));
  assert.equal(v.record.filter((r) => r.now).length, 1);
  assert.ok(v.record.reduce((a, r) => a + (r.then?.n ?? 0), 0) <= v.any!.n);
  assert.match(betsSay(26, 74), /74 of every 100 index bets on a fall\. Everyone else has 74 on a rise/);
  assert.match(betsSay(60, 62), /both betting on a rise/); assert.match(betsSay(50, 50), /50 of every 100/);
});
check("shipped stocks: each placed once per span, and its card says the same", () => {
  for (const s of spansOf(file)) { assert.ok(s.rows.length > 150, s.id); assert.equal(new Set(s.rows.map((r) => r.s)).size, s.rows.length); }
  const week = spansOf(file).find((s) => s.id === "week")!.rows;
  for (const r of week) { const f = futuresOf(file, r.s); assert.ok(f, r.s); assert.deepEqual(f.week, r); assert.ok(!f.says.includes("undefined") && !f.says.includes("NaN")); }
  assert.equal(futuresOf(file, "NOT-A-STOCK"), null);
});

/* ---------- The exchange's list ---------- */
check("watch list: 100 means not applicable, 0 can be a stage, and dates carry over", () => {
  const head = "Symbol,Series,GSM,Long Term Additional Surveillance Measure (Long Term ASM),Short Term Additional Surveillance Measure (Short Term ASM),ESM,Insolvency Resolution Process (IRP),Default,Total Pledge,Scrip moved out of F and O";
  const a = readWatch(`${head}\nAAA,EQ,100,2,100,100,100,100,100,100\nBBB,EQ,0,100,100,100,100,100,100,100\nCCC,N1,1,1,1,1,1,1,1,1`.replace("Long Term Additional Surveillance Measure (Long Term ASM)", "Long Term ASM").replace("Short Term Additional Surveillance Measure (Short Term ASM)", "Short Term ASM"), "2026-12-01", new Set(["AAA"]))!;
  assert.deepEqual(a.rows, { AAA: [{ f: "asm-long", n: 2, since: "2026-12-01" }] }); assert.deepEqual(a.rest, { BBB: [{ f: "gsm", n: 0, since: "2026-12-01" }] });
  const b = follow(a, { ...a, day: "2026-12-02", rows: { AAA: [{ f: "asm-long", n: 3, since: "2026-12-02" }], DDD: [{ f: "esm", n: 1, since: "2026-12-02" }] } });
  assert.deepEqual(b.rows.AAA, [{ f: "asm-long", n: 3, since: "2026-12-01" }]); assert.equal(b.rows.DDD[0].since, "2026-12-02");
});
check("shipped watch list: covered companies apart from the rest, every mark explained", () => {
  const known = new Set(NSE_SYMBOLS.map((s) => s.symbol));
  assert.ok(Object.keys(watch.rows).length > 5 && Object.keys(watch.rest).length > 100);
  for (const s of Object.keys(watch.rows)) assert.ok(known.has(s), s);
  for (const s of Object.keys(watch.rest)) assert.ok(!known.has(s), s);
  for (const x of [...Object.values(watch.rows), ...Object.values(watch.rest)].flat()) assert.ok(FLAGS[x.f] && x.since >= watch.from && x.since <= watch.day);
});

/* ---------- The daily riddle ---------- */
const pool = membersOf("nifty-100"), dayAt = (i: number) => new Date(Date.parse(RIDDLE_FROM) + i * 86_400_000).toISOString().slice(0, 10);
check("riddle: everyone has a turn before anyone has a second, and a day never changes", () => {
  assert.equal(new Set(pool.map((_, i) => answerOn(dayAt(i), pool))).size, pool.length);
  assert.equal(answerOn(dayAt(40), pool), answerOn(dayAt(40), [...pool].reverse())); assert.equal(numberOf(RIDDLE_FROM), 1);
  assert.ok(!isRiddleDay("2999-01-01") && !isRiddleDay("2020-01-01") && !isRiddleDay("tomorrow"));
});
const known = (s: string, sec: string, mc: number, y: number): Known => ({ s, n: s, sec, mc, y });
check("riddle: the hints narrow the list and never rule out the answer", () => {
  const all = [known("A", "IT", 100, 10), known("B", "IT", 200, 30), known("C", "Banks", 300, -5), known("D", "Banks", 105, 11)], answer = all[1];
  const guess = (g: Known): Guess => ({ s: g.s, n: g.n, sec: g.sec, right: g === answer, ...compare(answer, g) });
  assert.deepEqual(compare(answer, all[0]), { sameSector: true, size: "bigger", year: "better" }); assert.equal(compare(all[0], all[3]).size, "close");
  for (const g of [all[0], all[2], all[3]]) assert.ok(stillFit(all, [guess(g)]).includes(answer));
  assert.deepEqual(stillFit(all, [guess(all[0])]), [answer]); assert.equal(stillFit(all, [SKIPPED]).length, 4);
});
check("riddle: clues and shared text do not name the company", () => {
  const year = { kind: "year", says: "The price rose 5% in a year", note: "", values: [], began: "", marks: [] } as const, split = { kind: "split", says: "x", note: "", parts: [] } as const;
  const clues = cluesOf([year as never, { ...split, says: "money" } as never, { ...split, says: "owners" } as never], { name: "Tata Motors Ltd", sector: "Auto", rank: 22, of: 100, homes: ["Nifty EV"] });
  assert.deepEqual(clues.map((c) => c.kind), ["split", "year", "split", "rank", "letter"]); assert.equal(clues[0].says, "money"); assert.match(clues[3].says, /22nd largest/); assert.match(clues[4].note, /2 words, and the first has 4 letters/);
  assert.ok(!clues.some((c) => `${c.says} ${c.note}`.includes("Tata")));
  assert.ok(!shareText(3, [{ ...SKIPPED, s: "TCS", n: "TCS" }]).includes("TCS"));
});
check("riddle: a run of days counts today only once it is played", () => {
  const win = { g: [{ ...SKIPPED, right: true }] }, lost = { g: Array(6).fill(SKIPPED) };
  assert.equal(runOf({ [dayAt(3)]: win, [dayAt(4)]: win }, dayAt(5)), 2); assert.equal(runOf({ [dayAt(3)]: win, [dayAt(4)]: win, [dayAt(5)]: win }, dayAt(5)), 3);
  assert.equal(runOf({ [dayAt(4)]: win, [dayAt(5)]: lost }, dayAt(5)), 0); assert.equal(runOf({ [dayAt(2)]: win }, dayAt(5)), 0);
});

/* ---------- The year ---------- */
check("year: every picture adds up to the figures in its sentence", () => {
  const film = yearFilm(2026, stocks, index, file);
  if (!film) return console.log("    (the prices held no longer reach January)");
  assert.ok(film.scenes.length >= 6 && film.from < "2026-01-01" && film.to <= "2026-12-31");
  for (const s of film.scenes) {
    assert.ok(!/undefined|NaN|Infinity/.test(JSON.stringify(s)), s.says);
    if (s.kind === "split") assert.equal(s.parts.reduce((a, p) => a + p.n, 0), DOTS, s.says);
    if (s.kind === "list") assert.equal(s.rows.length, 5);
  }
  assert.equal(yearFilm(2019, stocks, index, file), null);
  // The indices arrive hours after the shares. Until they do, everything is told up to the day before.
  const both = Math.min(...[stocks, index].map((f) => Date.parse(f.days.at(-1)!))), until = index.days.findLastIndex((d) => Date.parse(d) <= both), late = yearFilm(2026, stocks, { ...index, days: index.days.slice(0, until) }, file)!;
  assert.equal(late.to, index.days[until - 1]); assert.equal(late.scenes.length, film.scenes.length); assert.equal(late.whole, false);
  assert.equal(late.scenes[0].says, yearFilm(2026, { ...stocks, days: stocks.days.slice(0, stocks.days.indexOf(index.days[until])) }, index, file)!.scenes[0].says);
});

/* ---------- World ---------- */
check("world: hours on India's clock, with summer time where there is any", () => {
  const at = (id: string, t: string) => { const m = MARKETS.find((x) => x.id === id)!, h = hoursOf(m, Date.parse(t)), clock = (v: number) => (v + 180) % DAY; return [clock(h.from), clock(h.to)]; };
  assert.deepEqual(at("india", "2026-12-25"), [555, 930]); assert.deepEqual(at("tokyo", "2026-12-25"), [330, 720]);
  assert.deepEqual(at("newyork", "2026-12-25"), [1200, 150]); assert.deepEqual(at("newyork", "2026-07-01"), [1140, 90]); assert.deepEqual(at("london", "2026-07-01"), [750, 1260]);
  const rows = readWorld([{ symbol: "^NSEI", regularMarketChangePercent: -0.961, regularMarketTime: 1, marketState: "CLOSED" }, { symbol: "^GSPC" }], Date.now());
  assert.equal(rows.length, 1); assert.equal(rows[0].d, -0.96); assert.equal(rows[0].y, null);
});

/* ---------- Basket ---------- */
check("basket: equal money, the same sum in the picture and the sentence", () => {
  const b = basketOf(stocks, index, ["RELIANCE", "TCS", "NOT-A-STOCK"]);
  assert.equal(b.rows.length, 2); assert.equal(b.left.length, 1); assert.equal(Math.round(worthOf(b)[0]), MONEY); assert.equal(b.nifty[0], 1);
  assert.equal(Math.round(worthOf(b).at(-1)!), Math.round(((b.rows[0].v.at(-1)! + b.rows[1].v.at(-1)!) / 2) * MONEY));
  assert.ok(!/undefined|NaN/.test(basketSays(b)));
  assert.ok(!/undefined|NaN/.test(basketSays({ ...b, rows: b.rows.slice(0, 1) })));
});

/* ---------- Pictures ---------- */
check("pictures: every dot stays on its stage", () => {
  const grid = Array.from({ length: 44 }, (_, y) => Array.from({ length: 44 }, (_, x) => x > 14 && x < 30 && y > 4 && y < 38));
  for (const [w, h] of [[318, 290], [360, 250], [700, 340]]) {
    for (const looks of [asRank(100, 7, w, h).looks, asLetter(grid, DOTS, w, h), asLists(Array.from({ length: 5 }, () => ({ n: 40, ink: "up" as const })), w, h)])
      for (const d of looks) assert.ok(d.x - d.r >= -1 && d.x + d.r <= w + 1 && d.y - d.r >= -1 && d.y + d.r <= h + 1, `${w}x${h} ${JSON.stringify(d)}`);
    assert.equal(asLetter(grid, DOTS, w, h).length, DOTS);
  }
});

console.log(`\n${n} checks passed`);
process.exit(0);
