// Broker files, splits, returns and what is said about them. No network.
import assert from "node:assert/strict";
import { NIFTY_SECTOR_WEIGHTS } from "../lib/doctor/nifty-sector-weights";
import { brief } from "../lib/holdings/pictures";
import { ALL_SECTORS } from "../lib/nse-symbols";
import { deflateRawSync } from "node:zlib";
import { addRead, dayIn, finderFor, numberIn, readPasted, readSheets } from "../lib/holdings/read";
import { openFile, readText, type Sheet } from "../lib/holdings/sheets";
import { NOTHING, type Book, type Saved } from "../lib/holdings/types";
import { niftyOn, workOut, yearlyRate } from "../lib/holdings/work";
import { addActions, addSplits, dividendIn, grownBy, type PayoutFile } from "../lib/payouts";
import knownAs from "../lib/known-as-seed.json";
import payoutsSeed from "../lib/payouts-seed.json";
import { NSE_SYMBOLS } from "../lib/nse-symbols";

// ---- NSE's list of corporate actions
assert.equal(dividendIn("Annual General Meeting/Dividend - Rs 5.50 Per Share"), 5.5);
assert.equal(dividendIn("Interim Dividend - Re 1 Per Share"), 1);
assert.equal(dividendIn("Interim Dividend - Rs 8 Per Share/Special Dividend - Rs 67 Per Share"), 75);
assert.equal(dividendIn("Annual General Meeting/Dividend - Rs 2/- Per Share"), 2);
assert.equal(dividendIn("Dividend - Rs 5 Per Sh"), 5);
assert.equal(dividendIn("Face Value Split (Sub-Division) - From Rs 10/- Per Share To Rs 2/- Per Share"), null);
assert.equal(dividendIn("Rights 1:5 @ Premium Rs 100/-"), null);
const empty: PayoutFile = { to: "", rows: {} }, same = (s: string) => s;
const notice = (symbol: string, exDate: string, subject: string) => ({ symbol, exDate, subject });
// A split and a bonus on one day multiply, whether NSE lists them on one line or two.
const baj = addActions(empty, [notice("BAJ", "08-Sep-2016", "Bonus 1:1/Face Value Split (Sub-Division) - From Rs 10/- Per Share To Rs 2/- Per Share"), notice("BAJ", "16-Jun-2025", "Bonus 4:1"), notice("BAJ", "16-Jun-2025", "Face Value Split (Sub-Division) - From Rs 2/- Per Share To Re 1/- Per Share"), notice("BAJ", "16-Jun-2025", "Bonus 4:1"), notice("BAJ", "09-May-2025", "Dividend - Rs 12 Per Share"), notice("BAJ", "14-Oct-2025", "Demerger")], same, "2025-12-01");
assert.deepEqual(baj.rows.BAJ, { s: [["2016-09-08", 10], ["2025-06-16", 10]], d: [["2025-05-09", 12]], x: ["2025-10-14"] });
assert.deepEqual([grownBy(baj.rows.BAJ, "2016-09-07"), grownBy(baj.rows.BAJ, "2016-09-08"), grownBy(baj.rows.BAJ, "2025-06-16"), grownBy(undefined, "2020-01-01")], [100, 10, 1, 1]);
// Reading the same days again changes nothing.
assert.deepEqual(addActions(baj, [notice("BAJ", "16-Jun-2025", "Bonus 4:1"), notice("BAJ", "09-May-2025", "Dividend - Rs 12 Per Share")], same, "2025-12-02").rows.BAJ, baj.rows.BAJ);
assert.deepEqual(addSplits(empty, "2026-01-14", new Map([["KOTAK", 0.2]])).rows.KOTAK.s, [["2026-01-14", 5]]);
// The file that ships.
const pay = payoutsSeed as unknown as PayoutFile;
assert.deepEqual(pay.rows.BAJFINANCE.s, [["2016-09-08", 10], ["2025-06-16", 10]]);
assert.deepEqual(pay.rows.RELIANCE.s, [["2017-09-07", 2], ["2024-10-28", 2]]);
assert(Object.keys(pay.rows).length > 600);
for (const [s, r] of Object.entries(pay.rows)) {
  for (const list of [r.s ?? [], r.d ?? []]) assert(list.every(([d, v], i) => /^\d{4}-\d\d-\d\d$/.test(d) && v > 0 && (i === 0 || d > list[i - 1][0])), s);
  assert((r.s ?? []).every(([, t]) => t > 0.01 && t <= 100), `${s} ${JSON.stringify(r.s)}`);
}
const was = knownAs.was as Record<string, string>, codes = knownAs.isin as Record<string, string>, ours = new Set(NSE_SYMBOLS.map((s) => s.symbol));
assert.deepEqual([was.ZOMATO, was.TATAMOTORS, was.TELCO], ["ETERNAL", "TMPV", "TMPV"]);
assert(NSE_SYMBOLS.filter((s) => Object.values(codes).includes(s.symbol)).length > NSE_SYMBOLS.length * 0.98);
assert(Object.keys(was).every((s) => !ours.has(s)));

