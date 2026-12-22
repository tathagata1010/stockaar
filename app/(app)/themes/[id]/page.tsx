import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { HistoryChart } from "@/components/charts/HistoryChart";
import { PageFooter } from "@/components/PageFooter";
import { Preparing } from "@/components/scans/Preparing";
import { ScanTable } from "@/components/scans/ScanTable";
import { ShareLink } from "@/components/ShareLink";
import { Delta } from "@/components/ui/StockCells";
import { asOfLabel, getScanData } from "@/lib/scan-data";
import { themeHistory, themeStats } from "@/lib/theme-data";
import { THEMES, findTheme, type Theme } from "@/lib/themes";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };
const heading = (t: Theme) => (t.kind === "group" ? `${t.name} group stocks` : `${t.name.replace(/ stocks$/i, "")} stocks`);

export async function generateMetadata({ params }: Props) {
  const theme = findTheme((await params).id);
  if (!theme) return {};
  return {
    title: `${heading(theme)} in India: List, Returns and Outlook`,
    description: `${theme.about} ${theme.symbols.length} NSE companies compared on returns, growth, debt and what management expects. Free, no login.`,
    alternates: { canonical: `/themes/${theme.id}` },
  };
}

export default async function ThemePage({ params }: Props) {
  const theme = findTheme((await params).id);
  if (!theme) notFound();
  return (
    <main>
      <div className="page-head">
        <Link href="/themes" className="text-sm t-muted hover:text-fg hover:underline">All themes</Link>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
          <h1 className="t-hero">{heading(theme)}</h1>
          <ShareLink title={heading(theme)} />
        </div>
        <p className="mt-1 text-sm t-mid">{theme.about}</p>
      </div>
      <Suspense fallback={<div className="h-[640px] rounded-lg shimmer" />}><Body theme={theme} /></Suspense>
      <section className="mt-12">
        <h2 className="t-h2">Other themes</h2>
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-2 text-sm">
          {THEMES.filter((t) => t.id !== theme.id && t.kind === theme.kind).slice(0, 14).map((t) => <Link key={t.id} href={`/themes/${t.id}`} className="t-mid underline-offset-4 hover:text-fg hover:underline">{t.name}</Link>)}
        </p>
      </section>
      <PageFooter kind="market" page="theme" />
    </main>
  );
}

async function Body({ theme }: { theme: Theme }) {
  const data = await getScanData();
  if (!data) return <Preparing what="theme" />;
  const s = themeStats(theme, data.results);
  const history = themeHistory(s.rows, data.snap);
  const end = history[history.length - 1];
  const upbeat = s.rows.filter((r) => r.ol === "upbeat").length;
  const read = s.rows.filter((r) => r.ol !== null).length;
  return (
    <div className="space-y-10">
      <div className="grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1fr)_320px]">
        {end && (
          <section>
            <h2 className="t-h2">₹100 a year ago</h2>
            <p className="mb-3 mt-0.5 text-sm t-mid">Spread equally over these companies it is now about <b className="text-fg">₹{Math.round(end.theme)}</b>. In the Nifty it is ₹{Math.round(end.nifty)}.</p>
            <HistoryChart points={history} series={[{ key: "theme", label: theme.name, tone: "brand2" }, { key: "nifty", label: "Nifty 50", tone: "muted" }]} />
            <p className="mt-1 flex gap-4 text-xs t-muted">
              <span className="inline-flex items-center gap-1.5"><span aria-hidden className="h-0.5 w-4 bg-mark" /> {theme.name}</span>
              <span className="inline-flex items-center gap-1.5"><span aria-hidden className="h-0.5 w-4 bg-muted" /> Nifty 50</span>
            </p>
          </section>
        )}
        <dl className="divide-y divide-hairline self-start border-y border-border text-sm">
          <Fact label="1 month"><Delta value={s.r1m} /></Fact>
          <Fact label="3 months"><Delta value={s.r3m} /></Fact>
          <Fact label="1 year"><Delta value={s.r1y} /></Fact>
          <Fact label="In a rising trend">{s.rising}% of companies</Fact>
          {read > 0 && (
            <Fact label="Management upbeat">
              {upbeat ? <Link href={`/screener?theme=${theme.id}&outlook=upbeat`} className="underline underline-offset-4">{upbeat} of {read} read</Link> : `None of ${read} read`}
            </Fact>
          )}
        </dl>
      </div>
      <section>
        <h2 className="mb-3 t-h2">The companies</h2>
        <ScanTable rows={s.rows} columns={["sp", "st", "p", "r3m", "r1y", "ey", "pe", "ol", "mc"]} sortBy="mc" filters={false} filename={theme.id} />
        <p className="mt-3 t-caption">Prices up to {asOfLabel(data.snap.asOf)}. Averages count every company equally. The list is picked by hand; write to us if one is missing.</p>
      </section>
    </div>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="flex items-center justify-between gap-4 py-2.5"><dt className="t-mid">{label}</dt><dd className="font-medium">{children}</dd></div>;
}
