// Reads AMFI's public files. Nothing here needs a key. Requests go one after the other with a
// pause between them: the files are large and the same for everyone, so there is no hurry.
import type { Years } from "./types";

const PRICES = "https://portal.amfiindia.com", SITE = "https://www.amfiindia.com", REPORT = `${SITE}/gateway/pollingsebi/api/amfi`;
const HEAD = { "user-agent": "Mozilla/5.0 (compatible; fund-research)", accept: "*/*" };
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** 2026-12-24 to 24-Dec-2026, the way AMFI writes days, and back. */
export const toAmfi = (day: string) => `${day.slice(8)}-${MONTHS[Number(day.slice(5, 7)) - 1]}-${day.slice(0, 4)}`;
export const fromAmfi = (d: string) => { const m = /^(\d\d)-(\w{3})-(\d{4})$/.exec(d.trim()); return m && MONTHS.includes(m[2]) ? `${m[3]}-${String(MONTHS.indexOf(m[2]) + 1).padStart(2, "0")}-${m[1]}` : null; };

async function ask(url: string, init: RequestInit = {}, ms = 90_000): Promise<Response> {
  for (let turn = 0; ; turn++) {
    try {
      const r = await fetch(url, { ...init, headers: { ...HEAD, ...init.headers }, signal: AbortSignal.timeout(ms), cache: "no-store" });
      if (r.ok) return r;
      throw new Error(`AMFI answered ${r.status}`);
    } catch (e) { if (turn === 2) throw e; await pause(3_000 * (turn + 1)); }
  }
}

