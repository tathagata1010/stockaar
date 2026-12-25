"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { SectionEnd } from "@/components/SectionPager";
import { useOpenByHash } from "@/lib/hooks/useOpenByHash";

export type TabItem = { id: string; label: string; count?: number; content: ReactNode };

/**
 * Several lists that answer different questions: one shown at a time, the rest one tap away.
 * `onward` ends each with the one that follows, for lists longer than a screen.
 */
export function Tabbed({ items, label, onward }: { items: TabItem[]; label: string; onward?: boolean }) {
  const [active, setActive] = useState(items[0]?.id ?? "");
  const [seen, setSeen] = useState<ReadonlySet<string>>(new Set()), top = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const t = setTimeout(() => setSeen((s) => (s.has(active) ? s : new Set(s).add(active))), 700);
    return () => clearTimeout(t);
  }, [active]);
  useOpenByHash(setActive);
  const go = (id: string) => { setActive(id); history.replaceState(history.state, "", `#${id}`); };
  return (
    <>
      <div ref={top} role="group" aria-label={label} className="mb-4 scroll-mt-4 flex flex-wrap gap-2">
        {items.map((i) => <button key={i.id} type="button" className="pill" aria-pressed={active === i.id} onClick={() => go(i.id)}>{i.label}{i.count !== undefined && <span className="ml-1 opacity-70 tabular-nums">{i.count}</span>}</button>)}
      </div>
      {items.map((i) => <section key={i.id} id={i.id} data-panel={i.id} hidden={active !== i.id} className="scroll-mt-28">{i.content}</section>)}
      {onward && items.length > 1 && <SectionEnd sections={items.map((i) => ({ id: i.id, label: i.label }))} at={items.findIndex((i) => i.id === active)} seen={seen} go={(id) => { go(id); top.current?.scrollIntoView({ block: "start", behavior: "instant" }); }} />}
    </>
  );
}
