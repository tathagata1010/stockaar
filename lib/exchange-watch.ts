// NSE's daily list of shares it is watching more closely, and why. An exchange puts a share
// under these measures to warn buyers and slow trading down, so a reader should know.

export type Flag = "gsm" | "asm-long" | "asm-short" | "esm" | "insolvency" | "default" | "pledge" | "leaving-fo";
/** `since` is the first of our copies the share was on, not always the day it began. */
export type OnList = { f: Flag; /** Stage, where the measure has them. */ n: number; since: string };
export type WatchFile = { day: string; from: string; rows: Record<string, OnList[]>; /** Shares we do not cover, so that the list is whole. */ rest: Record<string, OnList[]> };

export const FLAGS: Record<Flag, { name: string; short: string; means: string }> = {
  "asm-short": { name: "Short-term extra watch (ASM)", short: "On NSE's extra watch", means: "The price or trading moved sharply in a few days. Buyers and sellers must put up more money upfront, often the full amount." },
  "asm-long": { name: "Long-term extra watch (ASM)", short: "On NSE's extra watch", means: "Unusual moves in price, volume or a few accounts doing most of the trading, over months. Trades need more money upfront, and at higher stages the price may move only 5% a day." },
  gsm: { name: "Graded watch (GSM)", short: "On NSE's graded watch", means: "The price does not match the company's size, profit or assets. Trading is slowed in steps, down to once a week or once a month." },
  esm: { name: "Small-company watch (ESM)", short: "On NSE's small-company watch", means: "A small company whose price has jumped. The full amount is due upfront, and the price may move only 5% or 2% a day." },
  insolvency: { name: "In insolvency", short: "In insolvency", means: "The company is being dealt with under the insolvency law. Shareholders are paid last, and often get nothing." },
  default: { name: "Missed a payment", short: "Missed a debt payment", means: "The company told the exchange that it did not pay a lender on time." },
  pledge: { name: "Many shares pledged", short: "Many shares pledged", means: "Owners have borrowed against a large part of the shares. If the price falls, lenders can sell them." },
  "leaving-fo": { name: "Futures and options ending", short: "Leaving futures and options", means: "NSE will stop listing new futures and options on this share." },
};
const COLUMNS: [RegExp, Flag][] = [[/^GSM$/i, "gsm"], [/Long Term ASM/i, "asm-long"], [/Short Term ASM/i, "asm-short"], [/^ESM$/i, "esm"], [/Insolvency/i, "insolvency"], [/^Default$/i, "default"], [/^(Total )?Pledge$/i, "pledge"], [/moved out of F and O/i, "leaving-fo"]];
/** NSE writes 100 where a measure does not apply. For GSM, 0 is a stage: the share is listed, with no limits yet. */
const NONE = "100";

export function readWatch(text: string, day: string, known: Set<string>): WatchFile | null {
  const lines = text.split(/\r?\n/), head = (lines[0] ?? "").split(",").map((h) => h.trim()), sym = head.indexOf("Symbol"), series = head.indexOf("Series");
  const cols = COLUMNS.flatMap(([want, f]) => head.flatMap((h, i) => (want.test(h) ? [[i, f] as const] : [])));
  if (sym < 0 || cols.length < 8) return null;
  const rows: WatchFile["rows"] = {}, rest: WatchFile["rest"] = {};
  for (const line of lines.slice(1)) {
    const c = line.split(","), s = c[sym]?.trim();
    if (!s || !/^(EQ|BE|BZ|SM|ST)$/.test(c[series]?.trim() ?? "")) continue;
    const into = known.has(s) ? rows : rest;
    for (const [i, f] of cols) {
      const v = c[i]?.trim();
      if (!v || v === NONE || v === "NA" || into[s]?.some((x) => x.f === f)) continue;
      (into[s] ??= []).push({ f, n: Number(v) || 0, since: day });
    }
  }
  return { day, from: day, rows, rest };
}
/** Carries over when each share was first seen under a measure. */
export function follow(old: WatchFile | null, now: WatchFile): WatchFile {
  if (!old || now.day <= old.day) return old ?? now;
  const kept = (was: WatchFile["rows"], is: WatchFile["rows"]) => Object.fromEntries(Object.entries(is).map(([s, list]) => [s, list.map((x) => ({ ...x, since: was[s]?.find((o) => o.f === x.f)?.since ?? x.since }))]));
  return { day: now.day, from: old.from, rows: kept(old.rows, now.rows), rest: kept(old.rest, now.rest) };
}
/** Most serious first. */
export const SERIOUS: Flag[] = ["insolvency", "default", "gsm", "asm-long", "asm-short", "esm", "pledge", "leaving-fo"];
export const stageWords = (x: OnList) => (["gsm", "asm-long", "asm-short", "esm"].includes(x.f) && x.n > 0 ? `stage ${x.n}` : null);
