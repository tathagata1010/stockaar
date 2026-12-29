import Link from "next/link";
import { notFound } from "next/navigation";
import { FollowFund } from "@/components/funds/FollowFund";
import { FundNote, FundRow, Pct, crore } from "@/components/funds/bits";
import { Made } from "@/components/funds/Made";
import { RankDots } from "@/components/funds/RankDots";
import { PageFooter } from "@/components/PageFooter";
import { ShareLink } from "@/components/ShareLink";
import { Panel } from "@/components/ui/Panel";
import { Tabbed } from "@/components/ui/Tabbed";
import { indexHref } from "@/lib/index-links";
import { getFundBook } from "@/lib/funds/data";
import { KIND, RISKS } from "@/lib/funds/kinds";
import { getFundPrices } from "@/lib/funds/prices";
import { asSlim } from "@/lib/funds/slim";
import type { Fund } from "@/lib/funds/types";
import { costOf, isIndex, isNew, kindWords, madeBy, median, middle, peersOf, priceOf, rankOf, regularOnly, seriesOf, slugOf, SPANS, stretches, trackOf, twoCosts, worstFall, yearsOf, type Span } from "@/lib/funds/view";
import { money, rupees } from "@/lib/calc/say";
import { getIndexFile } from "@/lib/market-days";
import { cn, formatCompactINR } from "@/lib/utils";
import { preview } from "@/lib/seo";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ id: string }> };
export async function generateMetadata({ params }: Props) {
  const f = (await getFundBook()).byId.get((await params).id);
  if (!f) return {};
  const y5 = f.yd[2], y1 = f.yd[0];
  return preview({
    title: `${f.n}: Returns, Cost and How It Compares`,
    description: `${f.n}${y5 !== null ? ` made ${y5.toFixed(1)}% a year over five years` : y1 !== null ? ` made ${y1.toFixed(1)}% over one year` : ""}. What a real SIP became, its worst fall, direct against regular plan, and others like it.`.slice(0, 165),
    alternates: { canonical: `/funds/${f.id}` },
  });
}
const nth = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
const month = (d: string) => new Date(d).toLocaleDateString("en-IN", { month: "short", year: "numeric", timeZone: "UTC" });

