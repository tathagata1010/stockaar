import Link from "next/link";
import { StockLogo } from "@/components/StockLogo";
import { Panel } from "@/components/ui/Panel";
import { Tabbed } from "@/components/ui/Tabbed";
import { Delta } from "@/components/ui/StockCells";
import { PageFooter } from "@/components/PageFooter";
import { Spark } from "@/components/ui/MiniCharts";
import { companiesOf, effectWords, getMaterials, MATERIALS, moveWords, type Material, type MaterialPrice } from "@/lib/materials";
import { getTechnicals } from "@/lib/technical-universe";
import { getUniverse } from "@/lib/universe";
import { preview } from "@/lib/seo";

export const dynamic = "force-dynamic";
export const metadata = preview({
  title: "Raw Material Prices and the Stocks They Move",
  description: "Crude oil, the dollar, gold, copper, cotton, palm oil and sugar in rupees, with the NSE companies that pay for each one and the ones that earn from it. Free.",
  alternates: { canonical: "/materials" },
});

const SHOWN = 8;
const price = (v: number) => v.toLocaleString("en-IN", { maximumFractionDigits: v < 1000 ? 2 : 0 });
const signed = (v: number, digits = 0) => { const n = Number(v.toFixed(digits)); return `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toFixed(digits)}%`; };

export default async function MaterialsPage() {
  const [prices, technicals, universe] = await Promise.all([getMaterials(), getTechnicals().catch(() => null), getUniverse().catch(() => [])]);
  const rows = MATERIALS.flatMap((m) => { const p = prices.find((x) => x.id === m.id); return p ? [{ m, p }] : []; }).sort((a, b) => Math.abs(b.p.m3) - Math.abs(a.p.m3));
  const size = new Map(universe.map((r) => [r.entry.symbol, r.fundamentals?.marketCap ?? 0]));
  const since = (symbol: string) => technicals?.rows[symbol]?.r3m ?? null;
  return (
    <main>
      <div className="page-head">
        <h1 className="t-hero">Raw materials</h1>
        <p className="mt-1 max-w-2xl text-sm t-mid">What companies pay for, and what they sell.<span className="max-sm:hidden"> When one of these prices moves, their costs or income can follow a quarter or two later.</span></p>
      </div>
      {rows.length === 0 ? <p className="mt-8 text-sm t-muted">Prices are not loading right now. Please check back shortly.</p> : (
        <>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {rows.map(({ m, p }) => (
              <li key={m.id}>
                <a href={`#${m.id}`} className="card block h-full p-4">
                  <span className="flex items-baseline justify-between gap-3"><span className="font-semibold">{m.name}</span><Delta value={p.m3} className="font-medium" /></span>
                  <span className="mt-0.5 block text-xs t-muted">{price(p.last)} {m.unit}</span>
                  <span className="mt-3 block"><Spark values={p.spark} /></span>
                  <span className="mt-3 flex gap-5 text-xs t-muted"><span>Month <Delta value={p.m1} /></span><span>Year <Delta value={p.y1} /></span></span>
                </a>
              </li>
            ))}
          </ul>
          <p className="mt-2 max-w-3xl t-caption">Large figures are three-month changes, largest first, in rupees, because a company here pays for the material and for the dollar. World futures prices from Yahoo Finance, up to {new Date(Math.max(...rows.map((r) => r.p.at))).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" })}. Prices in India also carry duty and freight.</p>
          <h2 className="mb-3 mt-8 t-h2">Who it touches</h2>
          <Tabbed label="Material" items={rows.map(({ m, p }) => ({ id: m.id, label: m.name, content: <OneMaterial m={m} p={p} size={size} since={since} /> }))} />
        </>
      )}
      <p className="mt-4 max-w-3xl t-caption">Companies are grouped by NSE&apos;s industry classification. Many fix prices ahead or pass a rise on to customers, so check the latest results before drawing a conclusion.</p>
      <PageFooter page="materials" />
    </main>
  );
}

function OneMaterial({ m, p, size, since }: { m: Material; p: MaterialPrice; size: Map<string, number>; since: (symbol: string) => number | null }) {
  const side = (title: string, pays: boolean, groups: Material["buyers"]) => groups.length > 0 && (
    <div className="min-w-0">
      <h4 className="text-sm font-semibold">{title}</h4>
      <p className="mt-0.5 text-sm t-muted">{effectWords(pays, p.m3)}</p>
      <div className="mt-3 space-y-5">
        {groups.map((g) => {
          const all = companiesOf(g).sort((a, b) => (size.get(b.symbol) ?? 0) - (size.get(a.symbol) ?? 0));
          return (
            <div key={g.who}>
              <p className="text-sm"><span className="font-medium">{g.who}</span><span className="t-muted">: {g.why.charAt(0).toLowerCase() + g.why.slice(1)}</span></p>
              <ul className="mt-2 flex flex-wrap gap-1.5 text-sm">
                {all.slice(0, SHOWN).map((c) => {
                  const r = since(c.symbol);
                  return <li key={c.symbol}><Link prefetch={false} href={`/stock/${encodeURIComponent(c.symbol)}`} className="pill max-w-full !pl-1"><StockLogo symbol={c.symbol} size="xs" /><span className="truncate">{c.name}</span>{r !== null && <span className={`tabular-nums ${Math.abs(r) < 0.5 ? "t-muted" : r > 0 ? "text-accent" : "text-danger"}`}>{signed(r)}</span>}</Link></li>;
                })}
                {all.length > SHOWN && <li className="self-center px-1 t-muted">and {all.length - SHOWN} smaller</li>}
              </ul>
            </div>
          );
        })}
      </div>
    </div>
  );
  return (
    <Panel title={`${m.name} ${moveWords(p)}`} note={`Beside each company: its share price over three months.${m.note ? ` ${m.note}` : ""}`}>
      <div className="grid gap-x-12 gap-y-8 lg:grid-cols-2">{side("Pay for it", true, m.buyers)}{side("Earn from it", false, m.sellers)}</div>
    </Panel>
  );
}
