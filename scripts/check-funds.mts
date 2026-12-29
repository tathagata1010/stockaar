// Checks the mutual fund figures: how schemes are read and joined, the sums the pages show, and
// that the files that ship with the app agree with AMFI's own returns.
import assert from "node:assert/strict";
import { readPrices } from "../lib/funds/amfi";
import { evenOut, joinFunds, paysOut, slug, thin, tidy } from "../lib/funds/build";
import { getFundBook, getFundFile } from "../lib/funds/data";
import { getFundPrices } from "../lib/funds/prices";
import { KIND, KINDS, kindOf } from "../lib/funds/kinds";
import { asSlim, slimOf, widen } from "../lib/funds/slim";
import type { Fund } from "../lib/funds/types";
import { ahead, costOf, houseOfOwner, isNew, madeBy, onceMade, ownerSlugOf, peersOf, rankOf, regularOnly, seriesOf, sipMade, stretches, trackOf, twoCosts, worstFall, yearsOf, YARDSTICK } from "../lib/funds/view";
import { CALCS } from "../lib/calc";
import { readFileSync } from "node:fs";

let done = 0;
const check = (name: string, work: () => void) => { try { work(); done++; } catch (e) { console.error(`FAILED ${name}`); throw e; } };
const near = (a: number, b: number, by: number, what = "") => assert.ok(Math.abs(a - b) <= by, `${what} ${a} is not within ${by} of ${b}`);

/* ---------- Reading AMFI ---------- */

