import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { CalendarDays, Coins, Dices, List } from "lucide-react";
import { Draw } from "@/components/ipos/Draw";
import { FollowMoney } from "@/components/ipos/FollowMoney";
import { ListingRow } from "@/components/ipos/ListingRow";
import { Money, NowCards, priceOf, rupees, Steps, Wanted } from "@/components/ipos/NowCards";
import { Place } from "@/components/ipos/Place";
import { PageFooter } from "@/components/PageFooter";
import { ShareLink } from "@/components/ShareLink";
import { Panel } from "@/components/ui/Panel";
import { SectionHeader, StickyScrollLayout, StickySection, type StickySection as TS } from "@/components/StickyScrollLayout";
import { getIssues } from "@/lib/ipo-data";
import { alikeOf, crowdOf, findIssue, fullDay, ipoHref, lapsOf, leadOf, nearOf, placeOf, placeSays, standingOf, type Standing } from "@/lib/ipo-page";
import { gain, listed, listsOn, nowOf, rowsOf, timesText, type Row } from "@/lib/ipo-view";
import type { Issue, IssueFile } from "@/lib/ipos";
import { dateOf } from "@/lib/market-view";
import { SYMBOL_META_BY_SYMBOL } from "@/lib/nse-symbols";
import { jsonLdText, preview, siteUrl } from "@/lib/seo";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };

async function read({ params }: Props) {
  const file = await getIssues(), slug = decodeURIComponent((await params).slug), issue = findIssue(file, slug);
  return { file, slug, issue };
}
const BOARD = { main: "main-board listings", sme: "small-company listings" };
const lotWords = (i: Issue) => (i.b === "sme" ? "Two lots" : "One lot");
const short = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

export async function generateMetadata(props: Props) {
  const { file, issue: i } = await read(props);
  if (!i) return {};
  const paid = i.at ?? i.hi, lot = i.lot ? `, a lot of ${i.lot.toLocaleString("en-IN")} shares for ${rupees(i.lot * paid)}` : "", row = listed(i) ? rowsOf(file, i.b).find((r) => r.s === i.s && r.on === i.on) : undefined;
  return preview({
    title: row ? `${i.n} IPO: Listing Gain and Price Now` : `${i.n} IPO: Dates, Price, Subscription`,
    description: row
      ? `${i.n} listed on ${fullDay(row.on)}. Price paid ₹${row.at}, day one ${gain(row.one)}, now ${gain(row.to)}${row.all ? `, asked for ${timesText(row.all)} times over` : ""}. What ₹100 became, who wanted it and where the money went.`
      : `${i.n} IPO: ${priceOf(i)} a share${lot}. Bids ${fullDay(i.open)} to ${fullDay(i.close)}${i.asked ? `, asked for ${timesText(i.asked.all)} times over` : ""}. Listing date, odds of getting shares and where the money goes.`,
    alternates: { canonical: ipoHref(i) },
  });
}

type Fact = { label: string; value: React.ReactNode; note?: string };
/** For an issue that does not trade yet. One that does is told by what it became. */
function factsOf(i: Issue, s: Standing): Fact[] {
  const paid = i.at ?? i.hi, asked = i.asked && i.asked.all > 0 ? i.asked : undefined;
  return [
    { label: s === "soon" ? "Bids open" : s === "open" ? "Bids close" : s === "closed" ? "First trade, expected" : "Bids closed", value: short(s === "soon" ? i.open : s === "closed" ? listsOn(i) : i.close), note: s === "soon" ? "10 in the morning" : s === "open" ? "5 in the evening" : s === "closed" ? "Three working days after bids close" : undefined },
    { label: "Price of a share", value: priceOf(i), note: i.at ? `From a range of ₹${i.lo} to ₹${i.hi}` : "Settled after bids close" },
    ...(i.lot ? [{ label: "The least you can ask for", value: rupees(i.lot * paid), note: `${lotWords(i)}, ${i.lot.toLocaleString("en-IN")} shares` }] : []),
    ...(asked ? [{ label: "Asked for", value: `${timesText(asked.all)} times over`, note: asked.small !== undefined ? `Small investors, ${timesText(asked.small)} times` : undefined }] : i.people ? [{ label: "Applications", value: i.people.toLocaleString("en-IN") }] : []),
  ];
}

