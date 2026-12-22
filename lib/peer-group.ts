// Which companies a company is compared with. Our sectors are broad ("Consumer" holds an
// airline, a jeweller and a paint maker), so comparisons use NSE's own industry
// classification (lib/industries.json, `npm run industries`): first the basic industry
// ("Airline", "Paints"), then the broad one ("Transport Services") when the basic one is
// too small. When even that is too small there is no fair comparison, and we say so
// instead of lining the company up with unrelated businesses. The sector is used only
// for the few companies NSE's classification does not cover.
import industries from "./industries.json";
import { NSE_SYMBOLS, type Sector } from "./nse-symbols";

type Industry = { broad: string; basic: string };
const INDUSTRY = industries as Record<string, Industry>;
const SECTOR = new Map(NSE_SYMBOLS.map((e) => [e.symbol, e.sector]));

export type PeerGroup = {
  level: "industry" | "broad industry" | "sector";
  /** "Paints", "Transport Services" or "Consumer". */
  name: string;
  /** Every company in the group, this one included. */
  members: string[];
};

const tidy = (s: string) => s.replace(/\bAnd\b/g, "and").replace(/\bOf\b/g, "of").replace(/\s*\/\s*/g, " / ");

function build(key: (symbol: string) => string | undefined): Map<string, string[]> {
  const groups = new Map<string, string[]>();
  for (const e of NSE_SYMBOLS) {
    const k = key(e.symbol);
    if (k) groups.set(k, [...(groups.get(k) ?? []), e.symbol]);
  }
  return groups;
}
const BASIC = build((s) => INDUSTRY[s]?.basic);
const BROAD = build((s) => INDUSTRY[s]?.broad);
const SECTORS = build((s) => SECTOR.get(s));

/**
 * The narrowest group with at least `size` companies, counting this one, or null when
 * there is none. A table needs one peer; a "typical company" needs more.
 */
export function peerGroup(symbol: string, size = 4): PeerGroup | null {
  const own = INDUSTRY[symbol];
  if (own) {
    const basic = BASIC.get(own.basic);
    if (basic && basic.length >= size) return { level: "industry", name: tidy(own.basic), members: basic };
    const broad = BROAD.get(own.broad);
    if (broad && broad.length >= size) return { level: "broad industry", name: tidy(own.broad), members: broad };
    return null;
  }
  const sector = SECTOR.get(symbol);
  const members = sector ? SECTORS.get(sector) : undefined;
  return sector && members ? { level: "sector", name: sector, members } : null;
}

/** "the 9 companies in Paints" or "the 78 companies in the Consumer sector". */
export function groupWords(g: PeerGroup, count = g.members.length): string {
  return g.level === "sector" ? `the ${count} companies in the ${g.name} sector` : `the ${count} companies in ${g.name}`;
}

/** For a table: a group of four or more if there is one, else whatever small group exists. */
export const tableGroup = (symbol: string) => peerGroup(symbol, 4) ?? peerGroup(symbol, 2);

export const industryOf = (symbol: string): { broad: string; basic: string } | null => {
  const i = INDUSTRY[symbol];
  return i ? { broad: tidy(i.broad), basic: tidy(i.basic) } : null;
};
export type { Sector };