check("the price list is read by its column names, with the house above each block", () => {
  const rows = readPrices("Scheme Code;ISIN Div Payout/ ISIN Growth;ISIN Div Reinvestment;Scheme Name;Net Asset Value;Date\r\n\r\nOpen Ended Schemes(Equity Scheme - Large Cap Fund)\r\n\r\nSample Mutual Fund\r\n\r\n100001;INF000A01AA1;-;Sample Large Cap Fund - Direct Plan - Growth;1,234.5678;24-Dec-2026\r\n100002;-;-;Sample Large Cap Fund - Regular - IDCW;N.A.;24-Dec-2026\r\n");
  assert.equal(rows.length, 1);
  assert.deepEqual([rows[0].code, rows[0].price, rows[0].day, rows[0].house], ["100001", 1234.5678, "2026-12-24", "Sample Mutual Fund"]);
  assert.deepEqual(readPrices("<html>Sorry</html>"), []);
});
check("plans that pay money out are told from funds with dividend in their name", () => {
  const r = (name: string) => ({ code: "1", name, plan: "", option: "", isin: [], price: 1, day: "", house: "" });
  assert.ok(paysOut(r("Sample Fund - Direct - IDCW Payout")) && paysOut(r("Sample Fund - Bonus Option")));
  assert.ok(!paysOut(r("Sample Dividend Yield Fund - Direct - Growth")) && !paysOut(r("Sample Fund - Growth")));
});
check("schemes go to the right kind", () => {
  const k = (h: string, n = "", b = "") => kindOf(h, n, b);
  assert.equal(k("Large & Mid Cap"), "large-mid-cap"); assert.equal(k("Mid Cap"), "mid-cap"); assert.equal(k("Large Cap"), "large-cap");
  assert.equal(k("Index Funds/ ETFs", "Sample Nifty 50 ETF", "NIFTY 50 TRI"), "etf-shares");
  assert.equal(k("Index Funds/ ETFs", "Sample Nifty 50 Index Fund", "NIFTY 50 TRI"), "index-shares");
  assert.equal(k("Index Funds/ ETFs", "Sample MSCI India ETF", "MSCI India"), "etf-shares");
  assert.equal(k("Index Funds/ ETFs", "Sample Nasdaq 100 ETF", ""), "overseas");
  assert.equal(k("Index Funds/ ETFs", "Sample Nifty PSU Bond Plus SDL 2027 Index Fund", ""), "index-bonds");
});
check("names are tidied and addresses are plain", () => {
  assert.equal(tidy("SAMPLE Nifty 50 ETF (formerly known as Old Name)"), "Sample Nifty 50 ETF");
  assert.equal(tidy("ICICI Prudential Large Cap Fund"), "ICICI Prudential Large Cap Fund");
  assert.equal(slug("Children's Fund & More"), "childrens-fund-and-more");
});
check("a scheme finds its two plans by price and name, and its cost by name", () => {
  const row = (code: string, name: string, price: number) => ({ code, name, plan: "", option: "", isin: [], price, day: "2026-12-24", house: "Sample Mutual Fund" });
  const day = [row("1", "Sample Mid Cap Fund - Direct Plan - Growth", 120.1234), row("2", "Sample Mid Cap Fund - Regular Plan - Growth", 110.5), row("3", "Sample Mid Cap Fund - Direct Plan - IDCW", 40), row("4", "Other Mid Cap Fund - Direct Plan - Growth", 120.12)];
  const { file, left } = joinFunds({ report: [{ heading: "Mid Cap", name: "Sample Mid Cap Fund", against: "NIFTY MIDCAP 150 TRI", risk: "Very High", day: "2026-12-24", direct: 120.1234, regular: 110.5, size: 500, yd: [5, 10, 15, null], yr: [4, 9, 14, null], yb: [6, 11, 12, null] }], onDay: day, codes: day, costs: [{ name: "Sample Mid Cap Fund", day: "2026-12-20", direct: 0.7, regular: 1.7 }], was: null, day: "2026-12-24", builtAt: 0 });
  assert.equal(left.length, 0);
  const f = file.funds[0];
  assert.deepEqual([f.d, f.r, f.k, f.cd, f.cr], ["1", "2", "mid-cap", 0.7, 1.7]);
  // Most days have no new cost sheet, and then every cost we had has to stay, whichever plan it was for.
  const etf = [row("9", "Sample Nifty 50 ETF", 250)], said = { heading: "Index Funds/ ETFs", name: "Sample Nifty 50 ETF", against: "NIFTY 50 TRI", risk: "Very High", day: "2026-12-24", direct: null, regular: 250, size: 900, yd: [null, null, null, null], yr: [5, 9, 12, null], yb: [5, 9, 12, null] } as Parameters<typeof joinFunds>[0]["report"][number];
  const first = joinFunds({ report: [said], onDay: etf, codes: etf, costs: [{ name: "Sample Nifty 50 ETF", day: "2026-12-20", direct: 0.05, regular: null }], was: null, day: "2026-12-24", builtAt: 0 }).file, next = joinFunds({ report: [said], onDay: etf, codes: etf, costs: [], was: first, day: "2026-12-25", builtAt: 1 }).file;
  assert.equal(costOf(first.funds[0]), 0.05); assert.equal(costOf(next.funds[0]), 0.05); assert.equal(next.costsOn, "2026-12-20");
});
check("a unit split is no loss, but a real halving stays", () => {
  assert.deepEqual(evenOut([1000, 1010, 101.5, 102], false).map(Math.round), [100, 101, 102, 102]);
  // Ten for one in a month that rose 14%, as one bank ETF did in February 2021.
  assert.deepEqual(evenOut([300, 34.2], true), [30, 34.2]);
  assert.deepEqual(evenOut([20, 20.2, 10.1], false), [20, 20.2, 10.1]);
  assert.deepEqual(evenOut([20, 20.2, 10.1], true).map((v) => Number(v.toFixed(1))), [10, 10.1, 10.1]);
});
check("old prices are thinned to month-ends, and nothing else is lost", () => {
  const days = ["2024-01-15", "2024-01-31", "2024-02-29", "2026-12-18", "2026-12-23", "2026-12-24"], t = thin({ days, rows: { a: [0, 1, 2, 3, 4, 5, 6], b: [3, 7, 8, 9] } });
  assert.deepEqual(t.days, ["2024-01-31", "2024-02-29", "2026-12-18", "2026-12-24"]);
  assert.deepEqual(t.rows, { a: [0, 2, 3, 4, 6], b: [2, 7, 9] });
});

/* ---------- Sums ---------- */

