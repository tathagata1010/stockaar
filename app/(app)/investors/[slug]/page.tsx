import Link from "next/link";
import { notFound } from "next/navigation";
import { PageFooter } from "@/components/PageFooter";
import { StockLogo } from "@/components/StockLogo";
import { MoreRows } from "@/components/ui/More";
import { Panel } from "@/components/ui/Panel";
import { CountBars } from "@/components/ui/Visuals";
import { getFundBook } from "@/lib/funds/data";
import { houseOfOwner } from "@/lib/funds/view";
import { getInvestors, mayBeListed, sameFirstAndLast } from "@/lib/investors";
import { CUT_AT, KIND_WORDS, ownerKey } from "@/lib/owners";
import { formatCompactINR } from "@/lib/utils";
import { preview } from "@/lib/seo";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };
/** Companies spell the same owner differently ("Ltd", "Limited"), so any spelling finds the page. */
const find = async (slug: string) => {
  const all = await getInvestors();
  const key = ownerKey(slug.replace(/-/g, " "));
  return all.find((i) => i.slug === slug) ?? all.find((i) => ownerKey(i.name) === key) ?? (slug.length >= CUT_AT ? all.find((i) => i.slug.startsWith(slug)) : null) ?? null;
};

export async function generateMetadata({ params }: Props) {
  const i = await find((await params).slug);
  if (!i) return { title: "Shareholder", robots: { index: false } };
  return preview({
    title: `${i.name} Portfolio: ${i.stakes.length} NSE ${i.stakes.length === 1 ? "Stock" : "Stocks"}`,
    description: `Every NSE company where ${i.name} is named with 1% or more in the latest ownership filing: ${i.stakes.slice(0, 4).map((s) => s.name).join(", ")}. With what each is worth and how it changed.`,
    alternates: { canonical: `/investors/${i.slug}` },
    robots: { index: mayBeListed(i), follow: true },
  });
}

const list = (names: string[]) => (names.length > 3 ? `${names.slice(0, 3).join(", ")} and ${names.length - 3} more` : names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0]);