export default async function FundPage({ params }: Props) {
  const book = await getFundBook(), f = book.byId.get((await params).id);
  if (!f) notFound();
  const prices = await getFundPrices(), kind = KIND[f.k], peers = peersOf(f, book.funds), series = seriesOf(prices, f.id), made = madeBy(prices, f, peers?.list ?? []), track = trackOf(f.b), cost = costOf(f);
  const span = ([5, 3, 1] as Span[]).find((s) => peers && rankOf(f, peers.list, s)), rank = span && peers ? rankOf(f, peers.list, span) : null;
  const indexPage = track && (await getIndexFile()).rows[track.key] ? indexHref(track.key) : null, fall = series && worstFall(series);
  const facts: { label: string; value: React.ReactNode; note?: string }[] = [
    { label: "A year, over five", value: <Pct v={f.yd[2]} />, note: f.yd[2] === null ? "Under five years old" : f.yb[2] !== null ? `Its index ${f.yb[2].toFixed(1)}%` : undefined },
    { label: "Charges a year", value: cost !== null ? `${cost.toFixed(2)}%` : "–", note: cost === null ? "Not published yet" : isNew(f) ? "New, so it may settle lower" : `${rupees(cost * 1_000)} on ₹1 lakh` },
    { label: "Money in it", value: f.size !== null ? formatCompactINR(f.size * 1e7) : "–", note: `Price ₹${priceOf(f)?.toLocaleString("en-IN", { maximumFractionDigits: 2 })}` },
    { label: "Deepest fall", value: fall ? <span className="text-danger">{fall.change.toFixed(0)}%</span> : "None", note: fall ? (fall.back ? `Made good by ${month(fall.back)}` : "Not made good yet") : "In its month-end prices" },
  ];
  const like = (peers?.list ?? []).filter((p) => p.id !== f.id).sort((a, b) => (isIndex(f) ? (costOf(a) ?? 9) - (costOf(b) ?? 9) : (b.size ?? 0) - (a.size ?? 0))).slice(0, 6), house = book.funds.filter((p) => p.h === f.h && p.id !== f.id && !like.includes(p)).slice(0, 4);
  return (
    <main>
      <div className="page-head !mb-4">
        <p className="flex flex-wrap gap-x-2 text-sm t-mid"><Link href="/funds" className="inline-flex min-h-10 items-center hover:underline">Mutual funds</Link><span aria-hidden className="self-center">/</span><Link href={`/funds/category/${f.k}`} className="inline-flex min-h-10 items-center hover:underline">{kind.name}</Link><span aria-hidden className="self-center">/</span><Link href={`/funds/house/${slugOf(f.h)}`} className="inline-flex min-h-10 items-center hover:underline">{f.h}</Link></p>
        <h1 className="t-hero !text-balance">{f.n}</h1>
        <p className="mt-1.5 text-sm t-mid">{kind.holds}. SEBI&apos;s risk scale: {RISKS[f.risk].toLowerCase()}.{track && <> Measured against {indexPage ? <Link href={indexPage} className="underline underline-offset-4">{track.name}</Link> : track.name}.</>}{regularOnly(f) && " The figures are for its regular plan, because the direct one is filed wrongly in the list AMFI publishes."}</p>
        <div className="mt-3 flex flex-wrap gap-2"><FollowFund id={f.id} /><Link href={`/funds/compare?f=${[f.id, ...like.slice(0, 1).map((p) => p.id)].join(",")}`} className="btn-ghost">Compare</Link><ShareLink title={f.n} /></div>
      </div>
      <dl className="mb-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">{facts.map((x, i) => <div key={x.label} className="tile-in card px-4 py-3" style={{ ["--i" as string]: i }}><dt className="text-xs t-muted">{x.label}</dt><dd className="mt-0.5 text-xl font-semibold tabular-nums">{x.value}</dd>{x.note && <dd className="text-xs leading-snug t-muted">{x.note}</dd>}</div>)}</dl>
      <Tabbed onward label="About this fund" items={[
        { id: "made", label: "What it made", content: <Made rows={made} name={f.n} kind={peers?.what ?? null} /> },
        { id: "others", label: "Against others", content: <Against f={f} peers={peers} rank={rank && span ? { ...rank, span } : null} track={track?.name ?? null} /> },
        ...(series ? [{ id: "years", label: "Good and bad years", content: <YearsPart series={series} fall={fall} /> }] : []),
        { id: "cost", label: "Cost", content: <Cost f={f} peers={peers?.list ?? []} words={peers?.what ?? kindWords(f.k)} /> },
        { id: "like", label: "Others like it", content: (
          <div className="grid gap-4 lg:grid-cols-2">
            {like.length > 0 && <Panel title={isIndex(f) ? "Same index, lowest cost first" : `Other ${kindWords(f.k)}`} lead={isIndex(f) ? "They hold the same shares." : "The largest ones, by five-year return a year."}><ul className="divide-y divide-hairline">{like.map((p) => <li key={p.id}><FundRow f={asSlim(p)} note={isIndex(f) ? crore(p.size) : `Charges ${costOf(p)?.toFixed(2) ?? "–"}% a year`} lead={isIndex(f) ? `${costOf(p)?.toFixed(2) ?? "–"}%` : <Pct v={p.yd[2]} />} /></li>)}</ul><Link href={isIndex(f) && track ? `/funds/find?track=${track.key}&sort=cost` : `/funds/category/${f.k}`} className="mt-2 inline-flex min-h-10 items-center text-sm font-medium underline underline-offset-4">See them all</Link></Panel>}
            {house.length > 0 && <Panel title={`More from ${f.h}`} lead="Its largest funds, by five-year return a year."><ul className="divide-y divide-hairline">{house.map((p) => <li key={p.id}><FundRow f={asSlim(p)} lead={<Pct v={p.yd[2]} />} /></li>)}</ul><Link href={`/funds/house/${slugOf(f.h)}`} className="mt-2 inline-flex min-h-10 items-center text-sm font-medium underline underline-offset-4">The house, and companies it owns</Link></Panel>}
          </div>
        ) },
      ]} />
      <FundNote day={f.day} costsOn={book.costsOn} />
      <PageFooter page="fund" />
    </main>
  );
}

