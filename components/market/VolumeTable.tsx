"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { StockLogo } from "@/components/StockLogo";
import { Delta } from "@/components/ui/StockCells";
import { cn } from "@/lib/utils";

export type VolumeRow = { s: string; n: string; move: number; times: number; traded: number; share: number; usual: number; keptTimes: number; since: number | null };
const FILTERS = [
  { id: "all", label: "All", test: () => true },
  { id: "up", label: "Price up", test: (r: VolumeRow) => r.move > 0 },
  { id: "down", label: "Price down", test: (r: VolumeRow) => r.move < 0 },
  { id: "kept", label: "Kept more than usual", test: (r: VolumeRow) => r.share >= r.usual },
] as const;
const FIRST = 30;

export function VolumeTable({ rows, latest }: { rows: VolumeRow[]; latest: boolean }) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("all");
  const [all, setAll] = useState(false);
  const shown = useMemo(() => rows.filter(FILTERS.find((f) => f.id === filter)!.test), [rows, filter]);
  const top = Math.max(1, ...rows.map((r) => r.times));
  if (!rows.length) return <p className="card p-5 text-sm t-mid">No stock traded three times its usual amount on this day.</p>;
  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-1.5" role="group" aria-label="Which stocks">
        {FILTERS.map((f) => <button key={f.id} type="button" aria-pressed={f.id === filter} onClick={() => setFilter(f.id)} className={cn("rounded-full border px-3.5 py-1.5 text-sm font-medium", f.id === filter ? "border-brand bg-brand text-brand-fg" : "border-border bg-card t-mid hover:text-fg")}>{f.label} <span className="opacity-70">{rows.filter(f.test).length}</span></button>)}
      </div>
      <div className="card overflow-x-auto">
        <table className="data-table">
          <thead><tr><th scope="col">Stock</th><th scope="col" className="!text-left">Money traded vs usual</th><th scope="col">Traded</th><th scope="col">Price that day</th><th scope="col" className="!text-left">Kept for delivery</th><th scope="col">Its usual</th>{!latest && <th scope="col">Since then</th>}</tr></thead>
          <tbody>
            {(all ? shown : shown.slice(0, FIRST)).map((r) => (
              <tr key={r.s}>
                <td><Link href={`/stock/${encodeURIComponent(r.s)}`} className="inline-flex items-center gap-2.5 hover:underline"><StockLogo symbol={r.s} size="xs" /><span><span className="block font-medium">{r.s}</span><span className="block max-w-44 truncate text-xs t-muted">{r.n}</span></span></Link></td>
                <td className="!text-left"><span className="inline-flex items-center gap-2"><span aria-hidden className="h-2 w-24"><span className="bar-in block h-full rounded-full bg-brand" style={{ width: `${Math.max(4, Math.sqrt(r.times / top) * 100)}%` }} /></span><span className="font-medium">{r.times.toFixed(1)}×</span></span></td>
                <td>₹{(r.traded / 100).toLocaleString("en-IN", { maximumFractionDigits: r.traded < 1000 ? 1 : 0 })} cr</td>
                <td><Delta value={r.move} /></td>
                <td className="!text-left"><span className="inline-flex items-center gap-2"><span aria-hidden className="relative h-2 w-24 overflow-hidden rounded-full bg-bg-2"><span className="bar-in block h-full bg-brand" style={{ width: `${r.share}%` }} /><span className="absolute inset-y-0 w-0.5 bg-mark" style={{ left: `${r.usual}%` }} /></span>{r.share}%</span></td>
                <td className="t-mid">{r.usual}%</td>
                {!latest && <td><Delta value={r.since} /></td>}
              </tr>
            ))}
            {!shown.length && <tr><td colSpan={7} className="!text-left t-muted">None on this day.</td></tr>}
          </tbody>
        </table>
      </div>
      {!all && shown.length > FIRST && <button type="button" onClick={() => setAll(true)} className="btn-ghost mt-3">Show all {shown.length}</button>}
    </div>
  );
}
