import { MoreRows } from "@/components/ui/More";
import Link from "next/link";
import { MarketTabs } from "@/components/market/MarketTabs";
import { RecordTable } from "@/components/market/RecordTable";
import { RotationMap } from "@/components/market/RotationMap";
import { PageFooter } from "@/components/PageFooter";
import { QUADRANTS, returnsOf, type Quadrant, type Spot } from "@/lib/index-days";
import { indexHref } from "@/lib/index-links";
import { getIndexFile } from "@/lib/market-days";
import { dateOf, monthOf, rotationView } from "@/lib/market-view";
import { Delta } from "@/components/ui/StockCells";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Sector Rotation Map: Which NSE Sectors Are Leading Now",
  description: "See which NSE sectors and themes are leading, improving, weakening or lagging the Nifty 500, how they moved over two months, and what usually happened next. Free, no login.",
  alternates: { canonical: "/rotation" },
};

const names = (spots: Spot[]) => new Intl.ListFormat("en", { type: "conjunction" }).format(spots.map((s) => s.name.replace(/^Nifty (India )?/, "")));

export default async function RotationPage(props: { searchParams: Promise<{ show?: string }> }) {
  const group = (await props.searchParams).show === "themes" ? "Themes" : "Sectors";
  const file = await getIndexFile();
  const { spots: all, record, weeks } = rotationView(file);
  const spots = all[group];
  const joined = spots.filter((s) => s.at === "leading" && s.from), left = spots.filter((s) => s.at === "weakening" && s.from === "leading");
  const in_ = (q: Quadrant) => spots.filter((s) => s.at === q);
  return (
    <main>
      <div className="page-head">
        <h1 className="t-hero">Sector rotation</h1>
        <p className="mt-1.5 text-sm t-mid">Money moves from one part of the market to another. This map shows who is ahead of the Nifty 500 now, who is falling behind, and which way each one is heading.</p>
      </div>
      <MarketTabs active="rotation" />
      <p className="max-w-3xl text-lg leading-relaxed">
        {in_("leading").length ? <>{names(in_("leading").slice(0, 3))} {in_("leading").length === 1 ? "is" : "are"} leading.</> : <>No {group === "Sectors" ? "sector" : "theme"} is ahead on both measures.</>}
        {joined.length > 0 && <> {names(joined)} joined in the past month.</>}
        {left.length > 0 && <> {names(left.slice(0, 4))} {left.length === 1 ? "has" : "have"} lost pace.</>}
      </p>
      <div className="my-5 flex gap-1.5" role="group" aria-label="What to show">
        {(["Sectors", "Themes"] as const).map((g) => (
          <Link key={g} href={g === "Themes" ? "/rotation?show=themes" : "/rotation"} replace scroll={false} aria-current={g === group ? "true" : undefined} className="pill">{g}</Link>
        ))}
      </div>
      <RotationMap key={group} spots={spots} weeks={weeks} />
      <p className="mt-2 t-caption">Across: return over 126 sessions less that of the Nifty 500. Up: the same over 21 sessions. Prices up to {dateOf(file.days.at(-1)!)}, from NSE. Indices younger than about eight months are left out.</p>

      <section aria-labelledby="corners" className="mt-10">
        <h2 id="corners" className="t-h2">Who is where</h2>
        <div className="mt-3 card overflow-x-auto">
          <table className="data-table">
            <thead><tr><th scope="col">Index</th><th scope="col" className="!text-left">Corner</th><th scope="col">Against Nifty 500, 1 month</th><th scope="col">6 months</th><th scope="col">Its own return, 1 month</th><th scope="col">1 year</th></tr></thead>
            <MoreRows first={12} span={6}>
              {QUADRANTS.toSorted((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id)).flatMap((q) => in_(q.id).map((s) => {
                const r = returnsOf(file, s.slug);
                return (
                  <tr key={s.slug}>
                    <td><Link href={indexHref(s.slug)} className="font-medium underline-offset-4 hover:underline">{s.name}</Link></td>
                    <td className="!text-left">{q.name}{s.from && <span className="ml-2 t-muted">was {QUADRANTS.find((x) => x.id === s.from)!.name.toLowerCase()}</span>}</td>
                    <td><Delta value={s.y} /></td><td><Delta value={s.x} /></td><td><Delta value={r.m1} /></td><td><Delta value={r.y1} /></td>
                  </tr>
                );
              }))}
            </MoreRows>
          </table>
        </div>
      </section>

      {record.any && (
        <section aria-labelledby="next" className="mt-12">
          <h2 id="next" className="t-h2">Does it tell you anything about what comes next?</h2>
          <p className="mb-4 mt-1 max-w-3xl text-sm t-mid">{verdict(record)}</p>
          <RecordTable kind="Corner" share="Beat the market" unit="Cases" any={record.any} rows={ORDER.map((q) => ({ id: q, label: QUADRANTS.find((x) => x.id === q)!.name, record: record.by[q] }))} />
          <p className="mt-2 max-w-3xl t-caption">Every sector on every week from {monthOf(record.from)} to {monthOf(record.to)}, and its return over the next 13 weeks less that of the Nifty 500. Nearby weeks overlap, so the cases are not independent. Dividends and costs are left out.</p>
        </section>
      )}
      <PageFooter page="rotation" />
    </main>
  );
}

const ORDER: Quadrant[] = ["leading", "improving", "weakening", "lagging"];

function verdict(record: ReturnType<typeof rotationView>["record"]): string {
  const any = record.any!;
  const rows = ORDER.flatMap((q) => (record.by[q] ? [{ q, up: record.by[q]!.up }] : [])).sort((a, b) => b.up - a.up);
  const best = rows[0], worst = rows.at(-1);
  if (!best || !worst || (best.up - any.up < 5 && any.up - worst.up < 5)) return `Not much. From every corner, sectors went on to beat the market about as often as any sector on any week (${any.up}% of the time). Use the map to see where things stand, not where they will go.`;
  const name = (q: Quadrant) => QUADRANTS.find((x) => x.id === q)!.name.toLowerCase();
  return `A little. ${name(best.q)[0].toUpperCase()}${name(best.q).slice(1)} sectors beat the market ${best.up}% of the time over the next three months, and ${name(worst.q)} ones ${worst.up}%. For any sector on any week it was ${any.up}%.`;
}