function Against({ f, peers, rank, track }: { f: Fund; peers: { list: Fund[]; what: string } | null; rank: { at: number; of: number; span: Span } | null; track: string | null }) {
  const mid = peers ? middle(peers.list) : null, spans = SPANS.map((s, i) => ({ s, rows: [{ label: "This fund", v: f.yd[i], tone: "bg-mark" }, { label: track ?? "Its index", v: f.yb[i], tone: "bg-d1" }, ...(mid ? [{ label: "Middle of its kind", v: mid[i], tone: "bg-border-strong" }] : [])] })).filter((x) => x.rows[0].v !== null), top = Math.max(...spans.flatMap((x) => x.rows.map((r) => Math.abs(r.v ?? 0))), 1);
  const beat = spans.filter((x) => x.rows[1].v !== null), won = beat.filter((x) => x.rows[0].v! > x.rows[1].v!).length;
  return (
    <div className={cn("grid gap-4", rank && "lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]")}>
      <Panel title="Percent a year" lead={isIndex(f) ? "A fund that copies an index should come out just under it. The difference is mostly its charges." : beat.length ? `It is ahead of its index over ${won} of ${beat.length} ${beat.length === 1 ? "period" : "periods"}.` : undefined}>
        {spans.length ? <ul className="grid gap-x-8 gap-y-5 sm:grid-cols-2">{spans.map(({ s, rows }) => (
          <li key={s}><p className="text-sm font-semibold">{s === 1 ? "One year" : `${s} years`}</p>
            <ul className="mt-1.5 space-y-1.5">{rows.map((r, i) => <li key={r.label} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_52px] items-center gap-2 text-sm"><span className={cn("truncate", i ? "t-mid" : "font-medium")}>{r.label}</span><span aria-hidden className="h-2 rounded-full bg-bg-2">{r.v !== null && <span className={cn("bar-in block h-full rounded-full", r.v < 0 ? "bg-danger" : r.tone)} style={{ width: `${Math.max(2, (Math.abs(r.v) / top) * 100)}%`, ["--i" as string]: i * 2 }} />}</span><span className="text-right font-medium tabular-nums">{r.v === null ? "–" : `${r.v.toFixed(1)}%`}</span></li>)}</ul></li>
        ))}</ul> : <p className="text-sm t-mid">It is under a year old.</p>}
      </Panel>
      {rank && peers && (
        <Panel title={`${nth(rank.at)} of ${rank.of}`} lead={`By return over ${rank.span === 1 ? "one year" : `${rank.span} years`}, among ${peers.what}. A place near the top now says little about the next ${rank.span === 1 ? "year" : `${rank.span} years`}.`}><RankDots of={rank.of} at={rank.at} /></Panel>
      )}
    </div>
  );
}

function YearsPart({ series, fall }: { series: NonNullable<ReturnType<typeof seriesOf>>; fall: ReturnType<typeof worstFall> }) {
  const years = yearsOf(series), top = Math.max(...years.map((y) => Math.abs(y.change)), 1), up = Math.max(0, ...years.map((y) => y.change)), down = Math.max(0, ...years.map((y) => -y.change)), room = 132 / (up + down || 1), good = years.filter((y) => y.change > 0).length;
  const runs = ([1, 3, 5] as const).flatMap((n) => { const s = stretches(series, n); return s ? [{ n, ...s }] : []; }), lo = Math.min(0, ...runs.map((r) => r.low)), hi = Math.max(1, ...runs.map((r) => r.high)), X = (v: number) => ((v - lo) / (hi - lo)) * 100;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Panel title="Year by year" lead={years.length ? `It rose in ${good} of ${years.length} calendar years${years.at(-1)?.soFar ? ", this one so far included" : ""}.` : undefined}>
        {years.length > 0 ? (
          <ul className="flex gap-1.5" style={{ height: 132 + 58 }}>{years.map((y, i) => { const tall = Math.max(2, Math.abs(y.change) * room), plus = y.change >= 0; return (
            <li key={y.year} className="relative min-w-0 flex-1 text-center">
              <span aria-hidden className={cn("col-in absolute inset-x-0 mx-auto max-w-9", plus ? "rounded-t-[4px] bg-accent" : "from-top rounded-b-[4px] bg-danger", y.soFar && "opacity-60")} style={{ height: tall, top: 18 + up * room - (plus ? tall : 0), ["--i" as string]: i }} />
              <span className="absolute inset-x-0 text-[11px] font-medium tabular-nums" style={{ top: plus ? 18 + up * room - tall - 17 : 18 + up * room + tall + 1 }}>{Math.round(y.change)}</span>
              <span className="absolute inset-x-0 bottom-0 text-[11px] tabular-nums t-muted">{`’${String(y.year).slice(2)}`}</span>
            </li>
          ); })}</ul>
        ) : <p className="text-sm t-mid">It has not been through a whole calendar year yet.</p>}
        <p className="mt-2 t-caption">Percent.{years.at(-1)?.soFar ? " The last one is the year so far." : ""}{top > 0 && fall ? ` Its deepest fall was ${Math.abs(fall.change).toFixed(0)}%, from ${month(fall.from)} to ${month(fall.low)}${fall.back ? `, made good by ${month(fall.back)}` : ", not made good yet"}.` : ""}</p>
      </Panel>
      {runs.length > 0 && (
        <Panel title="If you had come in at another time" lead="Every start month there is, not only the lucky ones. Percent a year.">
          <ul className="space-y-6 pt-1">{runs.map((r) => (
            <li key={r.n}>
              <p className="text-sm"><b className="font-semibold">Held {r.n === 1 ? "one year" : `${r.n} years`}</b> <span className="t-mid">{r.lost ? `${Math.round((r.lost / r.of) * 100) || "Under 1"}% of ${r.of} starts lost money` : `none of ${r.of} starts lost money`}</span></p>
              <div aria-hidden className="relative mt-2 h-3 rounded-full bg-bg-2">
                {r.low < 0 && <span className="bar-in absolute inset-y-0 rounded-l-full bg-danger" style={{ left: `${X(r.low)}%`, width: `${X(Math.min(0, r.high)) - X(r.low)}%` }} />}
                {r.high > 0 && <span className={cn("bar-in absolute inset-y-0 rounded-r-full bg-accent", r.low >= 0 && "rounded-l-full")} style={{ left: `${X(Math.max(0, r.low))}%`, width: `${X(r.high) - X(Math.max(0, r.low))}%` }} />}
                <span className="absolute -top-1 h-5 w-5 -translate-x-1/2 rounded-full border-[3px] border-card bg-fg" style={{ left: `${X(r.mid)}%` }} />
              </div>
              <p className="mt-1.5 flex justify-between text-xs tabular-nums t-muted"><span>Worst {r.low.toFixed(0)}%</span><span className="font-medium text-fg">Usual {r.mid.toFixed(0)}%</span><span>Best {r.high.toFixed(0)}%</span></p>
            </li>
          ))}</ul>
        </Panel>
      )}
    </div>
  );
}

