import Link from "next/link";
import { notFound } from "next/navigation";
import { HistoryChart } from "@/components/charts/HistoryChart";
import { ComparePicker } from "@/components/ComparePicker";
import { PageFooter } from "@/components/PageFooter";
import { StockLogo } from "@/components/StockLogo";
import { Panel } from "@/components/ui/Panel";
import { compareTable, compareWords, type CompareSide } from "@/lib/compare-table";
import { POPULAR_COMPARISONS, compareHref, compareSlug, parseCompareSlug } from "@/lib/compare";
import { companyMetrics } from "@/lib/company-metrics";
import { getFundamentals } from "@/lib/fundamentals";
import { getFiled } from "@/lib/filed-results";
import { SYMBOL_META_BY_SYMBOL } from "@/lib/nse-symbols";
import { getScanData } from "@/lib/scan-data";
import { getStatements } from "@/lib/statements";
import { buildRowFromParts, getUniverse, type UniverseRow } from "@/lib/universe";
import { getQuote } from "@/lib/upstox";
import { cn } from "@/lib/utils";
import { preview } from "@/lib/seo";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ pair: string }> };

const POPULAR = new Set(POPULAR_COMPARISONS.map(([a, b]) => compareSlug(a, b)));
const nameOf = (s: string) => SYMBOL_META_BY_SYMBOL[s].name;

export async function generateMetadata({ params }: Props) {
  const symbols = parseCompareSlug((await params).pair)?.sort();
  if (!symbols) return { title: "Compare stocks", robots: { index: false } };
  const title = symbols.length === 2 ? `${nameOf(symbols[0])} vs ${nameOf(symbols[1])}: Share Price and Fundamentals` : `${symbols.join(" vs ")}: ${symbols.length} Companies Compared`;
  return preview({
    title,
    description: `${symbols.map((s) => `${nameOf(s)} (${s})`).join(" vs ")}: price, P/E, growth, return on capital, debt, accounts and market cap side by side.`,
    alternates: { canonical: compareHref(...symbols) },
    // Millions of sets are possible. Only the curated pairs are worth a search result.
    robots: { index: POPULAR.has(compareSlug(...symbols)), follow: true },
  });
}

/** One company fetched directly, for when the market-wide snapshot is missing or still being built. */
async function rowFor(symbol: string): Promise<UniverseRow> {
  const entry = SYMBOL_META_BY_SYMBOL[symbol];
  const [quote, fundamentals, statements, filed] = await Promise.all([
    getQuote(symbol, entry.exchange).catch(() => null),
    getFundamentals(symbol, entry.exchange).catch(() => null),
    getStatements().catch(() => null),
    getFiled(),
  ]);
  const years = statements?.[symbol];
  return { ...buildRowFromParts(entry, quote, fundamentals), metrics: years ? companyMetrics(years, fundamentals, entry.sector, filed[symbol]) : null };
}

const TONES = ["d1", "d2", "d3", "d4"] as const, BG = ["bg-d1", "bg-d2", "bg-d3", "bg-d4"];
/** The past year of up to four of them, each starting at 100. */
function yearLines(sides: CompareSide[], asOf: number) {
  const full = sides.flatMap((s) => (s.scan && s.scan.r1y !== null && s.scan.sp.length >= 30 ? [{ symbol: s.row.entry.symbol, name: s.row.entry.name, line: s.scan.sp, end: 100 + s.scan.r1y }] : [])).slice(0, TONES.length);
  if (full.length < 2) return null;
  const n = Math.min(...full.map((x) => x.line.length));
  const points = Array.from({ length: n }, (_, i) => ({
    t: asOf - 365 * 86_400_000 * (1 - i / (n - 1)),
    ...Object.fromEntries(full.map((x) => [x.symbol, Number(((x.line[Math.round((i / (n - 1)) * (x.line.length - 1))] / x.line[0]) * 100).toFixed(1))])),
  })) as ({ t: number } & Record<string, number>)[];
  return { points, sides: full };
}

/** Who did better, and whether anyone made money. */
function yearSays(shown: { name: string; end: number }[], asked: number): string {
  const [best] = [...shown].sort((a, b) => b.end - a.end), two = shown.length === 2;
  const lost = shown.every((x) => x.end < 100) ? `, though ${two ? "both" : "all of them"} lost money` : "";
  return `${best.name} did ${two ? "better" : "best"}${lost}.${shown.length < asked ? " These are the largest four that have traded for a year." : ""}`;
}

