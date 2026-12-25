"use client";

import Link from "next/link";
import { useState } from "react";
import { Search } from "lucide-react";

export type Listed = { s: string; n?: string; /** The lists it is on, in words. */ on: string[] };
/** "Is my share on a list?" answered while typing, for every share on NSE's list and not only the ones we cover. */
export function Lookup({ rows, day }: { rows: Listed[]; day: string }) {
  const [q, setQ] = useState(""), want = q.trim().toLowerCase();
  const hits = want.length < 2 ? [] : rows.filter((r) => r.s.toLowerCase().startsWith(want) || r.n?.toLowerCase().split(" ").some((w) => w.startsWith(want)) || r.n?.toLowerCase().startsWith(want)).slice(0, 6);
  return (
    <div>
      <label className="flex min-h-12 items-center gap-3 rounded-lg border border-border-strong bg-card px-4 focus-within:border-fg">
        <Search aria-hidden className="h-4 w-4 shrink-0 t-muted" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Type a company or its NSE symbol" aria-label="Company or NSE symbol" autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} className="h-12 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted" />
      </label>
      <div aria-live="polite">
        {want.length >= 2 && (hits.length ? (
          <ul className="mt-2 divide-y divide-hairline">
            {hits.map((r) => <li key={r.s} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 py-2.5 text-sm"><span className="font-medium">{r.n ? <Link href={`/stock/${encodeURIComponent(r.s)}`} className="underline underline-offset-4">{r.n}</Link> : r.s}</span><span className="t-mid">{r.on.join(", ")}</span></li>)}
          </ul>
        ) : <p className="mt-3 text-sm t-mid">Nothing on the list of {day} starts with &ldquo;{q.trim()}&rdquo;. We can only match small companies by their NSE symbol.</p>)}
      </div>
    </div>
  );
}
