"use client";

import Link from "next/link";
import { ArrowDown, ArrowUp, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Sparkline } from "@/components/charts/Sparkline";
import { Delta } from "@/components/ui/StockCells";
import type { IndexGroup } from "@/lib/index-days";
import { cn } from "@/lib/utils";

export type IndexListRow = { slug: string; href: string; n: string; g: IndexGroup; level: number; d1: number | null; w1: number | null; m1: number | null; m3: number | null; m6: number | null; y1: number | null; pe: number | null; place: number | null; dy: number | null; spark: number[] };
type Key = "level" | "d1" | "w1" | "m1" | "m3" | "m6" | "y1" | "pe" | "place" | "dy";
const COLUMNS: [Key, string][] = [["level", "Level"], ["d1", "Day"], ["w1", "Week"], ["m1", "1 month"], ["m3", "3 months"], ["m6", "6 months"], ["y1", "1 year"], ["pe", "P/E"], ["place", "P/E against its past"], ["dy", "Dividend yield"]];
const GROUPS: { id: IndexGroup; label: string }[] = [{ id: "Main", label: "Whole market" }, { id: "Sectors", label: "Sectors" }, { id: "Themes", label: "Themes" }, { id: "Styles", label: "Strategies" }];

export function IndexTable({ rows }: { rows: IndexListRow[] }) {
  const [group, setGroup] = useState<IndexGroup>("Sectors");
  const [find, setFind] = useState("");
  const [sort, setSort] = useState<{ key: Key; down: boolean }>({ key: "m1", down: true });
  const shown = useMemo(() => {
    const q = find.trim().toLowerCase();
    return rows.filter((r) => (q ? r.n.toLowerCase().includes(q) : r.g === group)).sort((a, b) => ((b[sort.key] ?? -Infinity) - (a[sort.key] ?? -Infinity)) * (sort.down ? 1 : -1));
  }, [rows, group, find, sort]);
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Kind of index">
          {GROUPS.map((g) => (
            <button key={g.id} type="button" aria-pressed={!find && group === g.id} onClick={() => { setGroup(g.id); setFind(""); }} className={cn("rounded-full border px-3.5 py-1.5 text-sm font-medium", !find && group === g.id ? "border-brand bg-brand text-brand-fg" : "border-border bg-card t-mid hover:text-fg")}>
              {g.label} <span className="opacity-70">{rows.filter((r) => r.g === g.id).length}</span>
            </button>
          ))}
        </div>
        <label className="relative ml-auto w-full sm:w-64">
          <span className="sr-only">Find an index</span>
          <Search aria-hidden className="absolute left-3 top-2.5 h-4 w-4 t-muted" />
          <input value={find} onChange={(e) => setFind(e.target.value)} placeholder="Find an index" className="h-9 w-full rounded-full border border-border bg-card pl-9 pr-3 text-sm" />
        </label>
      </div>
      <div className="card overflow-x-auto">
        <table className="data-table">
          <thead>
            <tr>
              <th scope="col">Index</th><th scope="col">Past year</th>
              {COLUMNS.map(([key, label]) => (
                <th key={key} scope="col" aria-sort={sort.key === key ? (sort.down ? "descending" : "ascending") : undefined}>
                  <button type="button" onClick={() => setSort((s) => ({ key, down: s.key === key ? !s.down : true }))} className={cn("inline-flex items-center gap-1", sort.key === key && "text-fg")}>
                    {label}{sort.key === key && (sort.down ? <ArrowDown className="h-3 w-3" /> : <ArrowUp className="h-3 w-3" />)}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.slug}>
                <td><Link href={r.href} className="font-medium underline-offset-4 hover:underline">{r.n}</Link></td>
                <td><Sparkline points={r.spark} width={72} /></td>
                <td>{r.level.toLocaleString("en-IN", { maximumFractionDigits: 0 })}</td>
                {(["d1", "w1", "m1", "m3", "m6", "y1"] as const).map((k) => <td key={k}><Delta value={r[k]} /></td>)}
                <td>{r.pe?.toFixed(1) ?? "—"}</td>
                <td>{r.place === null ? "—" : (
                  <span className="inline-flex items-center gap-2"><span aria-hidden className="relative h-1.5 w-14 rounded-full bg-bg-2"><span className="slide-in absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-mark" style={{ left: `${r.place}%` }} /></span>{r.place}%</span>
                )}</td>
                <td>{r.dy ? `${r.dy.toFixed(1)}%` : "—"}</td>
              </tr>
            ))}
            {!shown.length && <tr><td colSpan={12} className="!text-left t-muted">No index has &ldquo;{find}&rdquo; in its name.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