/** Month-ends from January 2015, rising by a fixed rate. */
const grow = (months: number, rate: number) => { const days = Array.from({ length: months }, (_, i) => new Date(Date.UTC(2015, i + 1, 0)).toISOString().slice(0, 10)); return { days, prices: days.map((_, i) => 10 * (1 + rate) ** (i / 12)) }; };
check("a steady 12% fund gives 12% whichever way it is asked", () => {
  const s = grow(121, 0.12);
  near(onceMade(s, 5)!.worth, 1.12 ** 5, 0.02);
  near(onceMade(s, 10)!.worth, 1.12 ** 10, 0.03);
  const sip = sipMade(s, 5)!, m = 1.12 ** (1 / 12);
  assert.equal(sip.put, 60); near(sip.worth, (m * (m ** 60 - 1)) / (m - 1), 0.001, "sip");
  const r = stretches(s, 3)!; near(r.low, 12, 0.01); near(r.high, 12, 0.01); assert.equal(r.lost, 0);
  assert.equal(worstFall(s), null);
  assert.ok(yearsOf(s).slice(0, -1).every((y) => Math.abs(y.change - 12) < 0.01));
  assert.equal(onceMade(s, 15 as 10), null); assert.equal(sipMade(grow(30, 0.1), 3), null);
});
check("the deepest fall is from a high to the low after it, and says when it was made good", () => {
  const f = worstFall({ days: ["2020-01-31", "2020-02-28", "2020-03-31", "2020-04-30", "2020-05-29"], prices: [100, 120, 60, 90, 121] })!;
  assert.deepEqual([Math.round(f.change), f.from, f.low, f.back], [-50, "2020-02-28", "2020-03-31", "2020-05-29"]);
  assert.equal(worstFall({ days: ["a", "b"], prices: [2, 1] })!.back, null);
});
check("index names written in different ways are one index", () => {
  for (const n of ["NIFTY 200 Momentum 30 TRI", "Nifty200 Momentum 30 Index (TRI)", "Nifty 200 Momentum 30 Total Return Index"]) assert.equal(trackOf(n)!.key, "nifty-200-momentum-30", n);
  assert.equal(trackOf("NIFTY 50 TRI")!.name, "Nifty 50"); assert.equal(trackOf(""), null);
});

/* ---------- The files that ship ---------- */

