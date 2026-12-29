import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageFooter } from "@/components/PageFooter";
import { Preparing } from "@/components/scans/Preparing";
import { GroupPicture } from "@/components/scans/GroupPicture";
import { ScanTable } from "@/components/scans/ScanTable";
import { ShareLink } from "@/components/ShareLink";
import { asOfLabel, getScanData } from "@/lib/scan-data";
import { THEMES, findTheme, type Theme } from "@/lib/themes";
import { preview } from "@/lib/seo";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };
const heading = (t: Theme) => (t.kind === "group" ? `${t.name} group stocks` : `${t.name.replace(/ stocks$/i, "")} stocks`);

export async function generateMetadata({ params }: Props) {
  const theme = findTheme((await params).id);
  if (!theme) return {};
  return preview({
    title: `${heading(theme)} in India: List, Returns and Outlook`,
    description: `${theme.about} ${theme.symbols.length} NSE companies compared on returns, growth, debt and what management expects. Free, no login.`,
    alternates: { canonical: `/themes/${theme.id}` },
  });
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
        <p className="mt-3 flex flex-wrap gap-2">
          {THEMES.filter((t) => t.id !== theme.id && t.kind === theme.kind).slice(0, 14).map((t) => <Link key={t.id} href={`/themes/${t.id}`} className="pill">{t.name}</Link>)}
        </p>
      </section>
      <PageFooter page="theme" />
    </main>
  );
}

async function Body({ theme }: { theme: Theme }) {
  const data = await getScanData();
  if (!data) return <Preparing what="theme" />;
  const rows = theme.symbols.flatMap((s) => data.results.rows[s] ?? []);
  return (
    <div className="space-y-10">
      <GroupPicture name={theme.name} symbols={theme.symbols} data={data} upbeatHref={`/screener?theme=${theme.id}&outlook=upbeat`} />
      <section>
        <h2 className="mb-3 t-h2">The companies</h2>
        <ScanTable rows={rows} columns={["sp", "st", "p", "r3m", "r1y", "ey", "pe", "ol", "mc"]} sortBy="mc" filters={false} filename={theme.id} />
        <p className="mt-3 t-caption">Prices up to {asOfLabel(data.snap.asOf)}. The list is picked by hand; write to us if one is missing.</p>
      </section>
    </div>
  );
}
