import Link from "next/link";
import { Suspense } from "react";
import { PageFooter } from "@/components/PageFooter";
import { Preparing } from "@/components/scans/Preparing";
import { StockLogo } from "@/components/StockLogo";
import { MoreRows } from "@/components/ui/More";
import { Panel } from "@/components/ui/Panel";
import { Tabbed } from "@/components/ui/Tabbed";
import { Delta } from "@/components/ui/StockCells";
import { MoveBar, MoveList } from "@/components/ui/Visuals";
import { asOfLabel, getScanData } from "@/lib/scan-data";
import { themeStats, type ThemeStats } from "@/lib/theme-data";
import { THEMES } from "@/lib/themes";
import { preview } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = preview({
  title: "Stock Themes: Defence, Railways, EV, Solar and More",
  description: `${THEMES.length} themes and business groups on the NSE, from defence and railways to PSU and Tata stocks, with how each has done over a month, three months and a year.`,
  alternates: { canonical: "/themes" },
});

export default function ThemesPage() {
  return (
    <main>
      <div className="page-head">
        <h1 className="t-hero">Themes</h1>
        <p className="mt-1 text-sm t-mid">Companies that rise and fall on the same story. Each company counts equally, whatever its size.</p>
      </div>
      <Suspense fallback={<div className="h-[640px] rounded-lg shimmer" />}><Body /></Suspense>
      <PageFooter page="themes" />
    </main>
  );
}

async function Body() {
  const data = await getScanData();
  if (!data) return <Preparing what="themes" />;
  const stats = THEMES.map((t) => themeStats(t, data.results)).sort((a, b) => (b.r3m ?? -999) - (a.r3m ?? -999));
  const lead = [...stats].filter((s) => s.r1m !== null).sort((a, b) => b.r1m! - a.r1m!);
  const words = (v: number) => `${v >= 0 ? "up" : "down"} ${Math.abs(v).toFixed(1)}%`;
  const item = (s: ThemeStats) => ({ label: s.theme.name, href: `/themes/${s.theme.id}`, move: s.r1m!, note: `${s.rows.length} companies` });
  return (
    <div className="space-y-6">
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Gaining this month" lead={lead[0] && `${lead[0].theme.name} did best, ${words(lead[0].r1m!)} on average`}><MoveList items={lead.slice(0, 5).map(item)} /></Panel>
        <Panel title="Losing this month" lead={lead[0] && `${lead.at(-1)!.theme.name} did worst, ${words(lead.at(-1)!.r1m!)} on average`}><MoveList items={lead.slice(-5).reverse().map(item)} /></Panel>
      </div>
      <Tabbed label="Group by" items={(["theme", "group"] as const).map((k) => { const list = stats.filter((s) => s.theme.kind === k); return { id: `by-${k}`, label: k === "theme" ? "Themes" : "Business groups", count: list.length, content: <ThemeTable stats={list} /> }; })} />
      <p className="t-caption">Average change up to {asOfLabel(data.snap.asOf)}, best three months first. Lists are picked by hand from the companies covered here, so a theme can have more listed companies than shown.</p>
    </div>
  );
}

function ThemeTable({ stats }: { stats: ThemeStats[] }) {
  const most = Math.max(...stats.map((s) => Math.abs(s.r3m ?? 0)), 0.01);
  return (
      <div className="overflow-x-auto card">
        <table className="data-table">
          <thead><tr><th>Theme</th><th className="hidden !text-left md:table-cell">Largest</th><th className="num">1 month</th><th className="num">3 months</th><th className="num">1 year</th><th className="num">In a rising trend</th></tr></thead>
          <MoreRows first={12} span={6}>
            {stats.map(({ theme, rows, r1m, r3m, r1y, rising }) => (
              <tr key={theme.id}>
                <td className="min-w-48">
                  <Link href={`/themes/${theme.id}`} className="font-medium hover:underline">{theme.name}</Link>
                  <span className="block t-caption">{rows.length} companies</span>
                </td>
                <td className="hidden md:table-cell">
                  <span className="flex gap-1" aria-hidden>{[...rows].sort((a, b) => (b.mc ?? 0) - (a.mc ?? 0)).slice(0, 5).map((r) => <StockLogo key={r.s} symbol={r.s} size="xs" />)}</span>
                </td>
                <td className="num"><Delta value={r1m} /></td>
                <td className="num"><span className="flex items-center justify-end gap-3">{r3m !== null && <MoveBar value={r3m} most={most} className="hidden w-24 lg:block" />}<Delta value={r3m} className="w-16" /></span></td>
                <td className="num"><Delta value={r1y} /></td>
                <td className="num">
                  <span className="inline-flex items-center gap-2">
                    <span aria-hidden className="hidden h-2 w-20 rounded-full bg-bg-2 sm:block"><span className="bar-in block h-full rounded-full bg-d1" style={{ width: `${rising}%` }} /></span>
                    <span className="w-10">{rising}%</span>
                  </span>
                </td>
              </tr>
            ))}
          </MoreRows>
        </table>
      </div>
  );
}
