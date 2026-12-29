// The kinds of fund, in plain words. AMFI files under two sets of names at the moment, the
// old ones and those of SEBI's 2026 rules, so both lead here.
import type { GroupId, KindId } from "./types";

export type Kind = { id: KindId; group: GroupId; name: string; /** What it holds, in one line. */ holds: string };

export const GROUPS: { id: GroupId; name: string; ink: "d1" | "d2" | "d3" | "d4" | "mark" | "soft"; does: string }[] = [
  { id: "shares", name: "Shares", ink: "d1", does: "A manager picks the companies" },
  { id: "index", name: "Index", ink: "d3", does: "Copies a list, such as the Nifty 50" },
  { id: "mixed", name: "Mixed", ink: "d4", does: "Shares and bonds together" },
  { id: "bonds", name: "Bonds and cash", ink: "d2", does: "Lends to governments and companies" },
  { id: "metals", name: "Gold and silver", ink: "mark", does: "Follows the price of the metal" },
  { id: "others", name: "Overseas and funds of funds", ink: "soft", does: "Holds other funds, or shares abroad" },
];

export const KINDS: Kind[] = [
  { id: "large-cap", group: "shares", name: "Large cap", holds: "Mostly India's 100 largest companies" },
  { id: "flexi-cap", group: "shares", name: "Flexi cap", holds: "Companies of any size, as the manager likes" },
  { id: "multi-cap", group: "shares", name: "Multi cap", holds: "At least a quarter each in large, mid and small companies" },
  { id: "large-mid-cap", group: "shares", name: "Large and mid cap", holds: "At least 35% each in large and mid-sized companies" },
  { id: "mid-cap", group: "shares", name: "Mid cap", holds: "Mostly companies ranked 101 to 250 by size" },
  { id: "small-cap", group: "shares", name: "Small cap", holds: "Mostly companies ranked below 250 by size" },
  { id: "elss", group: "shares", name: "ELSS tax saver", holds: "Shares, locked in for three years, with a tax deduction in the old regime" },
  { id: "value", group: "shares", name: "Value", holds: "Companies the manager thinks are priced low" },
  { id: "contra", group: "shares", name: "Contra", holds: "Companies that are out of favour" },
  { id: "focused", group: "shares", name: "Focused", holds: "At most 30 companies" },
  { id: "dividend-yield", group: "shares", name: "Dividend yield", holds: "Companies that pay out more than most" },
  { id: "sector", group: "shares", name: "Sector and theme", holds: "One industry or idea, such as banks or defence" },
  { id: "index-shares", group: "index", name: "Index funds", holds: "Every company in an index, in the same proportion" },
  { id: "etf-shares", group: "index", name: "Share ETFs", holds: "The same, bought and sold on the exchange like a share" },
  { id: "index-bonds", group: "index", name: "Bond index funds", holds: "A fixed list of bonds, often held to a set date" },
  { id: "etf-bonds", group: "index", name: "Bond and cash ETFs", holds: "Bonds or overnight money, traded like a share" },
  { id: "balanced-advantage", group: "mixed", name: "Balanced advantage", holds: "Shares and bonds, shifted as prices change" },
  { id: "aggressive-hybrid", group: "mixed", name: "Aggressive hybrid", holds: "65% to 80% shares, the rest bonds" },
  { id: "balanced-hybrid", group: "mixed", name: "Balanced hybrid", holds: "About half shares and half bonds" },
  { id: "conservative-hybrid", group: "mixed", name: "Conservative hybrid", holds: "10% to 25% shares, the rest bonds" },
  { id: "multi-asset", group: "mixed", name: "Multi asset", holds: "Shares, bonds and usually gold" },
  { id: "equity-savings", group: "mixed", name: "Equity savings", holds: "Shares, part of them hedged, and bonds" },
  { id: "arbitrage", group: "mixed", name: "Arbitrage", holds: "Shares bought and sold forward at once, for the small gap" },
  { id: "retirement", group: "mixed", name: "Retirement", holds: "Locked in for five years or until retirement" },
  { id: "children", group: "mixed", name: "Children's", holds: "Locked in for five years or until the child is 18" },
  { id: "overnight", group: "bonds", name: "Overnight", holds: "Loans that are repaid the next day" },
  { id: "liquid", group: "bonds", name: "Liquid", holds: "Loans repaid within 91 days" },
  { id: "ultra-short", group: "bonds", name: "Ultra short term", holds: "Loans of three to six months" },
  { id: "low-duration", group: "bonds", name: "Low duration", holds: "Loans of six months to a year" },
  { id: "money-market", group: "bonds", name: "Money market", holds: "Loans of up to a year" },
  { id: "short-term", group: "bonds", name: "Short term", holds: "Loans of one to three years" },
  { id: "medium-term", group: "bonds", name: "Medium term", holds: "Loans of three to four years" },
  { id: "medium-long-term", group: "bonds", name: "Medium to long term", holds: "Loans of four to seven years" },
  { id: "long-term", group: "bonds", name: "Long term", holds: "Loans of more than seven years" },
  { id: "dynamic-bond", group: "bonds", name: "Dynamic bond", holds: "Loans of any length, as the manager likes" },
  { id: "corporate-bond", group: "bonds", name: "Corporate bond", holds: "Loans to the safest-rated companies" },
  { id: "credit-risk", group: "bonds", name: "Credit risk", holds: "Loans to companies with lower ratings, for more interest" },
  { id: "banking-psu", group: "bonds", name: "Banking and PSU", holds: "Loans to banks and government companies" },
  { id: "gilt", group: "bonds", name: "Gilt", holds: "Loans to the government" },
  { id: "floater", group: "bonds", name: "Floating rate", holds: "Loans whose interest moves with the market" },
  { id: "fixed-term", group: "bonds", name: "Fixed term plans", holds: "Loans held to a set date. Closed to new money" },
  { id: "gold", group: "metals", name: "Gold", holds: "Gold, or a fund that holds it" },
  { id: "silver", group: "metals", name: "Silver", holds: "Silver, or a fund that holds it" },
  { id: "overseas", group: "others", name: "Overseas", holds: "Shares outside India" },
  { id: "fund-of-funds", group: "others", name: "Funds of funds", holds: "Other mutual funds" },
  { id: "life-cycle", group: "others", name: "Life cycle", holds: "Less in shares as a set year comes closer" },
];
export const KIND = Object.fromEntries(KINDS.map((k) => [k.id, k])) as Record<KindId, Kind>;
export const GROUP = Object.fromEntries(GROUPS.map((g) => [g.id, g])) as Record<GroupId, (typeof GROUPS)[number]>;
export const RISKS = ["Low", "Low to moderate", "Moderate", "Moderately high", "High", "Very high"];