export type PriceRow = { code: string; name: string; plan: string; option: string; isin: string[]; price: number; day: string; house: string };
/** Both price files: today's list, and any past day. The columns are found by name, because their order differs. */
export function readPrices(text: string): PriceRow[] {
  const lines = text.replace(/\r/g, "").split("\n"), head = (lines.shift() ?? "").split(";").map((h) => h.toLowerCase());
  const at = (test: RegExp) => head.findIndex((h) => test.test(h)), c = { code: at(/scheme code/), name: at(/scheme name/), plan: at(/^plan/), option: at(/^option/), price: at(/net asset/), day: at(/^date/) }, isins = head.flatMap((h, i) => (/isin/.test(h) ? [i] : []));
  if (c.code < 0 || c.name < 0 || c.price < 0 || c.day < 0) return [];
  const rows: PriceRow[] = [];
  let house = "";
  for (const line of lines) {
    const p = line.split(";").map((x) => x.trim());
    if (p.length < 5) { if (p[0] && !/schemes\s*\(/i.test(p[0])) house = p[0]; continue; }
    const price = Number(p[c.price].replace(/,/g, "")), day = fromAmfi(p[c.day]);
    if (price > 0 && day) rows.push({ code: p[c.code], name: p[c.name], plan: p[c.plan] ?? "", option: p[c.option] ?? "", isin: isins.map((i) => p[i]).filter((x) => /^IN[A-Z0-9]{10}$/.test(x)), price, day, house });
  }
  return rows;
}
export const latestPrices = async () => readPrices(await (await ask(`${PRICES}/spages/NAVAll.txt`)).text());
export const pricesOn = async (day: string) => readPrices(await (await ask(`${PRICES}/DownloadNAVHistoryReport_Po.aspx?frmdt=${toAmfi(day)}&todt=${toAmfi(day)}`)).text()).filter((r) => r.day === day);

export type Reported = { heading: string; name: string; against: string; risk: string; day: string; direct: number | null; regular: number | null; size: number | null; yd: Years; yr: Years; yb: Years };
type Raw = Record<string, string | number | null>;
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const post = async <T>(path: string, body: unknown) => ((await (await ask(`${REPORT}/${path}`, { method: "POST", body: JSON.stringify(body), headers: { "content-type": "application/json" } })).json()) as { data?: T[] }).data ?? [];
const years = (x: Raw, who: string): Years => [num(x[`return1Year${who}`]), num(x[`return3Year${who}`]), num(x[`return5Year${who}`]), num(x[`return10Year${who}`])];
export function readReport(rows: Raw[], heading: string, day: string): Reported[] {
  return rows.flatMap((x) => (typeof x.schemeName === "string" ? [{
    heading, name: x.schemeName.replace(/\s+/g, " ").trim(), against: String(x.benchmark ?? "").replace(/\s+/g, " ").trim(), risk: String(x.riskometerScheme ?? ""), day: fromAmfi(String(x.navDate ?? "")) ?? day,
    direct: num(x.navDirect), regular: num(x.navRegular), size: num(x.dailyAUM), yd: years(x, "Direct"), yr: years(x, "Regular"), yb: years(x, "Benchmark"),
  }] : []));
}
const reportFor = (day: string, open: number, category: number, sub: number) => post<Raw>("fundperformance", { maturityType: open, category, subCategory: sub, mfid: 0, reportDate: toAmfi(day) });
/** The newest day AMFI has a report for, up to `back` days ago. Flexi cap funds stand in for all. */
export async function reportDay(today: string, back = 9): Promise<string | null> {
  for (let i = 0; i <= back; i++) {
    const day = new Date(Date.parse(today) - i * 86_400_000).toISOString().slice(0, 10);
    if ([0, 6].includes(new Date(day).getUTCDay())) continue;
    if ((await reportFor(day, 1, 1, 3)).length > 10) return day;
    await pause(300);
  }
  return null;
}
/** Every scheme on that day: what it is measured against, its risk, its size and its returns. */
export async function reportOn(day: string): Promise<Reported[]> {
  const out: Reported[] = [];
  for (let category = 1; category <= 6; category++) {
    for (const sub of await post<{ name: string; id: number }>("getsubcategory", { category })) {
      for (const open of [1, 2]) { if (open === 2 && category > 2) continue; out.push(...readReport(await reportFor(day, open, category, sub.id), sub.name, day)); await pause(250); }
    }
  }
  return out;
}

export type Cost = { name: string; day: string; direct: number | null; regular: number | null };
/** What each scheme charged on the last day of the month so far. The sheet has a row for every day, so only the newest is kept. */
export function readCosts(xml: string): Cost[] {
  const best = new Map<string, Cost>();
  for (const [, row] of xml.matchAll(/<row [^>]*>([\s\S]*?)<\/row>/g)) {
    const cell: Record<string, string> = {};
    for (const [, col, v] of row.matchAll(/<c r="([A-Z]+)\d+"[^>]*>(?:<is><t[^>]*>|<v>)([^<]*)</g)) cell[col] = v;
    const day = /^\d{4}-\d\d-\d\d/.test(cell.E ?? "") ? cell.E.slice(0, 10) : /^\d\d-\d\d-\d{4}$/.test(cell.E ?? "") ? cell.E.split("-").reverse().join("-") : fromAmfi(cell.E ?? "") ?? (/^\d{5}(\.\d+)?$/.test(cell.E ?? "") ? new Date((Number(cell.E) - 25_569) * 86_400_000).toISOString().slice(0, 10) : null);
    if (!day || !cell.B) continue;
    const name = cell.B.replace(/&amp;/g, "&").replace(/&apos;|&#39;/g, "'").replace(/\s+/g, " ").trim(), was = best.get(name), pct = (v?: string) => (v && Number(v) > 0 ? Number(v) : null);
    if (!was || was.day <= day) best.set(name, { name, day, regular: pct(cell.J), direct: pct(cell.O) });
  }
  return [...best.values()];
}
export async function costsFor(month: string, unzip: (file: Buffer, name: string) => string | null): Promise<Cost[]> {
  const r = await ask(`${SITE}/api/populate-te-rdata-revised?MF_ID=All&Month=${month.slice(5, 7)}-${month.slice(0, 4)}&strCat=-1&strType=-1&excel=true`, {}, 240_000);
  const xml = unzip(Buffer.from(await r.arrayBuffer()), "xl/worksheets/sheet1.xml");
  return xml ? readCosts(xml) : [];
}
export const between = pause;
