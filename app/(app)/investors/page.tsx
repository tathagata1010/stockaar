import Link from "next/link";
import { HolderRings } from "@/components/HolderRings";
import { InvestorSearch } from "@/components/InvestorSearch";
import { PageFooter } from "@/components/PageFooter";
import { StockLogo } from "@/components/StockLogo";
import { MoreRows } from "@/components/ui/More";
import { Panel } from "@/components/ui/Panel";
import { Tabbed } from "@/components/ui/Tabbed";
import { Faces } from "@/components/ui/Visuals";
import { biggestMoves, getInvestors, mayBeListed, promoterMoves, type Investor, type PromoterMove, type StakeMove } from "@/lib/investors";
import { holdersOf } from "@/lib/holders";
import { findOwners, KIND_WORDS } from "@/lib/owners";
import { getScanData } from "@/lib/scan-data";
import { formatCompactINR } from "@/lib/utils";
import { preview } from "@/lib/seo";

export const dynamic = "force-dynamic";
export const metadata = preview({
  title: "Big Investors: Who Owns Which NSE Stocks",
  description: "Search any large shareholder by name and see every NSE company where they hold 1% or more, what it is worth, and what they bought or sold last quarter. Free, from official filings.",
  alternates: { canonical: "/investors" },
});

type Props = { searchParams: Promise<{ q?: string | string[] }> };
const day = (s: string) => new Date(`${s}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export default async function InvestorsPage({ searchParams }: Props) {
  const raw = (await searchParams).q;
  const q = (Array.isArray(raw) ? raw[0] : raw ?? "").slice(0, 80).trim();
  const [investors, promoters, data] = await Promise.all([getInvestors(), promoterMoves(), getScanData().catch(() => null)]);
  const latest = investors.reduce((at, i) => (i.at > at ? i.at : at), "");
  const outside = investors.filter((i) => i.kind !== "promoter" && mayBeListed(i)).sort((a, b) => b.worth - a.worth);
  const people = outside.filter((i) => i.kind === "person").slice(0, 25);
  const funds = outside.filter((i) => i.kind !== "person").slice(0, 25);
  const { bought, sold } = biggestMoves(investors);
  const rings = !q && data ? holdersOf(outside.filter((i) => i.kind === "person"), data.results.rows) : null;
  const found = q ? findOwners(investors, q) : [];
  return (
    <main>
      <div className="page-head">
        <h1 className="t-hero">Big investors</h1>
        <p className="mt-1 max-w-2xl text-sm t-mid">Companies must name every outsider who holds 1% or more. Search any of them to see everything they hold.</p>
      </div>
      <InvestorSearch query={q} />
      {q ? (
        <section className="mt-8">
          <h2 className="t-h2">{found.length ? `${found.length === 40 ? "First 40" : found.length} ${found.length === 1 ? "name matches" : "names match"} “${q}”` : `No shareholder named “${q}”`}</h2>
          {found.length > 0 ? <div className="mt-3"><InvestorTable rows={found as Investor[]} /></div> : <p className="mt-2 max-w-2xl text-sm t-mid">{q.length < 3 ? "Type at least three letters." : "Only holdings of 1% or more are named in the filings, so a smaller holding will not show up. Try the surname alone."}</p>}
        </section>
      ) : investors.length === 0 ? (
        <p className="mt-8 text-sm t-muted">The ownership filings are being collected. Please check back shortly.</p>
      ) : (
        <div className="mt-6">
          {rings && <section className="card mb-6 p-4 sm:p-5"><h2 className="t-h3">How their companies have done</h2><p className="mb-3 mt-0.5 text-sm t-mid">The people who hold 1% or more of the most companies. What they paid is not known, so this is not what they made.</p><HolderRings data={rings} /></section>}
          <Tabbed label="Lists" items={[
            { id: "people", label: "People", content: <InvestorTable rows={people} /> },
            { id: "funds", label: "Funds and institutions", content: <InvestorTable rows={funds} /> },
            { id: "promoters", label: "Promoters", content: (
              <>
                <p className="mb-3 max-w-3xl text-sm t-mid">Promoters buying and selling their own company on the exchange in the past six months, from notices filed with NSE. See all <Link href="/scans/promoters-buying" className="underline underline-offset-2">buying</Link> or <Link href="/scans/promoters-selling" className="underline underline-offset-2">selling</Link>.</p>
                <div className="grid gap-4 lg:grid-cols-2"><OwnMoves title="Bought more" moves={promoters.bought} /><OwnMoves title="Sold some" moves={promoters.sold} /></div>
              </>
            ) },
            { id: "changes", label: "Changed last quarter", content: (
              <>
                <p className="mb-3 text-sm t-mid">Outside shareholders, in percent of the company. Largest amount of money first.</p>
                <div className="grid gap-4 lg:grid-cols-2"><Moves title="Raised their stake" moves={bought} /><Moves title="Cut their stake" moves={sold} /></div>
              </>
            ) },
          ]} />
        </div>
      )}
      {latest && <p className="mt-6 max-w-3xl t-caption">From each company&apos;s ownership filing with NSE, up to {day(latest)}, for the companies covered here. Holdings under 1% are not named, so real totals can be higher. Fund houses are added up from their named schemes. Two people can share a name. Worth is at the latest share price.</p>}
      <PageFooter page="investors" />
    </main>
  );
}

function InvestorTable({ rows }: { rows: Investor[] }) {
  return (
    <div className="overflow-x-auto card">
      <table className="data-table">
        <thead><tr><th>Shareholder</th><th className="!text-left">Type</th><th className="num">Companies</th><th className="num">Worth</th><th className="!text-left">Largest holdings</th></tr></thead>
        <MoreRows first={12} span={5}>
          {rows.map((i) => (
            <tr key={i.slug}>
              <td className="min-w-[180px] !whitespace-normal font-medium"><Link prefetch={false} href={`/investors/${i.slug}`} className="hover:underline">{i.name}</Link></td>
              <td className="whitespace-nowrap !text-left t-mid">{KIND_WORDS[i.kind]}</td>
              <td className="num">{i.stakes.length}</td>
              <td className="num whitespace-nowrap">{i.worth ? formatCompactINR(i.worth) : "—"}</td>
              <td className="min-w-[250px] !text-left t-mid"><span className="flex items-center gap-3"><Faces symbols={i.stakes.slice(0, 3).map((s) => s.symbol)} className="w-14 shrink-0" />{i.stakes.slice(0, 3).map((s) => `${s.symbol} ${s.pct.toFixed(1)}%`).join(", ")}</span></td>
            </tr>
          ))}
        </MoreRows>
      </table>
    </div>
  );
}

function OwnMoves({ title, moves }: { title: string; moves: PromoterMove[] }) {
  if (!moves.length) return null;
  return (
    <Panel title={title}>
      <ul className="-my-1 divide-y divide-hairline text-sm">
        {moves.slice(0, 8).map((m) => (
          <li key={m.symbol} className="flex items-center gap-3 py-2.5">
            <StockLogo symbol={m.symbol} size="sm" />
            <span className="min-w-0 flex-1"><Link prefetch={false} href={`/stock/${encodeURIComponent(m.symbol)}#shareholding`} className="font-medium hover:underline">{m.name}</Link><span className="block t-muted">last notice {day(m.last)}</span></span>
            <span className="shrink-0 text-right tabular-nums">{Math.abs(m.net).toFixed(2)}%<span className="block t-muted">about {formatCompactINR(m.worth)}</span></span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function Moves({ title, moves }: { title: string; moves: StakeMove[] }) {
  if (!moves.length) return null;
  return (
    <Panel title={title}>
      <ul className="-my-1 divide-y divide-hairline text-sm">
        {moves.slice(0, 8).map(({ investor, stake, change }) => (
          <li key={investor.slug + stake.symbol} className="flex items-center gap-3 py-2.5">
            <StockLogo symbol={stake.symbol} size="sm" />
            <span className="min-w-0 flex-1"><Link prefetch={false} href={`/investors/${investor.slug}`} className="font-medium hover:underline">{investor.name}</Link><span className="block t-muted">in <Link prefetch={false} href={`/stock/${encodeURIComponent(stake.symbol)}`} className="hover:underline">{stake.name}</Link></span></span>
            <span className="shrink-0 text-right tabular-nums">{change > 0 ? "+" : "−"}{Math.abs(change).toFixed(2)}<span className="block t-muted">now {stake.pct.toFixed(2)}%</span></span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
