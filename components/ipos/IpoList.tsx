"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { ListingRow } from "@/components/ipos/ListingRow";
import type { Row } from "@/lib/ipo-view";
import type { Board } from "@/lib/ipos";

const SORTS: [string, (a: Row, b: Row) => number][] = [["Newest", (a, b) => b.on.localeCompare(a.on)], ["Best so far", (a, b) => b.to - a.to], ["Hardest falls", (a, b) => a.to - b.to], ["Most wanted", (a, b) => (b.all ?? -1) - (a.all ?? -1)]];
const FIRST = 8, STEP = 24;

/** Every listing of the past year, each with the one thing worth saying about it. */
export function IpoList({ boards }: { boards: { id: Board; label: string; /** Newest first. */ rows: Row[] }[] }) {
  const [board, setBoard] = useState(0), [sort, setSort] = useState(0), [text, setText] = useState(""), [shown, setShown] = useState(FIRST), words = useDeferredValue(text.trim().toLowerCase());
  const rows = useMemo(() => boards[board].rows.filter((r) => !words || r.n.toLowerCase().includes(words) || r.s.toLowerCase().startsWith(words)).sort(SORTS[sort][1]), [boards, board, sort, words]);
  const again = () => setShown(FIRST);
  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <div role="group" aria-label="Which companies" className="seg max-w-full [&>button]:min-w-0 max-[379px]:[&>button]:!px-2">{boards.map((b, i) => <button key={b.id} type="button" aria-pressed={i === board} onClick={() => { setBoard(i); again(); }}>{b.label}</button>)}</div>
        <label className="relative min-w-0 flex-1 basis-full sm:max-w-xs sm:basis-0"><span className="sr-only">Find a listing by name</span><Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 t-muted" /><input type="search" value={text} onChange={(e) => { setText(e.target.value); again(); }} placeholder="Find one by name" className="h-11 w-full rounded-full border border-border bg-card pl-9 pr-3 text-sm placeholder:text-text-muted sm:h-10" /></label>
      </div>
      <div role="group" aria-label="Order" className="rail mt-3">{SORTS.map(([label], i) => <button key={label} type="button" className="pill" aria-pressed={i === sort} onClick={() => { setSort(i); again(); }}>{label}</button>)}</div>
      <ul className="mt-2 grid gap-x-8 lg:grid-cols-2">
        {rows.slice(0, shown).map((r) => <ListingRow key={`${r.s}${r.on}`} row={r} />)}
      </ul>
      {!rows.length && <p className="py-6 text-sm t-muted">No listing of the past year has that name. {boards.length > 1 && `Try ${boards[1 - board].label.toLowerCase()}.`}</p>}
      {rows.length > shown && <button type="button" onClick={() => setShown((n) => n + STEP)} className="btn-ghost mt-4">Show more ({rows.length - shown} left)</button>}
    </div>
  );
}
