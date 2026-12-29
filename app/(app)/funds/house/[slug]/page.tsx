import Link from "next/link";
import { notFound } from "next/navigation";
import { Finder } from "@/components/funds/Finder";
import { crore, FundNote } from "@/components/funds/bits";
import { PageFooter } from "@/components/PageFooter";
import { StockLogo } from "@/components/StockLogo";
import { Panel } from "@/components/ui/Panel";
import { Tabbed } from "@/components/ui/Tabbed";
import { CountBars, StatTile } from "@/components/ui/Visuals";
import { getFundBook } from "@/lib/funds/data";
import { GROUPS, KIND } from "@/lib/funds/kinds";
import { asSlim } from "@/lib/funds/slim";
import { ahead, ownerSlugOf } from "@/lib/funds/view";
import { getInvestors } from "@/lib/investors";
import { formatCompactINR } from "@/lib/utils";
import { preview } from "@/lib/seo";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };
const find = async (slug: string) => { const book = await getFundBook(); return { book, h: book.houses.find((x) => x.slug === slug) ?? null }; };
export async function generateMetadata({ params }: Props) {
  const { h } = await find((await params).slug);
  return h ? preview({ title: `${h.name} Mutual Fund: All ${h.count} Schemes and Their Returns`, description: `Every ${h.name} mutual fund with its returns, its index, what it charges a year and how much money is in it, and the companies the house owns most of. Free, no login.`, alternates: { canonical: `/funds/house/${h.slug}` } }) : {};
}
export default async function HousePage({ params }: Props) {
  const { book, h } = await find((await params).slug);
  if (!h) notFound();
  const list = book.funds.filter((f) => f.h === h.name), shares = list.filter((f) => KIND[f.k].group === "shares"), won = ahead(shares, 5), first = list.filter((f) => f.yd[2] !== null).sort((a, b) => b.yd[2]! - a.yd[2]!).slice(0, 20).map(asSlim), top = [...list].sort((a, b) => (b.size ?? 0) - (a.size ?? 0))[0];
  const owner = (await getInvestors().catch(() => [])).find((i) => i.slug === ownerSlugOf(h.slug)) ?? null, stakes = owner?.stakes.filter((s) => s.worth).sort((a, b) => b.worth! - a.worth!).slice(0, 12) ?? [];
  const sizes = GROUPS.map((g) => ({ label: g.id === "others" ? "Overseas and others" : g.name, count: list.filter((f) => KIND[f.k].group === g.id).reduce((sum, f) => sum + (f.size ?? 0), 0) })).filter((r) => r.count > 0).sort((a, b) => b.count - a.count);
  return (
    <main>
      <div className="page-head !mb-4">
        <p className="text-sm t-mid"><Link href="/funds#houses" className="inline-flex min-h-10 items-center hover:underline">Fund houses</Link></p>
        <h1 className="t-hero">{h.name} Mutual Fund</h1>
        <p className="mt-1 text-sm t-mid">Number {book.houses.indexOf(h) + 1} of {book.houses.length} by the money it looks after.</p>
      </div>
      <div className="mb-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <StatTile value={String(h.count)} label={h.count === 1 ? "Fund" : "Funds"} />
        <StatTile value={formatCompactINR(h.size * 1e7)} label="Money in them" />
        <StatTile value={won.of ? `${won.ahead} of ${won.of}` : "–"} label="Beat their index" note="Its share funds, over five years" />
        <StatTile value={formatCompactINR((top.size ?? 0) * 1e7)} label="In its largest" note={top.n} href={`/funds/${top.id}`} />
      </div>
      <Tabbed label={`About ${h.name}`} items={[
        { id: "funds", label: "Its funds", count: h.count, content: <Finder fixed={{ house: h.slug }} first={first.length ? first : undefined} /> },
        ...(stakes.length ? [{ id: "owns", label: "Companies it owns", count: owner!.stakes.length, content: (
          <Panel title="Its largest holdings" lead="All its funds together, where they hold 1% of a company or more. From the companies' own filings.">
            <ul className="grid gap-x-8 sm:grid-cols-2">{stakes.map((s) => <li key={s.symbol} className="border-b border-hairline"><Link href={`/stock/${encodeURIComponent(s.symbol)}#shareholding`} prefetch={false} className="group flex min-h-14 items-center gap-3 py-1.5"><StockLogo symbol={s.symbol} size="sm" /><span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium group-hover:underline">{s.name}</span><span className="block text-xs t-muted">{s.pct.toFixed(1)}% of the company</span></span><span className="text-sm font-semibold tabular-nums">{formatCompactINR(s.worth!)}</span></Link></li>)}</ul>
            <Link href={`/investors/${owner!.slug}`} className="btn-ghost mt-4">All {owner!.stakes.length} companies, and what changed</Link>
          </Panel>
        ) }] : []),
        { id: "a-z", label: "A to Z", content: (
          <Panel title={`Every ${h.name} fund, A to Z`}>
            <ul className="grid gap-x-8 sm:grid-cols-2">{[...list].sort((a, b) => a.n.localeCompare(b.n)).map((f) => <li key={f.id}><Link href={`/funds/${f.id}`} prefetch={false} className="flex min-h-10 items-center py-1 text-sm hover:underline">{f.n}</Link></li>)}</ul>
          </Panel>
        ) },
        { id: "mix", label: "Where the money is", content: <Panel title="By what its funds hold" lead={`${crore(h.size)} in all.`}><div className="max-w-xl"><CountBars rows={sizes} format={(n) => crore(n)} /></div></Panel> },
      ]} />
      <FundNote day={book.day} costsOn={book.costsOn} />
      <PageFooter page="fund-list" />
    </main>
  );
}