// ---- Dates and numbers as brokers write them
assert.deepEqual(["2024-03-15", "15-03-2024", "15/03/2024 10:22:31", "15-Mar-2024", "15 Mar 2024", "15 March, 2024", "15/03/24", "2024-03-15T09:20:11", "03/15/2024", "Mar 15, 2024", "45366", "45366.4", "15-MAR-24"].map(dayIn), Array(13).fill("2024-03-15"));
assert.deepEqual(["", "abc", "31-02-2024", "99", "2024"].map(dayIn), [null, null, null, null, null]);
assert.deepEqual(["1,23,456.50", "₹ 2,400", "(150)", "Rs. 12", "-5", "5-"].map(numberIn), [123456.5, 2400, -150, 12, -5, -5]);
assert(["", "-", "abc", "1/2", undefined].every((x) => Number.isNaN(numberIn(x))));

// ---- A small book to match against
const book: Book = {
  at: "2026-12-24",
  stocks: {
    RELIANCE: { n: "Reliance Industries", c: "Energy", p: 1500, d: 1, y: 10, e: 5 }, INFY: { n: "Infosys", c: "IT", p: 1600, d: -2, y: -5, e: 3 },
    ETERNAL: { n: "Eternal (Zomato)", c: "Consumer", p: 300, d: 0, y: 40, e: null }, HDFCBANK: { n: "HDFC Bank", c: "Banks", p: 1000, d: 0, y: 8, e: 9 },
    HDFCLIFE: { n: "HDFC Life Insurance", c: "Insurance", p: 700, d: 0, y: 1, e: 2 }, TMPV: { n: "Tata Motors Passenger Vehicles", c: "Auto", p: 400, d: 0, y: -30, e: -10, w: ["heavy-debt"] },
    "M&M": { n: "Mahindra & Mahindra", c: "Auto", p: 3000, d: 0, y: 20, e: 12 }, GOLDBEES: { n: "GOLDBEES (Gold)", c: "Gold and silver", p: 100, d: 0, y: 30, e: null, fund: 1 },
  },
  nifty: { days: ["2022-12-30", "2023-06-30", "2023-12-29", "2024-12-27", "2025-12-26", "2026-12-24"], closes: [18000, 19000, 21700, 23800, 26000, 26100] },
  payouts: { RELIANCE: { s: [["2024-10-28", 2]], d: [["2023-08-21", 9], ["2024-08-19", 10], ["2026-06-05", 6]] }, TMPV: { x: ["2025-10-14"] } },
  isin: { INE002A01018: "RELIANCE", INE009A01021: "INFY", INE040A01034: "HDFCBANK", INE758T01015: "ETERNAL" }, was: { ZOMATO: "ETERNAL", TATAMOTORS: "TMPV" },
};
const find = finderFor(book), none = () => undefined;
assert.deepEqual([{ symbol: "RELIANCE-EQ" }, { symbol: "NSE:INFY" }, { symbol: "ZOMATO" }, { isin: "INE040A01034", symbol: "500180" }, { name: "Reliance Industries Ltd" }, { name: "MAHINDRA AND MAHINDRA LIMITED" }, { symbol: "M&M" }, { name: "HDFC BANK LTD" }, { name: "Tata Motors Passenger Veh" }, { symbol: "reliance.ns" }].map(find), ["RELIANCE", "INFY", "ETERNAL", "HDFCBANK", "RELIANCE", "M&M", "M&M", "HDFCBANK", "TMPV", "RELIANCE"]);
assert.deepEqual([{ symbol: "XYZ" }, { name: "HDFC" }, { name: "Unknown Co Ltd" }, {}].map(find), [null, null, null, null]);

