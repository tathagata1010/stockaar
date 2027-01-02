// Two small files for the portfolio page (lib/book.ts), from NSE's public lists:
//   npm run payouts            the past 90 days, added to what is held
//   npm run payouts -- --all   everything since 2015, about two minutes
// lib/payouts-seed.json    splits, bonuses, dividends and businesses split off
// lib/known-as-seed.json   security codes and old symbols, for reading a broker's file
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ETFS } from "../lib/etfs";
import { NSE_SYMBOLS } from "../lib/nse-symbols";
import { addActions, type PayoutFile } from "../lib/payouts";
import { getNseCookie, NSE_UA } from "../lib/shareholding";
import type { CorporateAction } from "../lib/stock-days";
import { cookieFor, NSE_SITE } from "../lib/nse-site";

const LIB = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "lib");
const PAYOUTS = path.join(LIB, "payouts-seed.json"), KNOWN = path.join(LIB, "known-as-seed.json");
const all = process.argv.includes("--all"), DAY = 86_400_000;
const iso = (t: number) => new Date(t).toISOString().slice(0, 10), dmy = (t: number) => iso(t).split("-").reverse().join("-");
const cookie = (await getNseCookie()) ?? "";
async function get(url: string): Promise<string> {
  for (let i = 0; ; i++) {
    const r = await fetch(url, { headers: { "User-Agent": NSE_UA, Accept: "*/*", Referer: `${NSE_SITE}/companies-listing/corporate-filings-actions`, ...cookieFor(url, cookie) }, signal: AbortSignal.timeout(30_000) }).catch(() => null);
    if (r?.ok) return r.text();
    if (i === 3) throw new Error(`${url} answered ${r?.status ?? "nothing"}`);
    await new Promise((go) => setTimeout(go, 3_000 * (i + 1)));
  }
}
type Row = CorporateAction & { isin?: string };
const cells = (line: string) => line.split(",").map((c) => c.trim());

const ours = new Set([...NSE_SYMBOLS.map((s) => s.symbol), ...ETFS.map((e) => e.s)]);
// Old symbol to new, one step at a time: TELCO became TATAMOTORS, which became TMPV.
const next = new Map((await get("https://nsearchives.nseindia.com/content/equities/symbolchange.csv")).split(/\r?\n/).flatMap((l) => { const c = cells(l); return c.length >= 4 && c.at(-3) !== c.at(-2) ? [[c.at(-3)!, c.at(-2)!] as const] : []; }));
const follow = (symbol: string): string | null => { let s = symbol; for (let i = 0; i < 6 && !ours.has(s); i++) { const n = next.get(s); if (!n) return null; s = n; } return ours.has(s) ? s : null; };
const isin = new Map<string, string>();
for (const url of ["https://nsearchives.nseindia.com/content/equities/EQUITY_L.csv", "https://nsearchives.nseindia.com/content/equities/eq_etfseclist.csv"]) {
  for (const line of (await get(url)).split(/\r?\n/).slice(1)) { const c = cells(line), code = c.find((x) => /^IN[EF][A-Z0-9]{9}$/.test(x)); if (code && ours.has(c[0])) isin.set(code, c[0]); }
}
const now = new Set(isin.keys());
const find = (symbol: string, code?: string) => (code && isin.get(code)) ?? follow(symbol);

const rows: Row[] = [];
const from = all ? Date.parse("2015-01-01") : Date.now() - 90 * DAY, step = 150 * DAY;
for (let t = from; t < Date.now(); t += step + DAY) {
  const list = JSON.parse(await get(`${NSE_SITE}/api/corporates-corporateActions?index=equities&from_date=${dmy(t)}&to_date=${dmy(Math.min(Date.now(), t + step))}`)) as Row[];
  console.log(`${iso(t)}: ${list.length} notices`);
  rows.push(...list);
  await new Promise((go) => setTimeout(go, 1_200));
}
// A split gives a share a new code, so the older notices name the codes an old trade carries.
for (const r of rows) { const s = follow(r.symbol); if (s && r.isin && /^IN[EF][A-Z0-9]{9}$/.test(r.isin) && !isin.has(r.isin)) isin.set(r.isin, s); }
const held: PayoutFile = all || !fs.existsSync(PAYOUTS) ? { to: "", rows: {} } : JSON.parse(fs.readFileSync(PAYOUTS, "utf8"));
const file = addActions(held, rows, find, iso(Date.now()));
const was = Object.fromEntries([...next.keys()].filter((s) => !ours.has(s)).flatMap((s) => { const to = follow(s); return to ? [[s, to]] : []; }).sort());
const kept = all || !fs.existsSync(KNOWN) ? {} : (JSON.parse(fs.readFileSync(KNOWN, "utf8")).isin as Record<string, string>);
const codes = Object.fromEntries(Object.entries({ ...kept, ...Object.fromEntries(isin) }).filter(([, s]) => ours.has(s)).sort());
const save = (at: string, value: unknown) => { fs.writeFileSync(`${at}.new`, JSON.stringify(value)); fs.renameSync(`${at}.new`, at); console.log(`${path.basename(at)}: ${Math.round(fs.statSync(at).size / 1024)} KB`); };
save(PAYOUTS, file);
save(KNOWN, { isin: codes, was });
const uncoded = NSE_SYMBOLS.filter((s) => ![...now].some((c) => isin.get(c) === s.symbol)).map((s) => s.symbol);
console.log(`${Object.keys(file.rows).length} companies with something paid or split, ${Object.keys(codes).length} codes, ${Object.keys(was).length} old symbols; no code for ${uncoded.length ? uncoded.join(" ") : "none"}`);
