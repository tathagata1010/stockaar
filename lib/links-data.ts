// Builds the web of companies from what is already on file: owners, themes and industries.
import { cache } from "react";
import industries from "./industries.json";
import { membersOf } from "./index-members";
import { mayBeListed } from "./investors";
import { hubsOf, pairOn, plain, type Hub, type Pair, type Web } from "./links";
import { NSE_SYMBOLS } from "./nse-symbols";
import { byOwner, getOwners, ownerKey, type OwnersFile } from "./owners";
import { getScanData } from "./scan-data";
import { THEMES } from "./themes";
import { WORK } from "./work-names";

const TOO_WIDE = /\b(index|etf|ishares|vanguard|msci|clearing|depositor(y|ies)|custodian|escrow|suspense|unclaimed|iepf|investor education)\b/i;
const tidy = (name: string) => plain(name).replace(/\b(gqg|ii|iii|iv|vi?|uti|tvs|hdfc|sbi|icici|lic|mit)\b/gi, (w) => w.toUpperCase());
const COVERED = new Map(NSE_SYMBOLS.map((e) => [e.symbol, e]));

/** `size` gives a company's market value and its latest move. */
export function buildWeb(owners: OwnersFile, size: (symbol: string) => { mc: number | null; d: number | null }, at = Date.now()): Web {
  const all = NSE_SYMBOLS.map((e) => ({ e, ...size(e.symbol) })).sort((a, b) => (b.mc ?? 0) - (a.mc ?? 0) || (a.e.symbol < b.e.symbol ? -1 : 1)), place = new Map(all.map((a, i) => [a.e.symbol, i]));
  const members = (list: string[]) => [...new Set(list)].flatMap((s) => place.get(s) ?? []).sort((a, b) => a - b), h: Hub[] = [];
  for (const t of THEMES) { const m = members(t.symbols); if (m.length > 1) h.push({ k: t.kind, n: t.name.replace(/\s*\(.*\)/, ""), about: t.about, href: `/themes/${t.id}`, m }); }

  const byWork = new Map<string, string[]>();
  for (const [s, i] of Object.entries(industries as Record<string, { basic: string }>)) if (i.basic && COVERED.has(s)) { const n = WORK[i.basic] ?? i.basic; byWork.set(n, [...(byWork.get(n) ?? []), s]); }
  for (const [n, list] of byWork) {
    const m = members(list);
    // An industry that is nearly the same list as a theme would say it twice.
    const same = h.some((t) => t.k === "theme" && t.m.filter((c) => m.includes(c)).length >= 0.7 * Math.max(m.length, t.m.length));
    if (m.length > 1 && !same) h.push({ k: "work", n, m });
  }

  // A company alone under its narrow heading goes by the wider one.
  const joined = new Set(h.flatMap((x) => x.m)), wide = new Map<string, string[]>();
  for (const [s, i] of Object.entries(industries as Record<string, { broad: string }>)) if (i.broad && COVERED.has(s)) wide.set(i.broad, [...(wide.get(i.broad) ?? []), s]);
  for (const [broad, list] of wide) { const n = WORK[broad] ?? broad, m = members(list); if (m.length > 1 && m.length <= 40 && m.some((c) => !joined.has(c)) && !h.some((x) => x.n === n)) h.push({ k: "work", n, m }); }

  const listed = new Map(NSE_SYMBOLS.map((e) => [ownerKey(e.name), e.symbol]));
  for (const o of byOwner(owners).values()) {
    const own = listed.get(ownerKey(o.name)), held = new Map<number, number>();
    for (const s of o.stakes) { const c = place.get(s.symbol); if (c !== undefined && s.symbol !== own && (!own || s.promoter || (o.kind === "company" && s.pct >= 1))) held.set(c, Number(((held.get(c) ?? 0) + s.pct).toFixed(2))); }
    if (own) { if (held.size) { const self = place.get(own)!, m = [self, ...held.keys()].sort((a, b) => a - b); h.push({ k: "owner", n: plain(COVERED.get(own)!.name), href: `/stock/${encodeURIComponent(own)}`, m, p: m.map((c) => held.get(c) ?? 100), self: m.indexOf(self) }); } continue; }
    // Funds and insurers hold nearly everything, which joins nobody to anybody. Private people only where they have a page of their own.
    if (!["company", "person", "foreign", "institution", "government"].includes(o.kind) || !mayBeListed(o as never) || TOO_WIDE.test(o.name) || held.size < (o.kind === "foreign" || o.kind === "institution" ? 5 : 2) || held.size > 25) continue;
    const m = [...held.keys()].sort((a, b) => a - b);
    h.push({ k: "owner", n: tidy(o.name), href: `/investors/${o.slug}`, m, p: m.map((c) => held.get(c)!), ...(o.kind !== "person" && !(o.kind === "company" && held.size >= 5) && { quiet: 1 as const }) });
  }
  return { at, s: all.map((a) => a.e.symbol), n: all.map((a) => a.e.name), d: all.map((a) => (a.d === null ? null : Math.round(a.d * 10) / 10)), h, big: members(membersOf("nifty-100").filter((s) => COVERED.has(s))) };
}

let last: { from: unknown; file: OwnersFile; web: Web } | null = null;
export const getWeb = cache(async (): Promise<Web> => {
  const [file, scan] = await Promise.all([getOwners(), getScanData().catch(() => null)]), rows = scan?.results.rows;
  // Worked out once per market snapshot, not once per visitor.
  if (last?.file !== file || last.from !== rows || !last.web) last = { from: rows, file, web: buildWeb(file, (s) => ({ mc: rows?.[s]?.mc ?? null, d: rows?.[s]?.d ?? null }), scan?.snap.asOf) };
  return last.web;
});
/** A day's two ends, for a card that asks the question without loading the whole web. */
export async function getPair(day: string): Promise<{ from: { s: string; n: string }; to: { s: string; n: string }; best: number } | null> {
  const web = await getWeb(), p: Pair | null = pairOn(web, hubsOf(web, true), day), who = (i: number) => ({ s: web.s[i], n: plain(web.n[i]) });
  return p && { from: who(p.from), to: who(p.to), best: p.best };
}