function Cost({ f, peers, words }: { f: Fund; peers: Fund[]; words: string }) {
  const two = twoCosts(f), own = costOf(f), mid = median(peers.flatMap((p) => costOf(p) ?? []));
  const rows = [...(two ? [{ label: "Direct plan", v: two.direct, tone: "bg-mark" }, { label: "Regular plan", v: two.regular, tone: "bg-d3" }] : own !== null ? [{ label: "This fund", v: own, tone: "bg-mark" }] : []), ...(mid !== null && peers.length > 3 ? [{ label: "Middle of its kind", v: mid, tone: "bg-border-strong" }] : [])], top = Math.max(...rows.map((r) => r.v), 0.01);
  const gap = f.d && f.r && f.yd[2] !== null && f.yr[2] !== null ? f.yd[2] - f.yr[2] : null, n = 120, worth = (rate: number) => { const i = rate / 1200; return i ? ((1 + i) ** n - 1) / i * (1 + i) : n; }, lost = two ? 10_000 * (worth(12 - two.direct) - worth(12 - two.regular)) : null;
  if (!rows.length) return <Panel title="Cost"><p className="text-sm t-mid">AMFI&apos;s sheet has no charge for this fund yet.</p></Panel>;
  return (
    <Panel title="What it takes a year" lead={two ? "Both plans hold the same things. The regular one also pays whoever sold it to you." : "Taken from the price a little every day, so no bill shows it."}>
      <ul className="max-w-2xl space-y-3">{rows.map((r, i) => <li key={r.label} className="grid grid-cols-[112px_minmax(0,1fr)_auto] items-center gap-3 text-sm sm:grid-cols-[150px_minmax(0,1fr)_auto]"><span className={i ? "t-mid" : "font-medium"}>{r.label}</span><span aria-hidden className="h-2.5 rounded-full bg-bg-2"><span className={cn("bar-in block h-full rounded-full", r.tone)} style={{ width: `${Math.max(2, (r.v / top) * 100)}%`, ["--i" as string]: i * 2 }} /></span><span className="text-right tabular-nums"><b className="font-semibold">{r.v.toFixed(2)}%</b> <span className="block text-xs t-muted">{rupees(r.v * 1_000)} on ₹1 lakh</span></span></li>)}</ul>
      <p className="mt-3 max-w-2xl t-caption">The total expense ratio: the house&apos;s fee, the cost of its trading and the taxes on both.{isNew(f) ? " This fund is new, and the figure still carries what its first purchases cost, so it may settle lower." : f.k === "arbitrage" ? " Funds like this trade all the time, so most of it is tax on trades, not a fee." : ""}</p>
      {two && lost !== null && <p className="mt-4 max-w-2xl rounded-md bg-bg-2 px-3 py-2.5 text-sm leading-relaxed">On ₹10,000 a month for ten years, the difference comes to about {money(lost)} if the fund earns 12% a year before charges.{gap !== null && gap > 0 ? ` Over the past five years the direct plan really did make ${gap.toFixed(1)} points a year more.` : ""}</p>}
      <p className="mt-3 flex flex-wrap gap-2"><Link href={`/calculators/fund-fees${two ? `#a=${two.regular}&b=${two.direct}` : own !== null && mid !== null ? `#a=${own}&b=${Number(mid.toFixed(2))}` : ""}`} className="btn-ghost">Try your own amount</Link>{peers.length > 3 && <Link href={`/funds/find?${isIndex(f) ? `track=${trackOf(f.b)?.key}` : `kind=${f.k}`}&sort=cost`} className="btn-ghost">Cheapest {words.length < 40 ? words : "of its kind"} first</Link>}</p>
    </Panel>
  );
}
