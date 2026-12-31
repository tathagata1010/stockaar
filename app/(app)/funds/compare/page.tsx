import Link from "next/link";
import { FundNote, Pct } from "@/components/funds/bits";
import { Pairs, PickFunds, Versus, type Side } from "@/components/funds/Versus";
import { PageFooter } from "@/components/PageFooter";
import { getFundBook } from "@/lib/funds/data";
import { KIND, RISKS } from "@/lib/funds/kinds";
import { getFundPrices } from "@/lib/funds/prices";
import type { Fund } from "@/lib/funds/types";
import { costOf, seriesOf, sipMade, SPANS, stretches, trackOf, worstFall, YARDSTICK, type Book } from "@/lib/funds/view";
import { cn, formatCompactINR } from "@/lib/utils";
import { preview } from "@/lib/seo";

export const dynamic = "force-dynamic";
type Props = { searchParams: Promise<{ f?: string | string[] }> };
const chosen = (book: Book, f: string | string[] | undefined): Fund[] => [...new Set(String(f ?? "").split(","))].flatMap((id) => book.byId.get(id) ?? []).slice(0, 4);
export async function generateMetadata({ searchParams }: Props) {
  const list = chosen(await getFundBook(), (await searchParams).f);
  return preview({ title: list.length > 1 ? `${list.map((f) => f.n).join(" vs ")}`.slice(0, 110) : "Compare Mutual Funds Side by Side", description: "Set up to four mutual funds side by side: what a real SIP became in each, returns against their index, yearly charges, size and worst falls. Free, no login.", alternates: { canonical: "/funds/compare" } });
}
/** A row, with the better figure in bold where one can be called better. */
type Row = { label: string; cells: React.ReactNode[]; lead?: number };
const best = (v: (number | null)[], low = false): number => { const have = v.filter((x): x is number => x !== null); if (have.length < 2 || have.every((x) => x === have[0])) return -1; return v.indexOf(low ? Math.min(...have) : Math.max(...have)); };

export default async function CompareFundsPage({ searchParams }: Props) {
  const book = await getFundBook(), list = chosen(book, (await searchParams).f), prices = list.length ? await getFundPrices() : null;
  const big = (k: string, n = 0) => book.funds.filter((f) => f.k === k).sort((a, b) => (b.size ?? 0) - (a.size ?? 0))[n], nifty = book.byId.get(YARDSTICK);
  const pairs = ([[nifty, big("large-cap"), "Copying the index, or paying someone to pick from it"], [big("flexi-cap"), big("flexi-cap", 1), "The two largest flexi cap funds"], [big("mid-cap"), big("small-cap"), "Mid-sized companies, or small ones"], [big("elss"), big("elss", 1), "The two largest tax saver funds"]] as [Fund | undefined, Fund | undefined, string][]).flatMap(([a, b, why]) => (a && b ? [{ a: a.n, b: b.n, ids: [a.id, b.id] as [string, string], why, now: [a, b].map((f) => (f.yd[2] === null ? null : 100 * (1 + f.yd[2] / 100) ** 5)) }] : []));
  const looked = list.map((f) => { const s = prices && seriesOf(prices, f.id); return { f, fall: s ? worstFall(s) : null, three: s ? stretches(s, 3) : null, sip: Object.fromEntries(SPANS.flatMap((y) => { const m = s && sipMade(s, y); return m ? [[y, m]] : []; })) as Side["sip"] }; });
  const num = (label: string, v: (number | null)[], show: (n: number, i: number) => React.ReactNode, low = false): Row => ({ label, cells: v.map((x, i) => (x === null ? <span key={i} className="t-muted">–</span> : show(x, i))), lead: best(v, low) });
  const rows: Row[] = [
    { label: "Kind", cells: list.map((f) => <Link key={f.id} href={`/funds/category/${f.k}`} className="underline-offset-4 hover:underline">{KIND[f.k].name}</Link>) },
    ...SPANS.map((y, i) => num(y === 1 ? "One year" : `${y} years, a year`, list.map((f) => f.yd[i]), (n) => <Pct v={n} />)),
    { label: "Its index, 5 years", cells: list.map((f) => (f.yb[2] === null ? "–" : `${f.yb[2].toFixed(1)}%`)) },
    num("Charges a year", list.map(costOf), (n) => `${n.toFixed(2)}%`, true),
    num("Deepest fall", looked.map((x) => x.fall?.change ?? null), (n) => `${n.toFixed(0)}%`),
    num("Worst three years, a year", looked.map((x) => x.three?.low ?? null), (n) => <Pct v={n} />),
    { label: "Money in it", cells: list.map((f) => (f.size === null ? "–" : formatCompactINR(f.size * 1e7))) },
    { label: "SEBI's risk scale", cells: list.map((f) => RISKS[f.risk]) },
    { label: "Measured against", cells: list.map((f) => trackOf(f.b)?.name ?? f.b) },
  ];
  const same = list.length > 1 && new Set(list.map((f) => f.k)).size > 1;
  return (
    <main>
      <div className="page-head !mb-4"><h1 className="t-hero">Compare funds</h1><p className="mt-1 text-sm t-mid">Up to four, side by side.</p></div>
      <PickFunds ids={list.map((f) => f.id)} names={list.map((f) => f.n)} />
      {list.length ? (
        <>
          <div className="mt-4"><Versus key={list.map((f) => f.id).join()} sides={looked.map(({ f, sip }) => ({ id: f.id, name: f.n, sip }))} /></div>
          {same && <p className="mt-4 text-sm t-mid">These are different kinds of fund. A higher return can simply mean more was at risk, so look at the deepest fall too.</p>}
          <div className="card mt-4 overflow-x-auto">
            <table className="w-full text-sm" style={{ minWidth: 92 + list.length * 126 }}>
              <thead><tr className="border-b border-hairline"><th className="sticky left-0 z-[1] w-24 bg-card p-3 pr-1 text-left font-normal t-muted sm:w-40">{list.length > 1 ? "Bold is the better figure" : ""}</th>{list.map((f) => <th key={f.id} className="p-3 text-left align-bottom font-semibold leading-snug"><Link href={`/funds/${f.id}`} className="hover:underline">{f.n}</Link></th>)}</tr></thead>
              <tbody>{rows.map((r) => <tr key={r.label} className="border-b border-hairline last:border-0"><th scope="row" className="sticky left-0 z-[1] bg-card p-3 pr-1 text-left font-normal t-mid">{r.label}</th>{r.cells.map((c, i) => <td key={i} className={cn("p-3 tabular-nums", r.lead === i && "font-bold")}>{c}</td>)}</tr>)}</tbody>
            </table>
          </div>
        </>
      ) : <section className="mt-6"><h2 className="t-h3">Or start with these</h2><p className="mb-3 mt-0.5 text-sm t-mid">Picked by size and kind, not by return. The bars show ₹100 after five years in each.</p><Pairs list={pairs} /></section>}
      <FundNote day={book.day} costsOn={book.costsOn} />
      <PageFooter page="fund-compare" />
    </main>
  );
}
