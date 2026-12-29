import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { FundNote, HouseMark, crore } from "@/components/funds/bits";
import { FundSearch, YourFunds } from "@/components/funds/FundSearch";
import { FundSwarm, type SwarmDot, type SwarmView } from "@/components/funds/FundSwarm";
import { KindRows } from "@/components/funds/KindRows";
import { PageFooter } from "@/components/PageFooter";
import { MoreItems } from "@/components/ui/More";
import { Tabbed } from "@/components/ui/Tabbed";
import { getFundBook } from "@/lib/funds/data";
import { GROUPS, KIND } from "@/lib/funds/kinds";
import { ahead, costOf, groupList, groupsOf, median, twoCosts, type Book } from "@/lib/funds/view";
import { oncePer } from "@/lib/market-days";
import { money } from "@/lib/calc/say";
import { sipFutureValue } from "@/lib/calculators";
import { preview } from "@/lib/seo";

export const dynamic = "force-dynamic";
export const metadata = preview({
  title: "Mutual Funds in India: Every Scheme, Its Returns and Its Cost",
  description: "All 2,100 mutual funds in India from AMFI's own figures: returns against their index, charges in rupees, worst falls and direct against regular plans. Free, no login.",
  alternates: { canonical: "/funds" },
});

const share = (a: number, b: number) => `${Math.round((a / b) * 100)}%`;
/** The dots and what each view says, worked out once a day. */
const swarm = oncePer((b: Book): { dots: SwarmDot[]; views: SwarmView[]; gap: number | null } => {
  const one = (v: number | null) => (v === null ? null : Number(v.toFixed(1))), group = new Map(GROUPS.map((g, i) => [g.id, i])), groups = groupsOf(b), shares = groupList(b, "shares");
  const five = b.funds.filter((f) => f.yd[2] !== null), over = five.filter((f) => f.yd[2]! >= 10).length, fell = five.filter((f) => f.yd[2]! < 0).length, a5 = ahead(shares, 5), regular = shares.filter((f) => f.r && f.d && f.yr[2] !== null && f.yb[2] !== null), won = regular.filter((f) => f.yr[2]! > f.yb[2]!).length;
  const index = groupList(b, "index").flatMap((f) => costOf(f) ?? []), picked = shares.flatMap((f) => costOf(f) ?? []), mean = (l: number[]) => l.reduce((x, y) => x + y, 0) / l.length;
  const gaps = shares.flatMap((f) => { const c = twoCosts(f); return c ? [c.regular - c.direct] : []; });
  return {
    gap: gaps.length ? mean(gaps) : null,
    dots: b.funds.map((f) => [group.get(KIND[f.k].group)!, one(f.yd[2]), one(f.yb[2]), costOf(f)]),
    views: [
      { id: "holds", label: "What they hold", says: `India has ${b.funds.length.toLocaleString("en-IN")} open funds. In ${groups[0].count} of them someone picks shares. ${groups[1].count} simply copy an index.`, columns: groups.map((g) => ({ label: g.id === "others" ? "Overseas, others" : g.id === "metals" ? "Gold, silver" : g.id === "bonds" ? "Bonds, cash" : g.name, ink: g.ink })) },
      { id: "return", label: "Five years", says: `${five.length} have five years behind them. ${over} made 10% a year or more, and ${fell ? `${fell} lost money` : "none lost money"}.`, columns: [{ label: "Lost", ink: "down" }, { label: "0 to 6%", ink: "up", a: 0.3 }, { label: "6 to 10%", ink: "up", a: 0.45 }, { label: "10 to 15%", ink: "up", a: 0.65 }, { label: "15 to 20%", ink: "up", a: 0.85 }, { label: "Over 20%", ink: "up" }] },
      { id: "ahead", label: "Against their index", says: `Of ${a5.of} share funds, ${share(a5.ahead, a5.of)} beat their own index over five years in the direct plan. In the regular plan, ${share(won, regular.length)} did. Funds that closed on the way are not in this count.`, columns: [{ label: "2 points or more behind", ink: "down" }, { label: "Behind", ink: "down", a: 0.55 }, { label: "Ahead", ink: "up", a: 0.55 }, { label: "2 points or more ahead", ink: "up" }] },
      { id: "cost", label: "What they charge", says: `A fund that copies an index charges ${median(index)!.toFixed(2)}% a year, taking the middle one. One where someone picks the shares charges ${median(picked)!.toFixed(2)}%, in the direct plan.`, columns: [{ label: "Under 0.25%", ink: "d3", a: 0.35 }, { label: "0.25 to 0.5%", ink: "d3", a: 0.5 }, { label: "0.5 to 1%", ink: "d3", a: 0.65 }, { label: "1 to 1.5%", ink: "d3", a: 0.82 }, { label: "Over 1.5%", ink: "d3" }] },
    ],
  };
});