export default async function OneIpo(props: Props) {
  const { file, slug, issue: i } = await read(props);
  if (!i) notFound();
  if (ipoHref(i) !== `/ipos/${slug}`) permanentRedirect(ipoHref(i));
  const now = Date.now(), s = standingOf(i, now), rows = rowsOf(file, i.b), here = ipoHref(i).slice("/ipos/".length), row = listed(i) ? rows.find((r) => r.slug === here) : undefined, place = placeOf(rows, here), near = nearOf(rows, i), others = nowOf(file, now).filter((o) => o !== i && !o.on);
  const hasWanted = !!(i.asked?.all || i.people), trading = row && listed(i), icon = "h-4 w-4";
  const sections: TS[] = [
    { id: "money", label: trading ? "Your ₹100" : "In short", hint: trading ? "What it became" : "Price, lot and the next date", icon: <Coins className={icon} />, tint: "--t-sky" },
    ...(hasWanted ? [{ id: "wanted", label: s === "open" ? "Your odds" : "Who wanted it", hint: "And the odds of getting any", icon: <Dices className={icon} />, tint: "--t-sun" }] : []),
    { id: "dates", label: "Dates and money", hint: "From bids to the first trade", icon: <CalendarDays className={icon} />, tint: "--t-sea" },
    { id: "near", label: "Others like it", hint: "Around the same time", icon: <List className={icon} />, tint: "--t-plum" },
  ];
  const part = (id: string) => sections.find((x) => x.id === id);
  const site = siteUrl(), company = SYMBOL_META_BY_SYMBOL[i.s];
  const crumbs = { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [["Home", site], ["IPO corner", `${site}/ipos`], [`${i.n} IPO`, `${site}${ipoHref(i)}`]].map(([name, item], at) => ({ "@type": "ListItem", position: at + 1, name, item })) };
  return (
    <main>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdText(crumbs) }} />
      <StickyScrollLayout
        flow
        sections={sections}
        hero={
          <>
            <p className="flex flex-wrap gap-x-2 text-sm t-mid"><Link href="/ipos" className="inline-flex min-h-10 items-center hover:underline">IPO corner</Link><span aria-hidden className="self-center">/</span><span className="self-center">{i.b === "sme" ? "Small company" : "Main board"}</span></p>
            <div className="flex items-start justify-between gap-3">
              <h1 className="t-hero min-w-0 !text-balance">{i.n} IPO</h1>
              <ShareLink title={`${i.n} IPO`} />
            </div>
            <p className="mt-1.5 max-w-2xl text-sm t-mid sm:text-base">{s === "open" && <span aria-hidden className="beat mr-2 align-middle" />}{leadOf(i, row, now)}</p>
            {company && <Link href={`/stock/${encodeURIComponent(i.s)}`} className="btn-ghost mt-3">Company page</Link>}
          </>
        }
      >
        <StickySection id="money">
          {trading ? (
            <div className={cn("grid items-start gap-4", place && "lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]")}>
              <FollowMoney laps={lapsOf(i, file.day)} lot={i.lot} lotWords={lotWords(i)} note={i.k ? "A later split or bonus is undone, so every figure is for the shares people applied for." : "Dividends are left out."} />
              {place && <Panel title={`Among ${place.of} listings`} lead={`${placeSays(place).replace(/^./, (c) => c.toUpperCase())}.`} note={`All ${BOARD[i.b]} on NSE in the past year, by gain since the price paid.`}><Place {...place} /></Panel>}
            </div>
          ) : (
            <dl className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">{factsOf(i, s).map((x, at) => <div key={x.label} className="tile-in card min-w-0 px-4 py-3" style={{ ["--i" as string]: at }}><dt className="text-xs t-muted">{x.label}</dt><dd className="mt-0.5 text-lg font-semibold leading-snug tabular-nums">{x.value}</dd>{x.note && <dd className="mt-0.5 text-xs t-muted">{x.note}</dd>}</div>)}</dl>
          )}
        </StickySection>
        {hasWanted && (
          <StickySection id="wanted">
            <SectionHeader of={part("wanted")} title={s === "open" ? "Your odds" : "Who wanted it"} subtitle={i.asked?.all ? `The shares were asked for ${timesText(i.asked.all)} times over${s === "open" ? " so far" : ""}` : undefined} />
            <WhoWanted i={i} rows={rows} slug={here} file={file} s={s} />
          </StickySection>
        )}
        <StickySection id="dates">
          <SectionHeader of={part("dates")} title="Dates and money" subtitle="When it happened, what a share cost, and who got the money" />
          <DatesAndMoney i={i} s={s} now={now} />
        </StickySection>
        <StickySection id="near" className="space-y-8">
          <div>
            <SectionHeader of={part("near")} title={row ? "Listed around the same time" : "The latest to list"} subtitle="Each with the one thing worth saying about it" />
            <ul className="grid gap-x-8 lg:grid-cols-2">{near.map((r) => <ListingRow key={r.slug} row={r} />)}</ul>
          </div>
          {others.length > 0 && <div><h2 className="t-h2 mb-3">Open, waiting or coming up</h2><NowCards issues={others} now={now} /></div>}
        </StickySection>
      </StickyScrollLayout>
      <p className="mt-6 t-caption">From NSE&rsquo;s page for this issue and its price file for {dateOf(file.day)}.{row && " Gains are against the price paid in the IPO."}</p>
      <PageFooter page="ipo" />
    </main>
  );
}