export default async function InvestorPage({ params }: Props) {
  const i = await find((await params).slug);
  if (!i) notFound();
  const house = i.kind === "fund" ? houseOfOwner(await getFundBook(), i.slug) : null;
  const alike = sameFirstAndLast(i, await getInvestors()).slice(0, 4);
  const outside = i.stakes.filter((s) => !s.promoter);
  const moved = (s: (typeof outside)[number]) => (s.was === null ? 0 : Number((s.pct - s.was).toFixed(2)));
  const words = [
    [outside.filter((s) => s.fresh), "Newly named in"], [outside.filter((s) => moved(s) >= 0.1), "Raised its share of"], [outside.filter((s) => moved(s) <= -0.1), "Cut its share of"],
  ].flatMap(([stakes, say]) => ((stakes as typeof outside).length ? [`${say} ${list((stakes as typeof outside).map((s) => s.name))}.`] : []));
  if (i.gone.length) words.push(`No longer named in ${list(i.gone.map((g) => g.name))}: sold, or now below 1%.`);
  const stakes = i.stakes, total = stakes.reduce((sum, s) => sum + (s.worth ?? 0), 0);
  const share = (by: (s: (typeof stakes)[number]) => string) => {
    const sums = new Map<string, number>();
    for (const s of stakes) sums.set(by(s), (sums.get(by(s)) ?? 0) + (s.worth ?? 0));
    const rows = [...sums].sort((a, b) => b[1] - a[1]), rest = rows.slice(5).reduce((sum, r) => sum + r[1], 0);
    return [...rows.slice(0, 5).map(([label, worth]) => ({ label, count: (worth / total) * 100 })), ...(rest ? [{ label: "All others", count: (rest / total) * 100, faint: true }] : [])];
  };
  /** How spread out the money is, in one line. */
  const biggest = (rows: { label: string; count: number }[], one: string) => (rows[0].count > 50 ? `More than half is in ${one}, ${rows[0].label}` : `The most is in ${rows[0].label}, ${Math.round(rows[0].count)} of every ₹100`);
  const pct = (n: number) => (n < 1 ? "<1%" : `${Math.round(n)}%`);
  return (
    <main>
      <div className="page-head">
        <p className="text-sm t-muted"><Link href="/investors" className="hover:underline">Big investors</Link></p>
        <h1 className="t-hero">{i.name}</h1>
        <p className="mt-1 text-sm t-mid">
          {KIND_WORDS[i.kind]}. Named in {i.stakes.length} {i.stakes.length === 1 ? "company" : "companies"} covered here{i.worth ? `, worth ${formatCompactINR(i.worth)} at the latest prices` : ""}.
        </p>
        {house && <Link href={`/funds/house/${house.slug}`} className="btn-ghost mt-3">Its {house.count} mutual funds and what they made</Link>}
        {alike.length > 0 && <p className="mt-1 text-sm t-mid">Filings also name {alike.map((o, n) => <span key={o.slug}>{n > 0 && (n === alike.length - 1 ? " and " : ", ")}<Link prefetch={false} href={`/investors/${o.slug}`} className="underline underline-offset-2">{o.name}</Link></span>)}. They do not say whether this is the same person.</p>}
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        {i.stakes.length > 1 && total > 0 && <Panel title="Where the money is" lead={biggest(share((s) => s.name), "one company")}><CountBars rows={share((s) => s.name)} format={pct} /></Panel>}
        {i.stakes.length > 1 && total > 0 && <Panel title="Which businesses" lead={biggest(share((s) => s.sector), "one sector")}><CountBars rows={share((s) => s.sector)} format={pct} /></Panel>}
        <Panel title="In the latest quarter" lead="Against the filing before it">
          {words.length > 0 ? <ul className="space-y-2 text-sm leading-relaxed t-mid">{words.map((w) => <li key={w}>{w}</li>)}</ul> : <p className="text-sm t-mid">No holding changed by a tenth of a percentage point or more.</p>}
        </Panel>
      </div>
      <section className="mt-8">
        <h2 className="t-h2">Holdings</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="data-table">
            <thead><tr><th>Company</th><th className="!text-left">Sector</th><th className="num">Holds</th><th className="num">In a quarter</th><th className="num">Worth</th></tr></thead>
            <MoreRows span={5}>
              {i.stakes.map((s) => {
                const d = moved(s);
                return (
                  <tr key={s.symbol + s.promoter}>
                    <td className="min-w-[190px] !whitespace-normal font-medium"><Link prefetch={false} href={`/stock/${encodeURIComponent(s.symbol)}#shareholding`} className="flex items-center gap-2.5 hover:underline"><StockLogo symbol={s.symbol} size="xs" /><span>{s.name}{s.promoter && <span className="block t-caption">As a promoter</span>}</span></Link></td>
                    <td className="whitespace-nowrap !text-left t-mid">{s.sector}</td>
                    <td className="num font-medium">{s.pct.toFixed(2)}%</td>
                    <td className="num whitespace-nowrap">{s.fresh ? "New" : s.was === null ? "—" : d === 0 ? "No change" : `${d > 0 ? "+" : "−"}${Math.abs(d).toFixed(2)}`}</td>
                    <td className="num whitespace-nowrap">{s.worth ? formatCompactINR(s.worth) : "—"}</td>
                  </tr>
                );
              })}
            </MoreRows>
          </table>
        </div>
        <p className="mt-3 max-w-3xl t-caption">From each company&apos;s ownership filing with NSE. Outsiders are named only from 1%, so smaller holdings are missing here.{i.kind === "fund" ? " Added up from the schemes that are named; a scheme below 1% is not counted." : i.kind === "person" ? " Two people can share a name, and one person can appear under several." : ""} Changes are in percentage points.</p>
      </section>
      <PageFooter page="investor" />
    </main>
  );
}
