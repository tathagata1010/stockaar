import Link from "next/link";
import { Suspense } from "react";
import { AlertTriangle, Check } from "lucide-react";
import { ConcallFilters } from "@/components/ConcallFilters";
import { PageFooter } from "@/components/PageFooter";
import { StockLogo } from "@/components/StockLogo";
import { changesOf, getConcalls } from "@/lib/concalls";
import { OUTLOOKS } from "@/lib/outlook-view";
import { QUALITIES, resultQuality } from "@/lib/result-quality";
import { THEMES, inTheme } from "@/lib/themes";
import { getUniverse } from "@/lib/universe";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Earnings Call Summaries of NSE Companies, Free",
  description: "The latest earnings call of hundreds of NSE companies in three lines, with management tone, result quality, targets raised or cut since the last call, and the exact words behind every line. Free, no login.",
  alternates: { canonical: "/concalls" },
};

const PAGE = 40;
const day = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });

type Props = { searchParams: Promise<Record<string, string | undefined>> };

export default async function ConcallsPage({ searchParams }: Props) {
  const raw = await searchParams;
  const params = Object.fromEntries(Object.entries(raw).filter((e): e is [string, string] => typeof e[1] === "string"));
  return (
    <main>
      <div className="page-head">
        <h1 className="t-hero">Earnings calls</h1>
        <p className="mt-1 max-w-2xl text-sm t-mid">Each company&apos;s latest call in three lines, newest first. Open a company to see every line beside the exact words it came from, and what changed since the call before.</p>
      </div>
      <ConcallFilters
        params={params}
        tones={OUTLOOKS.map((o) => ({ value: o.value, label: `Tone: ${o.label.toLowerCase()}` }))}
        qualities={QUALITIES.map((q) => ({ value: q.value, label: `Results: ${q.label.toLowerCase()}` }))}
        themes={THEMES.map((t) => ({ value: t.id, label: t.kind === "group" ? `${t.name} group` : t.name }))}
      />
      <Suspense key={JSON.stringify(params)} fallback={<div className="mt-6 h-[60vh] rounded-lg shimmer" />}><List params={params} /></Suspense>
      <PageFooter kind="market" page="concalls" />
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
      <ul className="border-t border-border">
        {shown.slice((page - 1) * PAGE, page * PAGE).map((c) => (
          <li key={c.symbol} className="grid gap-x-8 gap-y-3 border-b border-hairline py-4 md:grid-cols-[220px_minmax(0,1fr)_260px]">
            <Link href={`/stock/${encodeURIComponent(c.symbol)}#outlook`} className="flex items-start gap-2.5 hover:underline">
              <StockLogo symbol={c.symbol} size="xs" />
              <span className="min-w-0">
                <span className="block font-medium">{c.name}</span>
                <span className="t-caption">{day(c.call.at)} · {c.call.kind === "call" ? "call" : "presentation"} · {c.sector}</span>
              </span>
            </Link>
            <ul className="space-y-1 text-sm">
              {c.call.headline.map((b) => (
                <li key={b.text} className="flex items-start gap-2">
                  {b.good === false ? <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" aria-label="Concern" /> : <Check className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-label="Good news" />}
                  <span>{b.text}</span>
                </li>
              ))}
            </ul>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
              <dt className="t-muted">Tone</dt><dd>{OUTLOOKS.find((o) => o.value === c.tone)?.label ?? "—"}</dd>
              <dt className="t-muted">Results</dt><dd>{QUALITIES.find((q) => q.value === c.quality)?.label ?? "—"}</dd>
              <dt className="t-muted">Targets</dt><dd>{c.changes.raised || c.changes.cut ? [c.changes.raised && `${c.changes.raised} raised`, c.changes.cut && `${c.changes.cut} cut`].filter(Boolean).join(", ") : c.call.previousAt ? "No change" : "—"}</dd>
              <dt className="t-muted">Congratulations</dt><dd className="tabular-nums">{c.call.congrats}</dd>
            </dl>
          </li>
        ))}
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

type Read = { tone: string | null; quality: string | null; changes: { raised: number; cut: number } };

/** The season in three small charts. Each bar is a filter: click it to see those calls. */
function Season({ all }: { all: Read[] }) {
  const groups: { title: string; rows: { label: string; count: number; href: string }[] }[] = [
    { title: "Management tone", rows: [...OUTLOOKS].reverse().map((o) => ({ label: o.label, count: all.filter((c) => c.tone === o.value).length, href: `/concalls?tone=${o.value}` })) },
    { title: "The quarter's results", rows: QUALITIES.map((q) => ({ label: q.label, count: all.filter((c) => c.quality === q.value).length, href: `/concalls?quality=${q.value}` })) },
    { title: "Targets against the call before", rows: [
      { label: "Raised one or more", count: all.filter((c) => c.changes.raised > 0).length, href: "/concalls?change=raised" },
      { label: "Cut one or more", count: all.filter((c) => c.changes.cut > 0).length, href: "/concalls?change=cut" },
    ] },
  ];
  return (
    <section aria-label="This season" className="mb-8 grid gap-x-12 gap-y-6 border-y border-border py-5 md:grid-cols-3">
      {groups.map((g) => {
        const top = Math.max(...g.rows.map((r) => r.count), 1);
        return (
          <div key={g.title}>
            <h2 className="t-h3">{g.title}</h2>
            <ul className="mt-2 space-y-1">
              {g.rows.map((r) => (
                <li key={r.label}>
                  <Link href={r.href} className="grid grid-cols-[minmax(0,130px)_minmax(0,1fr)_36px] items-center gap-3 rounded px-1 py-1 text-sm hover:bg-bg-2" title={`${r.count} companies: ${r.label.toLowerCase()}`}>
                    <span className="truncate t-mid">{r.label}</span>
                    <span aria-hidden className="h-2.5 rounded-sm bg-bg-2">
                      <span className="block h-full rounded-sm bg-brand" style={{ width: `${Math.max(2, (r.count / top) * 100)}%` }} />
                    </span>
                    <span className="text-right tabular-nums">{r.count}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </section>
  );
}
