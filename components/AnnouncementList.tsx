"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { FileText } from "lucide-react";
import { StockLogo } from "@/components/StockLogo";
import type { Announcement, AnnouncementKind } from "@/lib/announcements";
import { cn } from "@/lib/utils";

const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
const PAGE = 8;

/** Filterable on its own page; `compact` drops the company column for use on a stock page. */
export function AnnouncementList({ items, kinds, covered, compact = false }: { items: Announcement[]; kinds: { id: AnnouncementKind; label: string }[]; covered: string[]; compact?: boolean }) {
  const [kind, setKind] = useState<AnnouncementKind | "all">("all");
  const [q, setQ] = useState("");
  const [limit, setLimit] = useState(compact ? 4 : PAGE);
  const known = useMemo(() => new Set(covered), [covered]);
  const label = (id: AnnouncementKind) => kinds.find((k) => k.id === id)?.label ?? id;

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return items.filter((a) => (kind === "all" || a.kind === kind) && (!needle || `${a.symbol} ${a.company} ${a.text}`.toLowerCase().includes(needle)));
  }, [items, kind, q]);

  return (
    <div>
      {!compact && (
        <div className="mb-4 space-y-3 sm:flex sm:flex-wrap sm:items-center sm:gap-2 sm:space-y-0">
          <div role="group" aria-label="Kind of filing" className="rail">
          <button type="button" aria-pressed={kind === "all"} onClick={() => setKind("all")} className="pill">All <span className="tabular-nums opacity-70">{items.length}</span></button>
          {kinds.map((k) => {
            const n = items.filter((a) => a.kind === k.id).length;
            return n > 0 && <button key={k.id} type="button" aria-pressed={kind === k.id} onClick={() => setKind(k.id)} className="pill">{k.label} <span className="tabular-nums opacity-70">{n}</span></button>;
          })}
          </div>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter by company or word" aria-label="Filter by company or word" className="h-9 w-full rounded-full border border-border bg-card px-3.5 text-sm outline-none focus:border-brand sm:ml-auto sm:w-60" />
        </div>
      )}
      {shown.length === 0 && <p className="text-sm t-muted">Nothing matches.</p>}
      <ul className={compact ? "border-t border-border" : "card px-4 [&>li:last-child]:border-0 sm:px-5"}>
        {shown.slice(0, limit).map((a) => (
          <li key={a.id} className={cn("grid gap-x-6 gap-y-1 border-b border-hairline py-3 text-sm", compact ? "sm:grid-cols-[150px_minmax(0,1fr)_auto]" : "md:grid-cols-[220px_150px_minmax(0,1fr)_auto]")}>
            {!compact && (
              <span className="flex min-w-0 items-start gap-2.5">
                <StockLogo symbol={a.symbol || a.company} size="xs" />
                <span className="min-w-0">
                  {known.has(a.symbol) ? <Link prefetch={false} href={`/stock/${a.symbol}`} className="block truncate font-medium hover:underline">{a.company}</Link> : <span className="block truncate font-medium">{a.company}</span>}
                  <span className="t-caption">{when(a.at)}</span>
                </span>
              </span>
            )}
            <span className={a.kind === "trouble" ? "font-medium text-warning" : "t-mid"}>
              {label(a.kind)}
              {compact && <span className="block t-caption">{when(a.at)}</span>}
            </span>
            <span className="min-w-0 break-words">{a.text}</span>
            {a.url ? (
              <a href={a.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 self-start whitespace-nowrap t-mid underline-offset-4 hover:text-fg hover:underline">
                <FileText className="h-3.5 w-3.5" /> Filing
              </a>
            ) : <span />}
          </li>
        ))}
      </ul>
      {shown.length > limit && <button type="button" onClick={() => setLimit((l) => l + PAGE)} className="btn-ghost mt-3">Show more ({shown.length - limit} left)</button>}
    </div>
  );
}
