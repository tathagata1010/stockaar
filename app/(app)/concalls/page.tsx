import Link from "next/link";
import { Suspense } from "react";
import { AlertTriangle, Check } from "lucide-react";
import { ColumnSwarm } from "@/components/anim/ColumnSwarm";
import { ConcallFilters } from "@/components/ConcallFilters";
import { PageFooter } from "@/components/PageFooter";
import { StepScale } from "@/components/ui/MiniCharts";
import { Panel } from "@/components/ui/Panel";
import { CountBars } from "@/components/ui/Visuals";
import { StockLogo } from "@/components/StockLogo";
import { changesOf, getConcalls } from "@/lib/concalls";
import { OUTLOOKS } from "@/lib/outlook-view";
import { QUALITIES, resultQuality } from "@/lib/result-quality";
import { THEMES, inTheme } from "@/lib/themes";
import { getUniverse } from "@/lib/universe";
import { preview } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = preview({
  title: "Earnings Call Summaries of NSE Companies, Free",
  description: "The latest earnings call of hundreds of NSE companies in three lines, with management tone, result quality, targets raised or cut since the last call, and the exact words behind every line. Free, no login.",
  alternates: { canonical: "/concalls" },
});

const PAGE = 6;
/** Careful first, upbeat last. */
const TONES = [...OUTLOOKS].reverse();
const TONE_INK = [["warn", 1], ["soft", 1], ["d1", 0.5], ["d1", 1]] as const;
const many = (n: number, one: string, more: string) => `${n} ${n === 1 ? one : more}`;
const day = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });

type Props = { searchParams: Promise<Record<string, string | undefined>> };

export default async function ConcallsPage({ searchParams }: Props) {
  const raw = await searchParams;
  const params = Object.fromEntries(Object.entries(raw).filter((e): e is [string, string] => typeof e[1] === "string"));
  return (
    <main>
      <div className="page-head">
        <h1 className="t-hero">Earnings calls</h1>
        <p className="mt-1 max-w-2xl text-sm t-mid">Each company&apos;s latest call in three lines, newest first.<span className="max-sm:hidden"> Open a company to see every line beside the exact words it came from, and what changed since the call before.</span></p>
      </div>
      <ConcallFilters
        params={params}
        tones={OUTLOOKS.map((o) => ({ value: o.value, label: `Tone: ${o.label.toLowerCase()}` }))}
        qualities={QUALITIES.map((q) => ({ value: q.value, label: `Results: ${q.label.toLowerCase()}` }))}
        themes={THEMES.map((t) => ({ value: t.id, label: t.kind === "group" ? `${t.name} group` : t.name }))}
      />
      <Suspense key={JSON.stringify(params)} fallback={<div className="mt-6 h-[60vh] rounded-lg shimmer" />}><List params={params} /></Suspense>
      <PageFooter page="concalls" />
    </main>
  );
}

