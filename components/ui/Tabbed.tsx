"use client";

import { useState, type ReactNode } from "react";
import { useOpenByHash } from "@/lib/hooks/useOpenByHash";

export type TabItem = { id: string; label: string; count?: number; content: ReactNode };

/** Several lists that answer different questions: one shown at a time, the rest one tap away. */
export function Tabbed({ items, label }: { items: TabItem[]; label: string }) {
  const [active, setActive] = useState(items[0]?.id ?? "");
  useOpenByHash(setActive);
  const go = (id: string) => { setActive(id); history.replaceState(history.state, "", `#${id}`); };
  return (
    <>
      <div role="group" aria-label={label} className="mb-4 flex flex-wrap gap-2">
        {items.map((i) => <button key={i.id} type="button" className="pill" aria-pressed={active === i.id} onClick={() => go(i.id)}>{i.label}{i.count !== undefined && <span className="ml-1 opacity-70 tabular-nums">{i.count}</span>}</button>)}
      </div>
      {items.map((i) => <section key={i.id} id={i.id} data-panel={i.id} hidden={active !== i.id} className="scroll-mt-28">{i.content}</section>)}
    </>
  );
}
