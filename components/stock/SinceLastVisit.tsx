"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

// Kept in this browser only: no account needed, nothing leaves the device.
const VISITS = "stockaar:visits:v1";
const RECENT = "stockaar:recent-stocks:v1";
const MAX_RECENT = 8;

type Visit = { price: number; at: number; results?: string; call?: string };
export type Recent = { symbol: string; name: string };

const read = <T,>(key: string, fallback: T): T => {
  try { return JSON.parse(localStorage.getItem(key) ?? "") as T; } catch { return fallback; }
};
const day = (ms: number) => new Date(ms).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

/** "Since you last looked on 18 Dec: up 3.2%, new quarterly results." Shown from the second visit on. */
export function SinceLastVisit({ symbol, name, price, results, call }: { symbol: string; name: string; price: number; results?: string; call?: string }) {
  const [line, setLine] = useState<{ when: number; parts: string[] } | null>(null);

  useEffect(() => {
    const visits = read<Record<string, Visit>>(VISITS, {});
    const before = visits[symbol];
    // A reload a few minutes later is not a new visit.
    if (before && Date.now() - before.at > 3 * 3_600_000) {
      const parts: string[] = [];
      const move = before.price > 0 ? (price / before.price - 1) * 100 : 0;
      parts.push(Math.abs(move) < 0.1 ? "price unchanged" : `price ${move > 0 ? "up" : "down"} ${Math.abs(move).toFixed(1)}%`);
      if (results && results !== before.results) parts.push("new quarterly results");
      if (call && call !== before.call) parts.push("a new earnings call, summarised below");
      setLine({ when: before.at, parts });
    }
    if (!before || Date.now() - before.at > 3 * 3_600_000) {
      visits[symbol] = { price, at: Date.now(), results, call };
      // Keep the hundred most recent so the store stays small.
      const kept = Object.fromEntries(Object.entries(visits).sort((a, b) => b[1].at - a[1].at).slice(0, 100));
      localStorage.setItem(VISITS, JSON.stringify(kept));
    }
    const recent = [{ symbol, name }, ...read<Recent[]>(RECENT, []).filter((r) => r.symbol !== symbol)].slice(0, MAX_RECENT);
    localStorage.setItem(RECENT, JSON.stringify(recent));
  }, [symbol, name, price, results, call]);

  if (!line) return null;
  return (
    <p className="mt-2 text-sm t-mid">
      <span className="font-medium">Since you last looked on {day(line.when)}:</span> {line.parts.join(", ")}.
    </p>
  );
}

/** The stocks opened last in this browser, so a research session can pick up where it left off. */
export function RecentStocks({ exclude, className = "" }: { exclude?: string; className?: string }) {
  const [recent, setRecent] = useState<Recent[]>([]);
  useEffect(() => setRecent(read<Recent[]>(RECENT, []).filter((r) => r.symbol !== exclude)), [exclude]);
  if (recent.length === 0) return null;
  return (
    <div className={className}>
      <h2 className="t-h3">Recently viewed</h2>
      <ul className="mt-2 flex flex-wrap gap-2">
        {recent.map((r) => (
          <li key={r.symbol}>
            <Link href={`/stock/${r.symbol}`} className="block rounded-md border border-border px-2.5 py-1 text-sm hover:bg-bg-2" title={r.name}>
              {r.symbol}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