async function List({ params }: { params: Record<string, string> }) {
  const [calls, universe] = await Promise.all([getConcalls(), getUniverse()]);
  const rows = new Map(universe.map((r) => [r.entry.symbol, r]));
  const needle = (params.q ?? "").trim().toLowerCase().slice(0, 60);
  const all = Object.entries(calls).flatMap(([symbol, call]) => {
    const row = rows.get(symbol);
    if (!row) return [];
    return [{ symbol, call, name: row.entry.name, sector: row.entry.sector, tone: row.outlook?.view ?? null, quality: resultQuality(row.fundamentals), changes: changesOf(call) }];
  });
  const shown = all.filter((c) =>
    (!params.tone || c.tone === params.tone) &&
    (!params.quality || c.quality === params.quality) &&
    (!params.theme || inTheme(params.theme, c.symbol)) &&
    (params.change !== "raised" || c.changes.raised > 0) &&
    (params.change !== "cut" || c.changes.cut > 0) &&
    (!needle || `${c.symbol} ${c.name}`.toLowerCase().includes(needle) || said(c.call).includes(needle)),
  ).sort((a, b) => b.call.at.localeCompare(a.call.at));
  const page = Math.max(1, Math.min(Math.ceil(shown.length / PAGE) || 1, Number(params.page) || 1));
  const link = (n: number) => `/concalls?${new URLSearchParams({ ...params, page: String(n) })}`;

  return (
    <div className="mt-6">
      {!Object.keys(params).some((k) => k !== "page" && params[k]) && <Season all={all} />}
      <p className="mb-3 text-sm t-mid"><span className="text-2xl font-semibold tabular-nums text-fg">{shown.length}</span> of {all.length} calls read{needle && <> mention &ldquo;{params.q}&rdquo;</>}</p>
      {!shown.length && <p className="text-sm t-muted">No calls match. Remove a filter, or search for another word.</p>}
      <ul className="grid gap-4 lg:grid-cols-2">
        {shown.slice((page - 1) * PAGE, page * PAGE).map((c) => {
          const tone = TONES.findIndex((o) => o.value === c.tone), quality = QUALITIES.find((q) => q.value === c.quality)?.label;
          return (
            <li key={c.symbol} className="card flex flex-col p-4 sm:p-5">
              <div className="flex items-start gap-3">
                <StockLogo symbol={c.symbol} size="sm" />
                <div className="min-w-0 flex-1">
                  <Link prefetch={false} href={`/stock/${encodeURIComponent(c.symbol)}#outlook`} className="block truncate font-semibold hover:underline max-sm:-my-2 max-sm:py-2">{c.name}</Link>
                  <span className="t-caption">{day(c.call.at)} · {c.call.kind === "call" ? "Call" : "Presentation"} · {c.sector}</span>
                </div>
                {quality && <span className="chip shrink-0">Results: {quality.toLowerCase()}</span>}
              </div>
              <ul className="mt-3 flex-1 space-y-2 text-sm">
                {c.call.headline.map((b) => (
                  <li key={b.text} className="flex items-start gap-2">
                    {b.good === false ? <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" aria-label="Concern" /> : <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-d3" aria-label="Good news" />}
                    <span>{b.text}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-hairline pt-3">
                {tone >= 0 && <StepScale steps={TONES.map((o) => o.label)} current={tone} />}
                <span className="ml-auto text-xs t-muted">
                  {c.changes.raised || c.changes.cut ? [c.changes.raised && many(c.changes.raised, "target raised", "targets raised"), c.changes.cut && many(c.changes.cut, "target cut", "targets cut")].filter(Boolean).join(", ") : c.call.previousAt ? "No target changed" : ""}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
      {shown.length > PAGE && (
        <nav aria-label="Pages" className="mt-4 flex items-center gap-3 text-sm">
          {page > 1 && <Link href={link(page - 1)} className="btn-ghost">Newer</Link>}
          <span className="t-muted">Page {page} of {Math.ceil(shown.length / PAGE)}</span>
          {page * PAGE < shown.length && <Link href={link(page + 1)} className="btn-ghost">Older</Link>}
        </nav>
      )}
      <p className="mt-4 max-w-3xl t-caption">
        Software writes the three lines from each transcript, and keeps a line only if its figures appear in the sentences it cites. Tone is worked out from what management expects; results are graded from the reported quarter. Search looks through the lines and the sentences behind them.
      </p>
    </div>
  );
}

function said(c: { headline: { text: string }[]; results: { text: string }[]; outlook: { text: string }[]; drivers: { text: string }[]; risks: { text: string }[]; dodged: { text: string }[]; said: string[] }): string {
  return [...c.headline, ...c.results, ...c.outlook, ...c.drivers, ...c.risks, ...c.dodged].map((b) => b.text).concat(c.said).join(" ").toLowerCase();
}

type Read = { symbol: string; name: string; call: { at: string }; tone: string | null; quality: string | null; changes: { raised: number; cut: number } };

/** The season at a glance: every company in the column its management sounded like, and two short counts. Each label is a filter. */
function Season({ all }: { all: Read[] }) {
  const count = (test: (c: Read) => boolean) => all.filter(test).length, share = (n: number, of: number) => Math.round((n / (of || 1)) * 100);
  const toned = count((c) => !!c.tone), graded = count((c) => !!c.quality), raised = count((c) => c.changes.raised > 0), cut = count((c) => c.changes.cut > 0);
  const groups: { title: string; says: string; rows: { label: string; count: number; href: string }[] }[] = [
    { title: "Management tone", says: `${share(count((c) => c.tone === "positive" || c.tone === "upbeat"), toned)}% sound positive or upbeat about what comes next`, rows: TONES.map((o) => ({ label: o.label, count: all.filter((c) => c.tone === o.value).length, href: `/concalls?tone=${o.value}` })) },
    { title: "The quarter's results", says: `${share(count((c) => c.quality === "excellent" || c.quality === "strong"), graded)}% had an excellent or strong quarter`, rows: QUALITIES.map((q) => ({ label: q.label, count: all.filter((c) => c.quality === q.value).length, href: `/concalls?quality=${q.value}` })) },
    { title: "Targets against the call before", says: raised === cut ? "As many raised a target as cut one" : raised > cut ? "More companies raised a target than cut one" : "More companies cut a target than raised one", rows: [
      { label: "Raised one or more", count: all.filter((c) => c.changes.raised > 0).length, href: "/concalls?change=raised" },
      { label: "Cut one or more", count: all.filter((c) => c.changes.cut > 0).length, href: "/concalls?change=cut" },
    ] },
  ];
  return (
    <section aria-label="This season" className="mb-6 grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <Panel title="How management sounded" lead={groups[0].says} aside={<span className="flex flex-wrap gap-1.5">{groups[0].rows.map((r) => <Link key={r.label} href={r.href} className="pill">{r.label}</Link>)}</span>}>
        <ColumnSwarm hash="#outlook" columns={TONES.map((o, k) => ({ label: o.label, ink: TONE_INK[k][0], a: TONE_INK[k][1] }))} rows={all.filter((c) => c.tone).map((c) => ({ s: c.symbol, n: c.name, k: TONES.findIndex((o) => o.value === c.tone), v: day(c.call.at) }))} />
      </Panel>
      <div className="swipe grid gap-4 max-lg:md:grid-cols-2 lg:grid-cols-1">{groups.slice(1).map((g) => <Panel key={g.title} title={g.title} lead={g.says}><CountBars rows={g.rows} /></Panel>)}</div>
    </section>
  );
}
