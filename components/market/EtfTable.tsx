"use client";

import { MoreRows } from "@/components/ui/More";
import Link from "next/link";
import { ArrowDown, ArrowUp, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Sparkline } from "@/components/charts/Sparkline";
import { Delta } from "@/components/ui/StockCells";
import type { EtfKind, EtfRow } from "@/lib/etfs";
import { indexHref } from "@/lib/index-links";
import { cn, formatINR } from "@/lib/utils";

const KINDS: EtfKind[] = ["Shares", "Gold and silver", "Bonds and cash", "Abroad"];
type Key = "price" | "day" | "m1" | "m3" | "y1" | "usual" | "gap";
const COLUMNS: [Key, string][] = [["price", "Price"], ["day", "Day"], ["m1", "1 month"], ["m3", "3 months"], ["y1", "1 year"], ["gap", "Against its index"], ["usual", "Traded a day"]];
const money = (lakh: number) => (lakh >= 100 ? `₹${(lakh / 100).toLocaleString("en-IN", { maximumFractionDigits: lakh >= 1000 ? 0 : 1 })} cr` : `₹${lakh.toLocaleString("en-IN", { maximumFractionDigits: lakh < 1 ? 1 : 0 })} lakh`);
const ease = (lakh: number) => (lakh >= 500 ? { dots: 3, says: "Easy to sell" } : lakh >= 10 ? { dots: 2, says: "Fine for small amounts" } : { dots: 1, says: "Hard to sell" });

export function EtfTable({ rows }: { rows: EtfRow[] }) {
  const [kind, setKind] = useState<EtfKind>("Shares");
  const [tracks, setTracks] = useState("");
  const [find, setFind] = useState("");
  const [sort, setSort] = useState<{ key: Key; down: boolean }>({ key: "usual", down: true });
  const groups = useMemo(() => {
    const by = new Map<string, number>();
    for (const r of rows) if (r.k === kind) by.set(r.t, (by.get(r.t) ?? 0) + 1);
    return [...by].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [rows, kind]);
  const shown = useMemo(() => {
    const q = find.trim().toLowerCase();
    return rows.filter((r) => (q ? `${r.s} ${r.t}`.toLowerCase().includes(q) : r.k === kind && (!tracks || r.t === tracks))).sort((a, b) => ((b[sort.key] ?? -Infinity) - (a[sort.key] ?? -Infinity)) * (sort.down ? 1 : -1));
  }, [rows, kind, tracks, find, sort]);
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Kind of fund">
          {KINDS.map((k) => (
            <button key={k} type="button" aria-pressed={!find && k === kind} onClick={() => { setKind(k); setTracks(""); setFind(""); }} className={cn("rounded-full border px-3.5 py-1.5 text-sm font-medium", !find && k === kind ? "border-brand bg-brand text-brand-fg" : "border-border bg-card t-mid hover:text-fg")}>{k}</button>
          ))}
        </div>
        <label className="w-full sm:w-auto">
          <span className="sr-only">What it tracks</span>
          <select value={tracks} onChange={(e) => { setTracks(e.target.value); setFind(""); }} className="h-9 w-full rounded-full border border-border bg-card px-3 text-sm sm:w-64">
            <option value="">Tracking anything</option>
            {groups.map(([t, n]) => <option key={t} value={t}>{t} ({n})</option>)}
          </select>
        </label>
        <label className="relative ml-auto w-full sm:w-64">
          <span className="sr-only">Find an ETF</span>
          <Search aria-hidden className="absolute left-3 top-2.5 h-4 w-4 t-muted" />
          <input value={find} onChange={(e) => setFind(e.target.value)} placeholder="Find an ETF" className="h-9 w-full rounded-full border border-border bg-card pl-9 pr-3 text-sm" />
        </label>
      </div>
      <div className="card overflow-x-auto">
        <table className="data-table">
          <thead>
            <tr>
              <th scope="col">ETF</th><th scope="col" className="!text-left">Tracks</th><th scope="col">Past year</th>
              {COLUMNS.map(([key, label]) => (
                <th key={key} scope="col" aria-sort={sort.key === key ? (sort.down ? "descending" : "ascending") : undefined}>
                  <button type="button" onClick={() => setSort((s) => ({ key, down: s.key === key ? !s.down : true }))} className={cn("inline-flex items-center gap-1", sort.key === key && "text-fg")}>
                    {label}{sort.key === key && (sort.down ? <ArrowDown className="h-3 w-3" /> : <ArrowUp className="h-3 w-3" />)}
                  </button>
                </th>
              ))}
              <th scope="col" className="!text-left">Selling it</th>
            </tr>
          </thead>
          <MoreRows key={`${sort.key}${sort.down}${find}`} first={15} span={11}>
            {shown.map((r) => {
              const e = ease(r.usual);
              return (
                <tr key={r.s}>
                  <td className="font-medium">{r.s}</td>
                  <td className="!text-left t-mid"><span className="block max-w-[168px] truncate" title={r.t}>{r.index ? <Link href={indexHref(r.index)} className="underline-offset-4 hover:underline">{r.t}</Link> : r.t}</span></td>
                  <td><Sparkline points={r.spark} width={64} /></td>
                  <td>{formatINR(r.price)}</td><td><Delta value={r.day} /></td><td><Delta value={r.m1} /></td><td><Delta value={r.m3} /></td><td><Delta value={r.y1} /></td>
                  <td>{r.gap === null ? "—" : `${r.gap > 0 ? "+" : r.gap < 0 ? "−" : ""}${Math.abs(r.gap).toFixed(1)} pts`}</td>
                  <td>{money(r.usual)}</td>
                  <td className="!text-left"><span className="inline-flex items-center gap-2"><span aria-hidden className="flex gap-0.5">{[1, 2, 3].map((d) => <span key={d} className={cn("h-2 w-2 rounded-full", d <= e.dots ? "bg-brand" : "bg-border")} />)}</span><span className="t-mid">{e.says}</span></span></td>
                </tr>
              );
            })}
            {!shown.length && <tr><td colSpan={11} className="!text-left t-muted">No ETF matches.</td></tr>}
          </MoreRows>
        </table>
      </div>
    </div>
  );
}
