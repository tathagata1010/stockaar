import { PairBars, middleOf } from "@/components/charts/Compare";
import { getTechnicals } from "@/lib/technical-universe";
import type { Sector } from "@/lib/nse-symbols";
import { getUniverse, type UniverseRow } from "@/lib/universe";
import { groupWords, peerGroup } from "@/lib/peer-group";

type Measure = {
  question: string;
  /** The figure in words a first-time investor can picture. */
  say: (v: number) => string;
  short: (v: number) => string;
  /** How the company compares, from most to least: "Faster than most". */
  words: [more: string, less: string];
  /** What a full bar stands for, when it is not the larger of the two. */
  top?: number;
  get: (r: UniverseRow) => number | null | undefined;
  skipLenders?: boolean;
};

const pct = (v?: number) => (typeof v === "number" ? v * 100 : null);
const whole = (v: number) => Math.round(Math.abs(v)).toLocaleString("en-IN");
const growth = (what: string) => (v: number) => (v > 1000 ? `${what} is over ten times last year's, which was close to zero` : `${what} ${v >= 0 ? "rose" : "fell"} ${whole(v)}% in a year`);
const percent = (v: number) => (v > 1000 ? "Over 1,000%" : `${Math.round(v)}%`);

function measures(snap: Awaited<ReturnType<typeof getTechnicals>>): Measure[] {
  return [
    { question: "Is it selling more?", say: growth("Sales"), short: percent, words: ["Faster", "Slower"], get: (r) => pct(r.fundamentals?.revenueGrowth) },
    { question: "Is it earning more?", say: growth("Profit"), short: percent, words: ["Faster", "Slower"], get: (r) => pct(r.fundamentals?.earningsGrowth) },
    { question: "Does it use money well?", say: (v) => (v >= 0 ? `Earns ₹${whole(v)} a year on every ₹100 of shareholders' money` : `Loses ₹${whole(v)} a year on every ₹100 of shareholders' money`), short: (v) => `₹${Math.round(v)}`, words: ["Better", "Worse"], get: (r) => pct(r.fundamentals?.returnOnEquity) },
    { question: "Is the share expensive?", say: (v) => `You pay ₹${v.toFixed(v < 10 ? 1 : 0)} for every ₹1 of yearly profit`, short: (v) => `₹${v.toFixed(v < 10 ? 1 : 0)}`, words: ["Costlier", "Cheaper"], get: (r) => (r.fundamentals?.trailingPE && r.fundamentals.trailingPE > 0 ? r.fundamentals.trailingPE : null) },
    { question: "Does it owe a lot?", say: (v) => (v < 1 ? "Owes almost nothing" : `Owes ₹${whole(v)} for every ₹100 its shareholders own`), short: (v) => `₹${Math.round(v)}`, words: ["More", "Less"], get: (r) => r.fundamentals?.debtToEquity, skipLenders: true },
    { question: "Is the share price doing well?", say: (v) => `Its price has beaten ${Math.round(v)} in 100 stocks lately`, short: (v) => String(Math.round(v)), words: ["Stronger", "Weaker"], top: 100, get: (r) => snap?.rows[r.entry.symbol]?.strength },
  ];
}

/** "Typical bank" reads better than "typical Banks company". */
const ONE: Partial<Record<Sector, string>> = { Banks: "bank", NBFC: "lender", Insurance: "insurer", Realty: "builder", Infrastructure: "builder", Telecom: "telecom company", "Capital Goods": "equipment maker", Other: "company here" };
export const typicalOf = (s: Sector) => `typical ${ONE[s] ?? `${/^(IT|FMCG)$/.test(s) ? s : s.toLowerCase()} company`}`;

/** The words under the section title: "Titan Company beside a typical company in Gems, Jewellery and Watches". */
export function besideWords(symbol: string, sector: Sector): string {
  const g = peerGroup(symbol, MIN_GROUP);
  if (!g) return "beside the few companies that do the same thing";
  return g.level === "sector" ? `beside a ${typicalOf(sector)}` : `beside a typical company in ${g.name}`;
}

/** A "typical" company needs a few others for the middle one to mean something. */
const MIN_GROUP = 5;

/** One company beside a typical one from its industry: two bars and a plain answer for each question. */
export async function SectorPosition({ symbol, sector }: { symbol: string; sector: Sector }) {
  const [universe, snap] = await Promise.all([getUniverse(), getTechnicals()]);
  const group = peerGroup(symbol, MIN_GROUP);
  if (!group) return null;
  const members = new Set(group.members);
  const peers = universe.filter((r) => members.has(r.entry.symbol));
  const own = peers.find((r) => r.entry.symbol === symbol);
  if (!own || peers.length < MIN_GROUP) return null;
  const lender = sector === "Banks" || sector === "NBFC" || sector === "Insurance";

  const rows = measures(snap).flatMap((m) => {
    const mine = m.get(own);
    if (typeof mine !== "number" || !Number.isFinite(mine) || (lender && m.skipLenders)) return [];
    const all = peers.map(m.get).filter((v): v is number => typeof v === "number" && Number.isFinite(v)).sort((a, b) => b - a);
    if (all.length < MIN_GROUP) return [];
    return [{ m, mine, all, place: standing(mine, all, m.words) }];
  });
  if (!rows.length) return null;

  return (
    <div>
      <ul className="max-md:card max-md:divide-y max-md:divide-hairline md:grid md:grid-cols-2 md:gap-4 xl:grid-cols-3">
        {rows.map(({ m, mine, all, place }) => (
          <li key={m.question} className="p-4 md:card md:p-5">
            <h3 className="text-sm t-muted">{m.question}</h3>
            <p className="mt-0.5 font-semibold md:t-h2">{place}</p>
            <div className="mt-2.5 md:mt-4"><PairBars mine={mine} typical={middleOf(all)} format={m.short} top={m.top} /></div>
            <p className="mt-2 text-sm t-mid md:mt-3">{m.say(mine)}.</p>
          </li>
        ))}
      </ul>
      <p className="mt-3 max-w-3xl t-caption">The typical rival is the one in the middle of {groupWords(group, peers.length)}{group.level !== "sector" ? ", grouped as NSE classifies them" : ""}. Growth compares the latest quarter with a year ago.</p>
    </div>
  );
}

/** Where a figure falls among the others, highest first. */
export function standing(mine: number, all: number[], [more, less]: [string, string]): string {
  const above = all.filter((v) => v > mine).length;
  const below = all.filter((v) => v < mine).length;
  const others = all.length - 1;
  const n = above + 1;
  if (above >= others * 0.4 && below >= others * 0.4) return `About the same as most (${n} of ${all.length})`;
  const [word, count] = below > above ? [more, below] : [less, above];
  return count === others ? `${word} than all ${others} others` : `${word} than ${count} of the ${others} others`;
}
