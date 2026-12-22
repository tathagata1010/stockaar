import Link from "next/link";
import { notFound } from "next/navigation";
import { ComparePicker } from "@/components/ComparePicker";
import { PageFooter } from "@/components/PageFooter";
import { POPULAR_COMPARISONS, compareHref, compareSlug, parseCompareSlug } from "@/lib/compare";
import { getFundamentals, type Fundamentals } from "@/lib/fundamentals";
import { SYMBOL_META_BY_SYMBOL } from "@/lib/nse-symbols";
import { getQuote, type Quote } from "@/lib/upstox";
import { formatCompactINR, formatINR, formatPct } from "@/lib/utils";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ pair: string }> };
type Side = { quote: Quote | null; f: Fundamentals | null };

const POPULAR = new Set(POPULAR_COMPARISONS.map(([a, b]) => compareSlug(a, b)));

export async function generateMetadata({ params }: Props) {
  const pair = parseCompareSlug((await params).pair);
  if (!pair) return { title: "Compare stocks", robots: { index: false } };
  const [a, b] = [...pair].sort();
  const [A, B] = [SYMBOL_META_BY_SYMBOL[a], SYMBOL_META_BY_SYMBOL[b]];
  return {
    title: `${A.name} vs ${B.name}: Share Price and Fundamentals`,
    description: `${A.name} (${a}) vs ${B.name} (${b}): share price, P/E, P/B, ROE, debt, growth, dividend yield and market cap compared.`,
    alternates: { canonical: compareHref(a, b) },
    // ~280k pairs are possible. Only the curated ones are worth a search result.
    robots: { index: POPULAR.has(compareSlug(a, b)), follow: true },
  };
}

const fin = (v?: number | null): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const show = (v: number | null | undefined, format: (n: number) => string): string => {
  const n = fin(v);
  return n === null ? "—" : format(n);
};
const ratio = (n: number) => n.toFixed(2);
const fraction = (n: number) => `${(n * 100).toFixed(2)}%`;

const ROWS: { label: string; get: (s: Side) => string }[] = [
  { label: "Share price", get: (s) => show(s.quote?.lastPrice, formatINR) },
  { label: "Day change", get: (s) => show(s.quote?.changePct, formatPct) },
  { label: "52-week high", get: (s) => show(s.quote?.yearHigh ?? s.f?.yearHigh, formatINR) },
  { label: "52-week low", get: (s) => show(s.quote?.yearLow ?? s.f?.yearLow, formatINR) },
  { label: "Market cap", get: (s) => show(s.f?.marketCap, formatCompactINR) },
  { label: "P/E (trailing)", get: (s) => show(s.f?.trailingPE, ratio) },
  { label: "Price to book", get: (s) => show(s.f?.priceToBook, ratio) },
  { label: "EPS (trailing)", get: (s) => show(s.f?.trailingEps, formatINR) },
  { label: "Return on equity", get: (s) => show(s.f?.returnOnEquity, fraction) },
  { label: "Profit margin", get: (s) => show(s.f?.profitMargin, fraction) },
  { label: "Debt to equity", get: (s) => show(s.f?.debtToEquity, (n) => `${n.toFixed(1)}%`) },
  { label: "Revenue growth", get: (s) => show(s.f?.revenueGrowth, fraction) },
  { label: "Earnings growth", get: (s) => show(s.f?.earningsGrowth, fraction) },
  { label: "Dividend yield", get: (s) => show(s.f?.dividendYield, fraction) },
  { label: "Beta", get: (s) => show(s.f?.beta, ratio) },
];

async function load(symbol: string): Promise<Side> {
  const { exchange } = SYMBOL_META_BY_SYMBOL[symbol];
  const [quote, f] = await Promise.all([
    getQuote(symbol, exchange).catch(() => null),
    getFundamentals(symbol, exchange).catch(() => null),
  ]);
  return { quote, f };
}

function observations(a: string, b: string, A: Side, B: Side): string[] {
  const out: string[] = [];
  const compare = (x: number | null, y: number | null, text: (higher: string, lower: string) => string) => {
    if (x === null || y === null || x === y) return;
    out.push(x > y ? text(a, b) : text(b, a));
  };
  compare(fin(A.f?.marketCap), fin(B.f?.marketCap), (h, l) => `${h} is larger than ${l} by market cap.`);
  const [pa, pb] = [fin(A.f?.trailingPE), fin(B.f?.trailingPE)];
  if (pa !== null && pb !== null && pa > 0 && pb > 0) {
    compare(pa, pb, (h, l) => `${h} trades at a higher price relative to its trailing earnings than ${l}.`);
  }
  compare(fin(A.f?.returnOnEquity), fin(B.f?.returnOnEquity), (h, l) => `${h} reported a higher return on equity than ${l}.`);
  compare(fin(A.f?.dividendYield), fin(B.f?.dividendYield), (h, l) => `${h} has a higher dividend yield than ${l}.`);
  return out;
}

export default async function ComparePairPage({ params }: Props) {
  const pair = parseCompareSlug((await params).pair);
  if (!pair) notFound();
  const [a, b] = pair;

  const [A, B] = await Promise.all([load(a), load(b)]);
  const [ma, mb] = [SYMBOL_META_BY_SYMBOL[a], SYMBOL_META_BY_SYMBOL[b]];
  const notes = observations(a, b, A, B);

  return (
    <main className="space-y-8">
      <div>
        <h1 className="t-hero">{ma.name} vs {mb.name}</h1>
        <p className="mt-2 max-w-2xl text-sm t-mid">
          {ma.sector === mb.sector
            ? `Both companies are in the ${ma.sector} sector.`
            : `${ma.name} is in ${ma.sector} and ${mb.name} is in ${mb.sector}, so some ratios are not directly comparable.`}
        </p>
      </div>
      <ComparePicker key={a + b} first={a} second={b} />
      <div className="surface overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-hairline text-left">
              <th scope="col" className="p-3 font-medium t-muted">Metric</th>
              {[a, b].map((s) => (
                <th key={s} scope="col" className="p-3 text-right">
                  <Link href={`/stock/${s}`} className="font-semibold text-brand hover:underline">{s}</Link>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROWS.map((row) => (
              <tr key={row.label} className="border-b border-hairline last:border-0">
                <th scope="row" className="p-3 text-left font-normal t-mid">{row.label}</th>
                <td className="p-3 text-right tabular-nums">{row.get(A)}</td>
                <td className="p-3 text-right tabular-nums">{row.get(B)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {notes.length > 0 && (
        <section>
          <h2 className="t-h2">How they differ</h2>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm t-mid">
            {notes.map((n) => <li key={n}>{n}</li>)}
          </ul>
          <p className="mt-3 text-xs t-muted">
            These describe reported figures. They are not a view on which stock to own.
          </p>
        </section>
      )}
      <PageFooter kind="market" page="compare-pair" />
    </main>
  );
}