// ---- Trade files
const tradebook = `symbol,isin,trade_date,exchange,segment,series,trade_type,auction,quantity,price,trade_id,order_id,order_execution_time
RELIANCE,INE002A01018,2023-01-10,NSE,EQ,EQ,buy,false,10.000000,2400.000000,111,A1,2023-01-10T09:30:00
RELIANCE,INE002A01018,2023-01-10,NSE,EQ,EQ,buy,false,10.000000,2400.000000,112,A1,2023-01-10T09:30:00
INFY,INE009A01021,2023-07-03,NSE,EQ,EQ,buy,false,20.000000,1300.000000,113,A2,2023-07-03T09:30:00
INFY,INE009A01021,2025-01-02,NSE,EQ,EQ,sell,false,5.000000,1900.000000,114,A3,2025-01-02T09:30:00
NIFTY24JAN22000CE,,2024-01-04,NSE,FO,,buy,false,50,120,115,A4,2024-01-04T09:30:00`;
const zer = readSheets([readText(tradebook)], find)!;
assert.equal(zer.kind, "trades");
assert.deepEqual(zer.trades.map((t) => [t.s, t.day, t.buy, t.q, t.p]), [["RELIANCE", "2023-01-10", true, 10, 2400], ["RELIANCE", "2023-01-10", true, 10, 2400], ["INFY", "2023-07-03", true, 20, 1300], ["INFY", "2025-01-02", false, 5, 1900]]);
assert.deepEqual(zer.left, [{ line: 6, what: "NIFTY24JAN22000CE", why: "a future or an option" }]);
// Lines of the broker's own on top, the total and not the price, and an order that failed.
const orders = `Name,Some One\nUnique Client Code,123\n\nOrder history for stocks from 01-04-2023 to 31-03-2024\n\nStock name,Symbol,ISIN,Type,Quantity,Value,Exchange,Exchange Order Id,Execution date and time,Order status
ZOMATO LTD,ZOMATO,INE758T01015,BUY,100,"6,500.00",NSE,1,10-04-2023 10:15 AM,Executed
ZOMATO LTD,ZOMATO,INE758T01015,BUY,100,"6,500.00",NSE,1,11-04-2023 10:15 AM,Rejected
RELIANCE INDUSTRIES LTD,RELIANCE,INE002A01018,SELL,5,"12,500.00",NSE,1,05-07-2023 02:15 PM,Executed`;
const gro = readSheets([readText(orders)], find)!;
assert.deepEqual(gro.trades, [{ s: "ETERNAL", day: "2023-04-10", buy: true, q: 100, p: 65 }, { s: "RELIANCE", day: "2023-07-05", buy: false, q: 5, p: 2500 }]);
assert.deepEqual(gro.left.map((l) => [l.line, l.why]), [[8, "an order that did not go through"]]);
// Names only, B and S, and a "Type" column that means something else.
const names = readSheets([readText(`Date\tCompany\tType\tBuy/Sell\tQty\tRate\n03-Apr-2023\tMahindra & Mahindra Ltd\tDelivery\tB\t4\t1,150\n04-Apr-2023\tSome Tiny Company\tDelivery\tS\t10\t12`)], find)!;
assert.deepEqual(names.trades, [{ s: "M&M", day: "2023-04-03", buy: true, q: 4, p: 1150 }, { s: "SOME TINY COMPANY", day: "2023-04-04", buy: false, q: 10, p: 12 }]);