/** As many dots as there are companies, those above the price paid first. */
const Beads = ({ up, of, label }: { up: number; of: number; label: string }) => (
  <li>
    <p className="text-sm"><b className="font-semibold tabular-nums">{up} of {of}</b> <span className="t-mid">{label}</span></p>
    <span aria-hidden className="mt-1.5 flex flex-wrap gap-1">{Array.from({ length: of }, (_, k) => <span key={k} className={cn("dot-in h-2.5 w-2.5 rounded-full", k < up ? "bg-accent" : "bg-danger")} style={{ ["--i" as string]: k / 4 }} />)}</span>
  </li>
);

function WhoWanted({ i, rows, slug, file, s }: { i: Issue; rows: Row[]; slug: string; file: IssueFile; s: Standing }) {
  const like = alikeOf(rows, i.asked?.all, slug), crowd = crowdOf(file, i), small = i.b === "main" && i.asked?.small !== undefined && i.asked.small > 0.05 ? i.asked.small : null, over = s !== "open";
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      {small !== null && <Panel title={over ? "Would you have got any?" : "Would you get any?"} lead="A hundred people ask for one lot each" note={`A made-up draw, to show the odds.${s === "open" ? " They change until bids close." : " The real one is held by the issue's registrar."}`}><Draw issues={[{ s: i.s, n: i.n, times: small }]} /></Panel>}
      <div className="space-y-4">
        {i.asked && i.asked.all > 0 && <Panel title={over ? "Who wanted it" : "Who wants it so far"} lead="Against the shares kept for each group" note="The bars go by ratio, since one group can ask for a hundred times what another does."><div className="-mt-2"><Wanted asked={i.asked} /></div></Panel>}
        {crowd && <Panel title={`${crowd.people.toLocaleString("en-IN")} applications`} lead={crowd.of >= 10 ? `More than for ${crowd.more} of the ${crowd.of} other small companies that came in the past year.` : undefined} note="NSE counts people on the small companies' board, and not how many times over the shares were asked for.">{crowd.of >= 10 && <span aria-hidden className="relative mt-1 block h-3 rounded-full bg-bg-2"><span className="bar-in block h-full rounded-full bg-d1" style={{ width: `${Math.max(3, (crowd.more / crowd.of) * 100)}%` }} /></span>}</Panel>}
        {like && <Panel title="What became of others like it" lead={`Main-board listings of the past year ${like.says}`} note="What happened before need not happen again."><ul className="space-y-4"><Beads up={like.one} of={like.n} label="rose on their first day" /><Beads up={like.now} of={like.n} label="are above the price paid now" /></ul></Panel>}
      </div>
    </div>
  );
}

function DatesAndMoney({ i, s, now }: { i: Issue; s: Standing; now: number }) {
  const all = (i.fresh ?? 0) + (i.sale ?? 0), facts: [string, string][] = [
    // The line above them carries the dates, except when there was no first trade to lead up to.
    ...(s === "away" ? [["Bids opened", fullDay(i.open)], ["Bids closed", fullDay(i.close)]] as [string, string][] : []),
    ["Price range", i.lo === i.hi ? `₹${i.hi}` : `₹${i.lo} to ₹${i.hi}`], ...(i.at ? [["Price paid", `₹${i.at.toLocaleString("en-IN")}`] as [string, string]] : []),
    ...(i.lot ? [["The least one person could ask for", `${i.lot.toLocaleString("en-IN")} shares, ${rupees(i.lot * (i.at ?? i.hi))}`] as [string, string]] : []),
    ["Letters on NSE", i.s],
  ];
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <Panel title="From bids to the first trade" lead={s === "away" ? "NSE shows no first trade for it." : s === "listed" ? undefined : "By SEBI's rule a company lists three working days after bids close."}>
        {s !== "away" && <div className={cn("mb-3", s === "listed" && "-mt-3")}><Steps issue={i} stage={s} now={now} /></div>}
        <dl className="divide-y divide-hairline text-sm">{facts.map(([k, v]) => <div key={k} className="flex items-baseline justify-between gap-4 py-2.5"><dt className="t-mid">{k}</dt><dd className="text-right font-medium tabular-nums">{v}</dd></div>)}</dl>
      </Panel>
      {all > 0 && <Panel title="Where the money goes" lead={`About ₹${Math.round(all).toLocaleString("en-IN")} crore in all`} note={i.fresh && i.sale ? "New shares bring money into the business. Shares sold by earlier owners do not." : undefined}><div className="-mt-4"><Money fresh={i.fresh} sale={i.sale} /></div></Panel>}
    </div>
  );
}
