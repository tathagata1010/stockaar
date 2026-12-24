// A group of companies as one picture: what ₹100 in it became, its returns, and who led.
import Link from "next/link";
import { HistoryChart } from "@/components/charts/HistoryChart";
import { Panel } from "@/components/ui/Panel";
import { Delta } from "@/components/ui/StockCells";
import { MoveList } from "@/components/ui/Visuals";
import type { ScanData } from "@/lib/scan-data";
import { themeHistory, themeStats } from "@/lib/theme-data";

export function GroupPicture({ name, symbols, data, upbeatHref }: { name: string; symbols: string[]; data: ScanData; upbeatHref: string }) {
  const s = themeStats({ symbols }, data.results), history = themeHistory(s.rows, data.snap), end = history.at(-1);
  const read = s.rows.filter((r) => r.ol !== null).length, upbeat = s.rows.filter((r) => r.ol === "upbeat").length;
  const year = s.rows.filter((r) => r.r1y !== null).sort((a, b) => b.r1y! - a.r1y!);
  const list = (rows: typeof year) => rows.map((r) => ({ label: r.n, symbol: r.s, href: `/stock/${encodeURIComponent(r.s)}`, move: r.r1y! }));
  return (
    <div className="swipe grid gap-4 lg:grid-cols-3 max-sm:[&>*]:!basis-[88%]">
      {end && (
        <Panel className="lg:col-span-2" title={`₹100 a year ago is now ₹${Math.round(end.theme)}`} lead={`Spread equally over these companies. In the Nifty 50 it is ₹${Math.round(end.nifty)}.`}>
          <HistoryChart points={history} series={[{ key: "theme", label: name, tone: "d1" }, { key: "nifty", label: "Nifty 50", tone: "muted" }]} />
          <p className="mt-2 flex gap-4 text-xs t-muted">
            <span className="inline-flex items-center gap-1.5"><span aria-hidden className="h-0.5 w-4 bg-d1" /> {name}</span>
            <span className="inline-flex items-center gap-1.5"><span aria-hidden className="h-0.5 w-4 bg-border-strong" /> Nifty 50</span>
          </p>
        </Panel>
      )}
      <Panel title="The group on average" note="Every company counts equally, whatever its size.">
        <dl className="-my-2 divide-y divide-hairline text-sm">
          <Fact label="1 month"><Delta value={s.r1m} /></Fact>
          <Fact label="3 months"><Delta value={s.r3m} /></Fact>
          <Fact label="1 year"><Delta value={s.r1y} /></Fact>
          <Fact label="In a rising trend">{s.rising}% of {s.rows.length}</Fact>
          {read > 0 && <Fact label="Management upbeat">{upbeat ? <Link href={upbeatHref} className="underline underline-offset-4">{upbeat} of {read} read</Link> : `None of ${read} read`}</Fact>}
        </dl>
      </Panel>
      {year.length >= 8 && (
        <div className="grid gap-4 max-sm:contents sm:grid-cols-2 lg:col-span-3 max-sm:[&>*]:shrink-0 max-sm:[&>*]:basis-[88%] max-sm:[&>*]:snap-start">
          <Panel title="Best over a year"><MoveList className="-my-1" items={list(year.slice(0, 4))} /></Panel>
          <Panel title="Worst over a year"><MoveList className="-my-1" items={list(year.slice(-4).reverse())} /></Panel>
        </div>
      )}
    </div>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="flex items-center justify-between gap-4 py-2.5"><dt className="t-mid">{label}</dt><dd className="font-medium">{children}</dd></div>;
}