// ---- Holdings files
const kite = readSheets([readText(`"Instrument","Qty.","Avg. cost","LTP","Invested","Cur. val","P&L","Net chg.","Day chg."\n"RELIANCE",20,"1,200",1500,24000,30000,6000,25,1\n"GOLDBEES",50,60,100,3000,5000,2000,66,0\n"SGBMAY29I",4,5000,12000,20000,48000,1,1,1\n"Total",,,,,1,1,1,1`)], find)!;
assert.equal(kite.kind, "held");
assert.deepEqual(kite.held, [{ s: "RELIANCE", q: 20, a: 1200 }, { s: "GOLDBEES", q: 50, a: 60 }, { s: "SGBMAY29I", q: 4, a: 5000 }]);
// Pledged shares stand in a column of their own and are still held.
const pledged = readSheets([readText(`Symbol,ISIN,Sector,Quantity Available,Quantity Discrepant,Quantity Long Term,Quantity Pledged (Margin),Quantity Pledged (Loan),Average Price,Previous Closing Price\nINFY,INE009A01021,IT,10,0,10,5,0,1400,1600`)], find)!;
assert.deepEqual(pledged.held, [{ s: "INFY", q: 15, a: 1400 }]);
const invested = readSheets([readText(`Stock Name,ISIN,Quantity,Average buy price,Buy value,Closing price,Closing value,Unrealised P&L\nHDFC BANK LTD,INE040A01034,12,800,9600,1000,12000,2400`)], find)!;
assert.deepEqual(invested.held, [{ s: "HDFCBANK", q: 12, a: 800 }]);
assert.deepEqual(readPasted(readText("RELIANCE,10,2400\nTCSX,5,3500"), find)!.held, [{ s: "RELIANCE", q: 10, a: 2400 }, { s: "TCSX", q: 5, a: 3500 }]);
assert.deepEqual(readPasted(readText("infosys 10 1400\nHDFC Bank 5 900"), find)!.held, [{ s: "INFY", q: 10, a: 1400 }, { s: "HDFCBANK", q: 5, a: 900 }]);
assert.equal(readPasted(readText("hello there"), find), null);
assert.equal(readSheets([readText("a,b,c\n1,2,3")], find), null);
assert.deepEqual(readText('a,"b, ""c""\nd",e\r\n1,2,3'), [["a", 'b, "c"\nd', "e"], ["1", "2", "3"]]);

// ---- Excel, and a web page saved as Excel
function zipped(files: Record<string, string>): ArrayBuffer {
  const parts: Buffer[] = [], dir: Buffer[] = [];
  let at = 0;
  for (const [name, text] of Object.entries(files)) {
    const raw = Buffer.from(text), body = deflateRawSync(raw), n = Buffer.from(name), head = Buffer.alloc(30), row = Buffer.alloc(46);
    head.writeUInt32LE(0x04034b50, 0); head.writeUInt16LE(8, 8); head.writeUInt32LE(body.length, 18); head.writeUInt32LE(raw.length, 22); head.writeUInt16LE(n.length, 26);
    row.writeUInt32LE(0x02014b50, 0); row.writeUInt16LE(8, 10); row.writeUInt32LE(body.length, 20); row.writeUInt32LE(raw.length, 24); row.writeUInt16LE(n.length, 28); row.writeUInt32LE(at, 42);
    parts.push(head, n, body); dir.push(row, n); at += 30 + n.length + body.length;
  }
  const d = Buffer.concat(dir), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(Object.keys(files).length, 8); end.writeUInt16LE(Object.keys(files).length, 10); end.writeUInt32LE(d.length, 12); end.writeUInt32LE(at, 16);
  const all = Buffer.concat([...parts, d, end]);
  return all.buffer.slice(all.byteOffset, all.byteOffset + all.length) as ArrayBuffer;
}
const excel = zipped({
  "xl/workbook.xml": `<workbook><sheets><sheet name="Info" sheetId="1" r:id="rId2"/><sheet name="Equity" sheetId="2" r:id="rId1"/></sheets></workbook>`,
  "xl/_rels/workbook.xml.rels": `<Relationships><Relationship Id="rId1" Target="worksheets/sheet2.xml"/><Relationship Id="rId2" Target="/xl/worksheets/sheet1.xml"/></Relationships>`,
  "xl/sharedStrings.xml": `<sst><si><t>Symbol</t></si><si><r><t>Trade </t></r><r><t>Date</t></r></si><si><t>Trade Type</t></si><si><t>M&amp;M</t></si></sst>`,
  "xl/worksheets/sheet1.xml": `<worksheet><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>Client</t></is></c></row></sheetData></worksheet>`,
  "xl/worksheets/sheet2.xml": `<worksheet><sheetData><row r="3"><c r="B3" t="s"><v>0</v></c><c r="C3" t="s"><v>1</v></c><c r="D3" t="s"><v>2</v></c><c r="E3" t="inlineStr"><is><t>Quantity</t></is></c><c r="F3" t="str"><v>Price</v></c></row><row r="4"><c r="A4" s="1"/><c r="B4" t="s"><v>3</v></c><c r="C4" s="2"><v>45366</v></c><c r="D4" t="str"><v>buy</v></c><c r="E4"><v>4</v></c><c r="F4"><v>1800.5</v></c></row></sheetData></worksheet>`,
});
const opened = await openFile("tradebook.xlsx", excel);
assert("sheets" in opened);
assert.deepEqual((opened as { sheets: Sheet[] }).sheets.map((s) => s.length), [1, 4]);
assert.deepEqual(readSheets((opened as { sheets: Sheet[] }).sheets, find)!.trades, [{ s: "M&M", day: "2024-03-15", buy: true, q: 4, p: 1800.5 }]);
const bytes = (s: string) => new TextEncoder().encode(s).buffer as ArrayBuffer;
const html = await openFile("holdings.xls", bytes("<html><table><tr><th>Scrip Name</th><th>Net Qty</th><th>Avg. Price</th></tr><tr><td>Infosys&nbsp;Ltd</td><td>7</td><td>1,500.00</td></tr></table></html>"));
assert.deepEqual(readSheets((html as { sheets: Sheet[] }).sheets, find)!.held, [{ s: "INFY", q: 7, a: 1500 }]);
for (const [name, b, says] of [["a.pdf", bytes("%PDF-1.7"), /PDF/], ["b.xls", new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 1]).buffer, /old kind/], ["c.xlsx", bytes("PK\u0003\u0004nope"), /could not be opened/], ["d.csv", new ArrayBuffer(0), /empty/]] as const) assert.match((await openFile(name, b as ArrayBuffer) as { error: string }).error, says);