const file = await getFundFile(), book = await getFundBook(), prices = await getFundPrices(), all = book.funds;
check("every fund is whole, with an address of its own and a kind we know", () => {
  assert.ok(all.length > 1_900, `${all.length} funds`);
  assert.equal(new Set(all.map((f) => f.id)).size, all.length);
  for (const f of all) {
    assert.ok(f.n && f.h && KIND[f.k] && (f.d || f.r) && /^[a-z0-9-]+$/.test(f.id), f.id);
    assert.ok(f.risk >= 0 && f.risk <= 5, `${f.id} risk`);
    const c = costOf(f); assert.ok(c === null || (c >= 0 && c <= (isNew(f) ? 6 : f.d ? 3 : 4)), `${f.id} costs ${c}`);
    assert.ok(!/idcw|formerly|segregated/i.test(f.n), f.n);
  }
  assert.ok(all.filter(regularOnly).length < 5);
  assert.ok(all.filter((f) => costOf(f) === null).length < all.length * 0.05);
  assert.equal(book.kinds.reduce((n, k) => n + k.count, 0), all.length); assert.equal(book.houses.reduce((n, h) => n + h.count, 0), all.length);
});
check("a direct plan costs less than the regular one and made more", () => {
  const two = all.filter(twoCosts); assert.ok(two.length > 1_000);
  const both = all.filter((f) => f.d && f.r && f.yd[2] !== null && f.yr[2] !== null); assert.ok(both.filter((f) => f.yd[2]! >= f.yr[2]! - 0.02).length > both.length * 0.98);
});
check("our prices give the returns AMFI publishes", () => {
  let near5 = 0, of5 = 0;
  for (const f of all) {
    const s = seriesOf(prices, f.id), once = s && onceMade(s, 5), theirs = f.yd[2];
    if (!once || theirs === null) continue;
    const years = (Date.parse(s.days.at(-1)!) - Date.parse(once.from)) / (365.25 * 86_400_000), ours = (once.worth ** (1 / years) - 1) * 100;
    of5++; if (Math.abs(ours - theirs) < 1) near5++;
    assert.ok(Math.abs(ours - theirs) < 2.6, `${f.id}: ours ${ours.toFixed(2)}, theirs ${theirs}`);
  }
  assert.ok(of5 > 850 && near5 / of5 > 0.95, `${near5} of ${of5}`);
});
// The largest real move is a credit fund that got a written-off loan back in March 2022.
check("no price jumps in a way only a mistake could explain", () => {
  for (const f of all) {
    const s = seriesOf(prices, f.id); if (!s) continue;
    for (let i = 1; i < s.prices.length; i++) { const r = s.prices[i] / s.prices[i - 1]; assert.ok(r < 2.4 && r > 0.4, `${f.id} ${s.days[i]} ${r}`); }
  }
});
check("the fund others are set beside has ten years behind it", () => {
  const y = book.byId.get(YARDSTICK)!; assert.ok(y && trackOf(y.b)!.key === "nifty-50" && y.yd[3] !== null && sipMade(seriesOf(prices, y.id)!, 10));
});
check("a fund is ranked only among its own", () => {
  const f = all.find((x) => x.k === "large-cap" && x.yd[2] !== null)!, p = peersOf(f, all)!; assert.ok(p.list.every((x) => x.k === "large-cap"));
  const top = [...p.list].filter((x) => x.yd[2] !== null).sort((a, b) => b.yd[2]! - a.yd[2]!); assert.equal(rankOf(top[0], p.list, 5)!.at, 1); assert.equal(rankOf(top.at(-1)!, p.list, 5)!.of, top.length);
  const i = all.find((x) => x.k === "index-shares" && trackOf(x.b)?.key === "nifty-50")!; assert.ok(peersOf(i, all)!.list.every((x) => trackOf(x.b)?.key === "nifty-50"));
  const five = ahead(all.filter((x) => KIND[x.k].group === "shares"), 5); assert.ok(five.of > 250 && five.ahead > 0 && five.ahead < five.of);
  const made = madeBy(prices, f, p.list).sip[5]; assert.ok(made && made.fund > 30 && made.nifty && made.kind);
});
check("the file browsers get holds the same figures, and is small", () => {
  const slim = slimOf(book), wide = widen(slim); assert.equal(wide.length, all.length); assert.ok(JSON.stringify(slim).length < 260_000);
  wide.forEach((w, i) => { const f = all[i], a = asSlim(f as Fund); assert.equal(w.id, f.id); assert.equal(w.k, f.k); assert.equal(w.h, f.h); assert.equal(w.hs, a.hs); near(w.y[2] ?? 0, f.yd[2] ?? 0, 0.051); });
});
check("links between funds, fund houses, calculators and owners hold", () => {
  for (const want of CALCS.flatMap((c) => c.next.map((n) => n.href)).filter((h) => h.startsWith("/funds/category/"))) assert.ok(book.kinds.some((k) => `/funds/category/${k.id}` === want), want);
  assert.equal(houseOfOwner(book, "parag-parikh-mutual-fund")?.name, "PPFAS"); assert.equal(houseOfOwner(book, "icici-prudential-mutual-fund")?.name, "ICICI Prudential"); assert.equal(ownerSlugOf("sbi"), "sbi-mutual-fund");
  assert.ok(KINDS.every((k) => k.holds && k.name));
});
check("pages say where figures come from and suggest nothing", () => {
  const pages = ["app/(app)/funds/page.tsx", "app/(app)/funds/[id]/page.tsx", "app/(app)/funds/find/page.tsx", "app/(app)/funds/compare/page.tsx", "app/(app)/funds/category/[kind]/page.tsx", "app/(app)/funds/house/[slug]/page.tsx"];
  for (const p of pages) { const s = readFileSync(p, "utf8"); assert.ok(s.includes("<FundNote") && s.includes("<PageFooter"), p); assert.doesNotMatch(s.replace(/not a suggestion/g, ""), /you should (?:buy|sell)|\brecommend|must.have|guaranteed/i, p); }
});
console.log(`Funds: ${done} checks passed, ${all.length} funds for ${file.day}`);
process.exit(0);