/** AMFI's own headings, lower case, letters only. */
const NAMED: [RegExp, KindId][] = [
  [/large(and)?mid/, "large-mid-cap"], [/largecap/, "large-cap"], [/flexicap/, "flexi-cap"], [/multicap/, "multi-cap"], [/midcap/, "mid-cap"], [/smallcap/, "small-cap"], [/elss/, "elss"], [/^value/, "value"], [/contra/, "contra"], [/focus/, "focused"], [/dividendyield/, "dividend-yield"],
  [/^sectoraldebt/, "corporate-bond"], [/sectoral|thematic/, "sector"],
  [/aggressive/, "aggressive-hybrid"], [/conservative/, "conservative-hybrid"], [/balancedadvantage|dynamicasset/, "balanced-advantage"], [/balancedhybrid/, "balanced-hybrid"], [/multiasset/, "multi-asset"], [/equitysavings/, "equity-savings"], [/arbitrage/, "arbitrage"], [/children/, "children"], [/retirement/, "retirement"], [/lifecycle/, "life-cycle"],
  [/ultrashorttoshort/, "low-duration"], [/ultrashort/, "ultra-short"], [/lowduration/, "low-duration"], [/overnight/, "overnight"], [/liquid/, "liquid"], [/moneymarket/, "money-market"], [/mediumtolong/, "medium-long-term"], [/mediumterm/, "medium-term"], [/shortterm/, "short-term"], [/longterm/, "long-term"], [/dynamicterm|dynamicbond/, "dynamic-bond"],
  [/corporatebond/, "corporate-bond"], [/creditrisk/, "credit-risk"], [/bankingandpsu/, "banking-psu"], [/gilt/, "gilt"], [/floating|floater/, "floater"], [/^fmp|fixedterm/, "fixed-term"],
];
const BONDS = /g-?sec|gilt|\bsdl\b|crisil|\bibx\b|bond|liquid|1d rate|overnight|debt|psu plus|t-?bill|money market/i;
const ABROAD = /nasdaq|s&p 500|hang seng|nyse|fang|msci (?!india)|world|global|\bus\b|u\.s\.|china|japan|europe|asia|taiwan|emerging market|international|overseas|brazil|\baqua\b/i;

/** Which kind a scheme is, from the heading AMFI files it under, its name and what it measures itself against. */
export function kindOf(heading: string, name: string, against: string): KindId | null {
  const h = heading.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]/g, ""), said = `${name} ${against}`;
  if (/^indexfundsetfs/.test(h)) {
    const etf = /\betf\b|exchange traded|\bbees\b/i.test(name);
    if (/gold/i.test(name)) return "gold";
    if (/silver/i.test(name)) return "silver";
    if (ABROAD.test(name)) return "overseas";
    if (/midcap.*g-?sec/i.test(name)) return "index-shares";
    return BONDS.test(said) ? (etf ? "etf-bonds" : "index-bonds") : etf ? "etf-shares" : "index-shares";
  }
  if (/^fof/.test(h)) return /gold/i.test(name) && !/silver/i.test(name) ? "gold" : /silver/i.test(name) && !/gold/i.test(name) ? "silver" : ABROAD.test(said) ? "overseas" : "fund-of-funds";
  const k = NAMED.find(([r]) => r.test(h))?.[1] ?? null;
  return k === "sector" && ABROAD.test(name) ? "overseas" : k;
}