export default async function FundsPage() {
  const book = await getFundBook(), { dots, views, gap } = swarm(book), tracks = [...book.tracks.values()].filter((t) => t.funds.length >= 4 && !/g-sec|debt|gilt|sdl|1d-rate|bond/.test(t.key)).sort((a, b) => b.funds.length - a.funds.length).slice(0, 12);
  const lost = gap !== null ? sipFutureValue({ monthly: 10_000, annualRatePct: 12, years: 20 }).value - sipFutureValue({ monthly: 10_000, annualRatePct: 12 - gap, years: 20 }).value : null;
  const facts: { t: string; p: string; href: string; go: string }[] = [
    ...(lost !== null ? [{ t: "Direct or regular?", p: `The same fund, twice. The regular plan pays whoever sold it to you, ${gap!.toFixed(2)}% a year on average for share funds. On ₹10,000 a month for 20 years at an assumed 12%, that comes to about ${money(lost)}.`, href: "/calculators/fund-fees", go: "Work out yours" }] : []),
    { t: "Is a lower price per unit cheaper?", p: "No. A fund at ₹10 and one at ₹1,000 grow by the same percentage if they hold the same things. The price only says how long the fund has been around.", href: "/calculators/lumpsum", go: "See growth in rupees" },
    { t: "Growth or IDCW?", p: "IDCW pays part of your own money out to you, the price falls by the same amount, and the payment is taxed as income. Growth keeps it invested. Every figure here is for growth.", href: "/calculators/swp", go: "A monthly amount instead" },
    { t: "How are they taxed?", p: "Share funds: 12.5% on gains above ₹1.25 lakh a year after 12 months, 20% before. Bond funds bought since April 2023: at your slab, however long you hold them.", href: "/tools/capital-gains-tax-calculator", go: "Work out the tax" },
  ];
  return (
    <main>
      <div className="page-head !mb-4"><h1 className="t-hero">Mutual funds</h1><p className="mt-1 text-sm t-mid">Every scheme in India, from the fund industry&apos;s own figures. We sell none of them.</p></div>
      <section className="card p-4 sm:p-5"><FundSwarm dots={dots} views={views} /></section>
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-start"><div className="min-w-0 flex-1"><FundSearch /></div><div className="flex gap-2"><Link href="/funds/find" className="btn-brand !h-12">Find a fund</Link><Link href="/funds/compare" className="btn-ghost !h-12">Compare</Link></div></div>
      <YourFunds />
      <div className="mt-8">
        <Tabbed label="Mutual funds by" items={[
          { id: "kinds", label: "By kind", content: <KindRows kinds={book.kinds} /> },
          { id: "index", label: "By index", content: (
            <div>
              <p className="max-w-3xl text-sm t-mid">Funds that follow one index hold the same shares, so what tells them apart is the yearly charge. The lowest is shown.</p>
              <ul className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">{tracks.map((t) => { const low = Math.min(...t.funds.flatMap((f) => costOf(f) ?? [])); return <li key={t.key}><Link href={`/funds/find?track=${t.key}&sort=cost`} prefetch={false} className="card group flex min-h-16 items-center justify-between gap-3 px-4 py-3"><span className="min-w-0"><span className="block text-sm font-semibold group-hover:underline">{t.name}</span><span className="block text-xs t-muted">{t.funds.length} funds and ETFs</span></span><span className="shrink-0 text-right text-sm"><span className="block font-semibold tabular-nums">{Number.isFinite(low) ? `${low.toFixed(2)}%` : "–"}</span><span className="block text-xs t-muted">a year, from</span></span></Link></li>; })}</ul>
            </div>
          ) },
          { id: "houses", label: "By fund house", content: <MoreItems first={12} className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">{book.houses.map((h) => <li key={h.slug}><Link href={`/funds/house/${h.slug}`} prefetch={false} className="card group flex min-h-16 items-center gap-3 px-4 py-3"><HouseMark h={h.name} /><span className="min-w-0 flex-1"><span className="block text-sm font-semibold group-hover:underline">{h.name}</span><span className="block text-xs t-muted">{h.count} funds, {crore(h.size)}</span></span><ArrowRight aria-hidden className="h-4 w-4 t-muted" /></Link></li>)}</MoreItems> },
          { id: "know", label: "Good to know", content: <ul className="grid gap-3 sm:grid-cols-2">{facts.map((x) => <li key={x.t} className="card flex flex-col p-4"><h3 className="t-h3">{x.t}</h3><p className="mt-1 text-sm leading-relaxed t-mid">{x.p}</p><Link href={x.href} className="mt-auto inline-flex min-h-11 items-center gap-1.5 pt-1 text-sm font-medium underline underline-offset-4">{x.go}</Link></li>)}</ul> },
        ]} />
      </div>
      <FundNote day={book.day} costsOn={book.costsOn} />
      <PageFooter page="funds" />
    </main>
  );
}
