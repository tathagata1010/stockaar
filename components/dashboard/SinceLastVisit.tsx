"use client";

import { useEffect, useMemo, useState } from "react";
import { getSnapshot, markSnapshot } from "@/lib/visit-local";
import { Delta } from "@/components/ui/StockCells";

type Row = { symbol: string; label: string; price: number };

export function SinceLastVisit({ rows }: { rows: Row[] }) {
  const [snapshot] = useState(() => getSnapshot());

  useEffect(() => {
    markSnapshot(rows.map((r) => ({ symbol: r.symbol, price: r.price })));
  }, [rows]);

  const diffs = useMemo(() => {
    const now = Date.now();
    return rows
      .map((r) => {
        const snap = snapshot[r.symbol];
        if (!snap || !Number.isFinite(snap.price) || snap.price <= 0) return null;
        const ageHrs = (now - snap.ts) / 3_600_000;
        if (ageHrs < 1) return null;
        const pct = ((r.price - snap.price) / snap.price) * 100;
        if (!Number.isFinite(pct) || Math.abs(pct) < 0.05) return null;
        return { ...r, pct, ageHrs };
      })
      .filter((d): d is Row & { pct: number; ageHrs: number } => d !== null)
      .sort((a, b) => Math.abs(b.pct) - Math.abs(a.pct))
      .slice(0, 4);
  }, [rows, snapshot]);

  if (diffs.length === 0) return null;

  const oldestHrs = Math.max(...diffs.map((d) => d.ageHrs));
  const days = Math.round(oldestHrs / 24), hours = Math.round(oldestHrs);
  const ago = oldestHrs >= 24 ? `${days} ${days === 1 ? "day" : "days"}` : `${hours} ${hours === 1 ? "hour" : "hours"}`;

  return (
    <section className="card mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 text-sm">
      <h2 className="font-medium">Since your last visit, {ago} ago</h2>
      <ul className="flex flex-wrap gap-x-5 gap-y-1">
        {diffs.map((d) => <li key={d.symbol}>{d.label} <Delta value={d.pct} className="font-medium" /></li>)}
      </ul>
    </section>
  );
}