// ---- Adding files together
const today = "2026-12-24";
let mine: Saved = addRead(NOTHING, zer, "2023.csv", today);
assert.equal(mine.trades.length, 4);
// The same file again adds nothing; both equal fills of one order stay.
assert.equal(addRead(mine, zer, "2023 (1).csv", today).trades.length, 4);
assert.equal(addRead(mine, zer, "2023 (1).csv", today).files.at(-1)!.rows, 0);
assert.equal(addRead({ ...mine, sample: true }, gro, "x.csv", today).trades.length, 2);

// ---- The sums
const w = workOut(mine, book, none, today);
const rel = w.holdings.find((h) => h.s === "RELIANCE")!, inf = w.holdings.find((h) => h.s === "INFY")!;
// 20 shares before a 1:1 bonus are 40 now, at half the price.
assert.deepEqual([rel.q, rel.a, rel.value, rel.gain], [40, 1200, 60000, 12000]);
assert.deepEqual([inf.q, inf.cost, inf.value], [15, 19500, 24000]);
assert.deepEqual([w.cost, w.value, w.gain], [67500, 84000, 16500]);
assert.equal(+w.sectors[0].share.toFixed(2), 71.43);
assert.equal(+w.today.toFixed(1), +(60000 - 60000 / 1.01 + 24000 - 24000 / 0.98).toFixed(1));
assert.deepEqual(w.sold.map((s) => [s.s, s.q, s.made, s.last, Math.round(s.since!)]), [["INFY", 5, 3000, "2025-01-02", -16]]);
// ₹9 and ₹10 on 20 shares, then ₹6 on 40.
assert.equal(w.dividends, 20 * 9 + 20 * 10 + 40 * 6);
assert.equal(w.income, 240);
assert.deepEqual([w.covers, w.problems], [{ of: 2, all: 2 }, []]);
assert(w.yearly! > 5 && w.yearly! < 12, String(w.yearly));
assert.equal(w.nifty!.yours, 84000 + 9500 - 48000 - 26000);
assert.equal(Math.round(w.nifty!.its), Math.round((48000 / 18000 + 26000 / 19000 - 9500 / 23800) * 26100 + 9500 - 74000));
assert.equal(w.nifty!.from, "2023-01-10");
// The live price wins over the one in the file.
assert.equal(workOut(mine, book, (s) => (s === "INFY" ? [2000, 1] : undefined), today).holdings.find((h) => h.s === "INFY")!.value, 30000);
// A holdings file on top: it decides what is held, and says where the trades fall short.
const both = workOut(addRead(mine, { kind: "held", held: [{ s: "RELIANCE", q: 40, a: 1200 }, { s: "INFY", q: 30, a: 1400 }, { s: "SGBMAY29I", q: 2, a: 5000 }], trades: [], left: [] }, "holdings.csv", today), book, none, today);
assert.equal(both.holdings.find((h) => h.s === "INFY")!.q, 30);
assert.deepEqual(both.problems.map((p) => p.s), ["INFY"]);
assert.match(both.problems[0].says, /You hold 30, but your trades add up to 15/);
assert.deepEqual([both.unknown.map((u) => u.s), both.covers.of, both.covers.all], [["SGBMAY29I"], 1, 3]);
// Sold without ever being bought: no made-up profit.
const gap = workOut(addRead(NOTHING, gro, "g.csv", today), book, none, today);
assert.deepEqual([gap.sold.length, gap.made, gap.problems.map((p) => p.s), gap.holdings.map((h) => h.s)], [0, 0, ["RELIANCE"], ["ETERNAL"]]);
// Holdings alone: no dates, so nothing is said about a yearly return.
const plain = workOut(addRead(NOTHING, kite, "k.csv", today), book, none, today);
assert.deepEqual([plain.yearly, plain.nifty, plain.dividends, plain.holdings[0].since], [null, null, null, null]);
// A split after the holdings were read.
assert.equal(workOut({ ...NOTHING, held: [{ s: "RELIANCE", q: 5, a: 2400 }], heldOn: "2024-10-01" }, book, none, today).holdings[0].q, 10);
// A business split off after buying is pointed out, before buying it is not.
const tata = (day: string) => workOut({ ...NOTHING, trades: [{ s: "TMPV", day, buy: true, q: 1, p: 600 }] }, book, none, today).holdings[0];
assert.deepEqual([tata("2025-01-01").split, tata("2025-11-01").split], ["2025-10-14", null]);
assert.deepEqual([tata("2026-02-01").soon?.day, tata("2025-01-01").soon], ["2027-02-02", null]);
assert.deepEqual([workOut(NOTHING, book, none, today).value, workOut(NOTHING, book, none, today).gainPct], [0, 0]);

