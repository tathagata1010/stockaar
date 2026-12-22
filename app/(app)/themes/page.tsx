import Link from "next/link";
import { Suspense } from "react";
import { PageFooter } from "@/components/PageFooter";
import { Preparing } from "@/components/scans/Preparing";
import { StockLogo } from "@/components/StockLogo";
import { Delta } from "@/components/ui/StockCells";
import { asOfLabel, getScanData } from "@/lib/scan-data";
import { themeStats, type ThemeStats } from "@/lib/theme-data";
import { THEMES } from "@/lib/themes";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Stock Themes: Defence, Railways, EV, Solar and More",
  description: `${THEMES.length} themes and business groups on the NSE, from defence and railways to PSU and Tata stocks, with how each has done over a month, three months and a year.`,
  alternates: { canonical: "/themes" },
};

export default function ThemesPage() {
  return (
    <main>
      <div className="page-head">
        <h1 className="t-hero">Themes</h1>
        <p className="mt-1 text-sm t-mid">Companies that rise and fall on the same story. Each company counts equally, whatever its size.</p>
      </div>
      <Suspense fallback={<div className="h-[640px] rounded-lg shimmer" />}><Body /></Suspense>
      <PageFooter kind="market" page="themes" />
    </main>
  );
}

async function Body() {
  const data = await getScanData();
  if (!data) return <Preparing what="themes" />;
  const stats = THEMES.map((t) => themeStats(t, data.results)).sort((a, b) => (b.r3m ?? -999) - (a.r3m ?? -999));
  return (
    <div className="space-y-12">
      <ThemeTable title="By theme" stats={stats.filter((s) => s.theme.kind === "theme")} />
      <ThemeTable title="By business group" stats={stats.filter((s) => s.theme.kind === "group")} />
      <p className="t-caption">Average change up to {asOfLabel(data.snap.asOf)}, best three months first. Lists are picked by hand from the companies covered here, so a theme can have more listed companies than shown.</p>
    </div>
  );
}

function ThemeTable({ title, stats }: { title: string; stats: ThemeStats[] }) {
  return (
    <section>
      <h2 className="mb-3 t-h2">{title}</h2>
      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="data-table">
          <thead><tr><th>Theme</th><th className="hidden !text-left md:table-cell">Largest</th><th className="num">1 month</th><th className="num">3 months</th><th className="num">1 year</th><th className="num">In a rising trend</th></tr></thead>
          <tbody>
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
                <td className="num"><Delta value={r3m} /></td>
                <td className="num"><Delta value={r1y} /></td>
                <td className="num">
                  <span className="inline-flex items-center gap-2">
                    <span aria-hidden className="hidden h-2 w-20 rounded-sm bg-bg-2 sm:block"><span className="block h-full rounded-sm bg-brand" style={{ width: `${rising}%` }} /></span>
                    <span className="w-10">{rising}%</span>
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