export default async function ComparePairPage({ params }: Props) {
  const symbols = parseCompareSlug((await params).pair);
  if (!symbols) notFound();
  const [universe, scans, filed] = await Promise.all([getUniverse().catch(() => []), getScanData().catch(() => null), getFiled()]);
  const bySymbol = new Map(universe.map((r) => [r.entry.symbol, r] as const));
  const sides: CompareSide[] = (await Promise.all(symbols.map(async (s) => ({ row: bySymbol.get(s) ?? (await rowFor(s)), scan: scans?.results.rows[s], filed: filed[s] }))))
    // Largest first, so the order means something.
    .sort((a, b) => (b.row.fundamentals?.marketCap ?? 0) - (a.row.fundamentals?.marketCap ?? 0));
  const groups = compareTable(sides);
  const words = compareWords(sides);
  const lines = scans && yearLines(sides, scans.snap.asOf);
  const sectors = [...new Set(sides.map((s) => s.row.entry.sector))];

  return (
    <main className="space-y-8">
      <div>
        <h1 className="t-hero">{symbols.length === 2 ? `${nameOf(symbols[0])} vs ${nameOf(symbols[1])}` : `${symbols.length} companies side by side`}</h1>
        <p className="mt-2 max-w-2xl text-sm t-mid">
          {sectors.length === 1 ? `${sides.length === 2 ? "Both" : "All"} are in the ${sectors[0]} sector.` : `They come from different sectors (${sectors.join(", ")}), so some lines are not a fair comparison.`}
        </p>
      </div>
      <ComparePicker key={compareSlug(...symbols)} symbols={sides.map((s) => s.row.entry.symbol)} />
      <div className="swipe grid gap-4 lg:grid-cols-5 max-sm:[&>*]:!basis-[88%]">
        {lines && (
          <Panel className="lg:col-span-3" title="₹100 in each, a year ago" lead={yearSays(lines.sides, sides.length)}>
            <HistoryChart points={lines.points} series={lines.sides.map((x, i) => ({ key: x.symbol, label: x.name, tone: TONES[i] }))} />
            <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">{lines.sides.map((x, i) => <span key={x.symbol} className="inline-flex items-center gap-1.5"><span aria-hidden className={cn("h-0.5 w-4", BG[i])} />{x.name} <span className="font-medium tabular-nums">₹{Math.round(x.end)}</span></span>)}</p>
          </Panel>
        )}
        {words.length > 0 && (
          <Panel className={lines ? "lg:col-span-2" : "lg:col-span-5"} title="How they differ">
            <ul className="-my-2 divide-y divide-hairline text-sm leading-relaxed">{words.map((w) => <li key={w} className="py-2.5">{w}</li>)}</ul>
          </Panel>
        )}
      </div>
      <section>
        <div className="card overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col" className="sticky left-0 z-10">Largest first</th>
                {sides.map(({ row: { entry } }) => (
                  <th key={entry.symbol} scope="col" className="num min-w-[92px] align-bottom sm:min-w-[112px]">
                    <Link href={`/stock/${encodeURIComponent(entry.symbol)}`} className="inline-flex flex-col items-end gap-1.5 font-semibold text-ink hover:underline"><StockLogo symbol={entry.symbol} size="sm" />{entry.symbol}</Link>
                  </th>
                ))}
              </tr>
            </thead>
            {groups.map((g) => (
              <tbody key={g.title}>
                <tr><td role="rowheader" colSpan={sides.length + 1} className="!pt-5 font-semibold"><span className="sticky left-3">{g.title}</span></td></tr>
                {g.lines.map((l) => (
                  <tr key={l.label}>
                    <td role="rowheader" className="sticky left-0 z-10 w-[118px] min-w-[118px] !whitespace-normal bg-card !pr-1 sm:w-auto sm:min-w-[190px]">
                      {l.label}{l.hint && <span className="block t-caption sm:ml-2 sm:inline">{l.hint}</span>}
                    </td>
                    {l.cells.map((c, i) => (
                      <td key={sides[i].row.entry.symbol} className={cn("num", c.best && "font-semibold", c.text.length > 14 && "max-sm:!whitespace-normal")}>
                        <span className="flex flex-col items-end gap-1 sm:flex-row-reverse sm:items-center sm:gap-3">
                          <span>{c.text}{c.best && <span className="sr-only"> (strongest)</span>}</span>
                          {c.size !== undefined && <span aria-hidden className="block h-1.5 w-full max-w-24 rounded-full bg-bg-2"><span className={cn("bar-in from-right ml-auto block h-full rounded-full", c.best ? "bg-d1" : "bg-border-strong")} style={{ width: `${c.size}%` }} /></span>}
                        </span>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        </div>
        <p className="mt-3 t-caption">Each bar is that company's figure against the largest on the line. Blue marks the strongest, which for price and debt is the smallest. These are reported figures, not a view on which stock to own.</p>
      </section>
      <PageFooter page="compare-pair" />
    </main>
  );
}
