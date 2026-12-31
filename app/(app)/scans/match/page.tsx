import Link from "next/link";
import { Suspense } from "react";
import { Regroup } from "@/components/anim/Regroup";
import { PageFooter } from "@/components/PageFooter";
import { Preparing } from "@/components/scans/Preparing";
import { ScanTable } from "@/components/scans/ScanTable";
import { StockPickerLink } from "@/components/scans/StockPickerLink";
import { asOfLabel, getScanData } from "@/lib/scan-data";
import { matchesOf } from "@/lib/regroup";
import { SCANS } from "@/lib/scans";
import { preview } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = preview({
  title: "Scan Match: Which Scans Does a Stock Pass?",
  description: "Pick any NSE stock to see every scan it passes and every caution it raises, or rank all stocks by how many scans they match.",
  alternates: { canonical: "/scans/match" },
});

type Props = { searchParams: Promise<{ symbol?: string }> };

export default async function ScanMatchPage({ searchParams }: Props) {
  const symbol = (await searchParams).symbol?.toUpperCase();
  return (
    <main>
      <div className="page-head">
        <Link href="/scans" className="text-sm t-muted hover:text-fg hover:underline">All scans</Link>
        <h1 className="mt-1 t-hero">Scan Match</h1>
        <p className="mt-1 text-sm t-mid">
          Stocks that pass many scans at once have several things going on.<span className="max-sm:hidden"> That makes them worth reading about first. It does not make them good investments.</span>
        </p>
        <div className="mt-4 max-w-sm"><StockPickerLink symbol={symbol} /></div>
      </div>
      <Suspense key={symbol} fallback={<div className="h-96 rounded-lg shimmer" />}>
        <Body symbol={symbol} />
      </Suspense>
      <PageFooter page="scan-match" />
    </main>
  );
}

async function Body({ symbol }: { symbol?: string }) {
  const data = await getScanData();
  if (!data) return <Preparing what="matches" />;
  const { results, snap } = data;
  const row = symbol ? results.rows[symbol] : undefined;
  const passed = new Set(symbol ? results.bySymbol[symbol] ?? [] : []);

  return (
    <>
      {symbol && !row && <p className="mb-8 text-sm text-danger">{symbol} is not one of the stocks covered here.</p>}
      {row && (
        <section className="mb-10">
          <h2 className="t-h2">
            <Link href={`/stock/${row.s}`} className="hover:underline">{row.n}</Link> passes {row.m} of {SCANS.filter((s) => s.group !== "Caution").length} scans
            {row.c > 0 && `, with ${row.c} ${row.c === 1 ? "caution" : "cautions"}`}
          </h2>
          {passed.size === 0 ? (
            <p className="mt-2 text-sm t-muted">No scan picks it up right now. Nothing stands out in its price, volume or reported figures.</p>
          ) : (
            <ul className="mt-3 border-t border-border">
              {SCANS.filter((s) => passed.has(s.id)).map((s) => (
                <li key={s.id} className="border-b border-hairline">
                  <Link href={`/scans/${s.id}`} className="grid gap-x-6 gap-y-0.5 py-2.5 text-sm hover:bg-bg-2 sm:grid-cols-[220px_1fr] sm:px-2">
                    <span className={s.group === "Caution" ? "font-medium text-warning" : "font-medium"}>{s.name}</span>
                    <span className="t-muted">{s.rule}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      {!symbol && <section className="card mb-6 p-4 sm:p-5"><Regroup data={matchesOf(Object.values(results.rows))} label="Sorted by" className="h-[250px]" /></section>}
      <h2 className="mb-3 t-h2">Stocks passing the most scans</h2>
      <ScanTable
        rows={Object.values(results.rows).filter((r) => r.m >= 2)}
        columns={["m", "c", "p", "d", "r3m", "r1y", "pe", "mc"]}
        sortBy="m"
        filename="scan-match"
      />
      <p className="mt-3 t-caption">Prices up to {asOfLabel(snap.asOf)}. Cautions are counted separately.</p>
    </>
  );
}
