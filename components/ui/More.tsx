"use client";

import { Children, useState, type ReactNode } from "react";

const STEP = 30;

/** Table rows, the first few to begin with. A long list opens on request. */
export function MoreRows({ first = 15, span, children }: { first?: number; span: number; children: ReactNode }) {
  const rows = Children.toArray(children), [shown, setShown] = useState(first), left = rows.length - shown;
  return (
    <tbody>
      {rows.slice(0, shown)}
      {left > 0 && <tr><td colSpan={span} className="!p-0"><button type="button" onClick={() => setShown((n) => n + STEP)} className="sticky left-0 w-full px-4 py-3 text-center text-sm font-medium hover:bg-bg-2 max-sm:w-[calc(100vw-2rem)]">Show more ({left} left)</button></td></tr>}
    </tbody>
  );
}

/** The same for cards. */
export function MoreItems({ first = 10, className, children }: { first?: number; className?: string; children: ReactNode }) {
  const items = Children.toArray(children), [shown, setShown] = useState(first), left = items.length - shown;
  return (
    <>
      <ul className={className}>{items.slice(0, shown)}</ul>
      {left > 0 && <button type="button" onClick={() => setShown((n) => n + STEP)} className="btn-ghost mt-4">Show more ({left} left)</button>}
    </>
  );
}
