"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { useOpenByHash } from "@/lib/hooks/useOpenByHash";
import { useSwipe } from "@/lib/hooks/useSwipe";

export type StickySection = {
  id: string;
  label: string;
  icon?: ReactNode;
  badge?: string | number;
};

const Active = createContext<string>("");

/**
 * Page head, then one section at a time behind a row of tabs that stays in reach. Every
 * section is in the page from the start, so search engines and links to a part of it
 * (#outlook) still work; only the open one is shown, so nobody scrolls through ten screens.
 */
export function StickyScrollLayout({
  hero,
  sections: all,
  children,
  rightHeader,
  rightRail,
  lead,
  compact,
}: {
  hero: ReactNode;
  sections: StickySection[];
  children: ReactNode;
  rightHeader?: ReactNode;
  rightRail?: ReactNode;
  /** Content of the first tab that shares its width with the rail. */
  lead?: ReactNode;
  /** A short reminder of what the page is about, shown beside the tabs once the head is out of view. */
  compact?: ReactNode;
}) {
  // A tab with nothing in it is left out, unless that would leave none.
  const filled = all.filter((s) => s.badge !== 0), sections = filled.length ? filled : all;
  const [active, setActive] = useState<string>(sections[0]?.id ?? "");
  const tabsRef = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLDivElement>(null);
  const [headGone, setHeadGone] = useState(false);
  const at = sections.findIndex((s) => s.id === active);
  const [way, setWay] = useState<"next" | "back" | undefined>();

  useEffect(() => {
    if (!headRef.current) return;
    const io = new IntersectionObserver(([e]) => setHeadGone(!e.isIntersecting), { rootMargin: "-56px 0px 0px 0px" });
    io.observe(headRef.current);
    return () => io.disconnect();
  }, []);

  // Keep the current tab visible on narrow screens, without moving the page itself.
  useEffect(() => {
    const list = tabsRef.current;
    const tab = list?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (list && tab) list.scrollTo({ left: tab.offsetLeft - list.clientWidth / 2 + tab.clientWidth / 2 });
  }, [active]);

  /** Opens a tab with its first line just under the tabs, unless that is already in view. */
  const go = useCallback((id: string) => {
    const from = tabsRef.current?.querySelector('[aria-selected="true"]'), to = tabsRef.current?.querySelector(`[data-tab="${id}"]`);
    setWay(from && to && from !== to ? (from.compareDocumentPosition(to) & Node.DOCUMENT_POSITION_FOLLOWING ? "next" : "back") : undefined);
    setActive(id);
    history.replaceState(history.state, "", `#${id}`);
    const head = headRef.current;
    if (head && head.getBoundingClientRect().bottom < 56) window.scrollTo({ top: window.scrollY + head.getBoundingClientRect().bottom - 55, behavior: "instant" });
  }, []);
  useOpenByHash(setActive);

  function onKeyDown(e: React.KeyboardEvent) {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = sections[(at + step + sections.length) % sections.length];
    go(next.id);
    tabsRef.current?.querySelector<HTMLElement>(`[data-tab="${next.id}"]`)?.focus();
  }

  const first = active === sections[0]?.id, next = sections[at + 1], before = sections[at - 1];
  // On a phone, a sideways flick anywhere below the tabs turns to the next section.
  const swipe = useSwipe((dir) => { const to = dir === "left" ? next : dir === "right" ? before : undefined; if (to) go(to.id); });
  return (
    <Active.Provider value={active}>
      <div ref={headRef} className="pb-4">{hero}</div>
      <div className="sticky top-14 z-20 -mx-4 flex items-center gap-6 border-b border-border bg-bg px-4 sm:-mx-6 sm:px-6">
        <div ref={tabsRef} role="tablist" aria-label="Sections" onKeyDown={onKeyDown} className="relative flex min-w-0 flex-1 gap-5 overflow-x-auto [scrollbar-width:none]">
          {sections.map((s) => {
            const on = active === s.id;
            return (
              <button
                key={s.id}
                type="button"
                role="tab"
                data-tab={s.id}
                aria-selected={on}
                tabIndex={on ? 0 : -1}
                onClick={() => go(s.id)}
                className={cn(
                  "flex h-11 shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 text-sm",
                  on ? "border-mark font-medium text-fg" : "border-transparent text-text-mid hover:text-fg",
                )}
              >
                {s.label}
                {typeof s.badge === "number" && <span className="t-caption tabular-nums">{s.badge}</span>}
              </button>
            );
          })}
        </div>
        {compact && headGone && <div className="hidden shrink-0 lg:block">{compact}</div>}
      </div>
      <div data-way={way} {...swipe}>
      {lead && (
        <div hidden={!first} className={cn("gap-4 pt-4 xl:grid-cols-[minmax(0,1fr)_300px]", first && "grid")}>
          <div className="min-w-0">{lead}</div>
          {rightRail && <aside className="hidden xl:block">{rightRail}</aside>}
        </div>
      )}
      <div className={cn(lead && first ? "pt-4" : "pt-6", rightRail && !lead && "grid gap-8 xl:grid-cols-[minmax(0,1fr)_300px]")}>
        <div className="min-w-0">
          {rightHeader}
          {children}
        </div>
        {rightRail && !lead ? <aside className="hidden xl:block">{rightRail}</aside> : null}
      </div>
      {sections.length > 1 && (
        <div className="mt-6 flex justify-between gap-3">
          {before ? <button type="button" onClick={() => go(before.id)} className="btn-ghost"><ArrowLeft className="h-4 w-4" /> {before.label}</button> : <span />}
          {next && <button type="button" onClick={() => go(next.id)} className="btn-ghost">Next: {next.label} <ArrowRight className="h-4 w-4" /></button>}
        </div>
      )}
      </div>
    </Active.Provider>
  );
}

/** One tab's content. `tab` puts a second block in a tab that already has its section. */
export function StickySection({ id, tab, children, className }: { id?: string; tab?: string; children: ReactNode; className?: string }) {
  const mine = tab ?? id ?? "", on = useContext(Active) === mine;
  return (
    <section id={id} data-panel={mine} role="tabpanel" hidden={!on} className={cn("scroll-mt-28", className)}>
      {children}
    </section>
  );
}
