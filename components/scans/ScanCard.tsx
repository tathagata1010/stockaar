import Link from "next/link";
import { ScanArt } from "@/components/scans/ScanArt";
import { StockLogo } from "@/components/StockLogo";
import type { ScanData } from "@/lib/scan-data";
import type { Scan } from "@/lib/scans";

/** Beat-the-market share of a scan and of any stock, whichever record it has. */
function past(id: string, data: ScanData | null): { list: number; any: number } | null {
  const p = data?.snap.record.scans[id], any = data?.snap.record.any;
  if (p && any) return { list: p.beat, any: any.beat };
  const d = data?.delivery.by[id];
  return d && data?.delivery.any ? { list: d.up, any: data.delivery.any.up } : null;
}

/** One scan: what it looks for, how many it found, the largest of them, and how such lists did. */
export function ScanCard({ scan, data }: { scan: Scan; data: ScanData | null }) {
  const symbols = data?.results.byScan[scan.id] ?? [], rows = data?.results.rows ?? {};
  const top = [...symbols].sort((a, b) => (rows[b]?.mc ?? 0) - (rows[a]?.mc ?? 0)).slice(0, 4);
  const record = past(scan.id, data);
  return (
    <Link href={`/scans/${scan.id}`} className="card flex h-full flex-col p-4">
      <span className="flex items-start justify-between gap-3">
        <ScanArt id={scan.id} group={scan.group} />
        <span className="text-right"><span className="block text-2xl font-semibold leading-none tabular-nums">{data ? symbols.length : "–"}</span><span className="t-caption">{symbols.length === 1 ? "stock" : "stocks"}</span></span>
      </span>
      <span className="mt-3 text-[15px] font-semibold leading-snug">{scan.name}</span>
      <span className="mt-1 text-sm leading-snug t-mid">{scan.finds}</span>
      <span className="mt-auto flex items-end justify-between gap-3 pt-3">
        <span className="t-caption">{record ? <>Beat the market {record.list}% of the time. Any stock: {record.any}%</> : null}</span>
        <span className="flex shrink-0 -space-x-1.5" aria-hidden>{top.map((s) => <span key={s} className="rounded-md ring-2 ring-card"><StockLogo symbol={s} size="xs" /></span>)}</span>
      </span>
    </Link>
  );
}