assert.equal(Math.round(yearlyRate([{ day: "2020-01-01", amount: -100 }, { day: "2024-01-01", amount: 146.41 }])! * 10) / 10, 10);
assert.equal(Math.round(yearlyRate([{ day: "2020-01-01", amount: -100 }, { day: "2024-01-01", amount: 65.61 }])!), -10);
assert.equal(yearlyRate([{ day: "2026-06-01", amount: -100 }, { day: "2026-12-01", amount: 120 }]), null);
assert.deepEqual([niftyOn(book.nifty, "2024-01-01"), niftyOn(book.nifty, "2010-01-01"), niftyOn(book.nifty, "2030-01-01")], [21700, null, 26100]);
// --- the Nifty's own weights, and names that stay recognisable
const weights = Object.values(NIFTY_SECTOR_WEIGHTS), sum = weights.reduce((n, v) => n + v, 0);
assert(Math.abs(sum - 100) < 1.5 && NIFTY_SECTOR_WEIGHTS.Banks > 20 && NIFTY_SECTOR_WEIGHTS.Consumer > 4 && Object.keys(NIFTY_SECTOR_WEIGHTS).every((k) => (ALL_SECTORS as readonly string[]).includes(k)), `weights add up to ${sum}`);
assert.equal(brief("Tata Motors Passenger Vehicles"), "Tata Motors Passenger Vehicles", "never cut to another company's name");
assert.equal(brief("Housing and Urban Development Corporation Ltd"), "Housing and Urban Development");
console.log(`portfolio checks passed (${Object.keys(pay.rows).length} companies with payouts, ${Object.keys(codes).length} codes)`);
