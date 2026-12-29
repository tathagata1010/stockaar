"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { SectionBar, SectionEnd } from "@/components/SectionPager";
import { readLearnt } from "@/components/learner/store";
import { readYou } from "@/components/you/store";
import { readsMost } from "@/lib/you-made";
import { cn } from "@/lib/utils";
import { useOpenByHash } from "@/lib/hooks/useOpenByHash";
import { useSwipe } from "@/lib/hooks/useSwipe";

export type StickySection = {
  id: string;
  label: string;
  icon?: ReactNode;
  badge?: string | number;
  /** What a reader finds there, in four or five words. */
  hint?: string;
  /** One of the --t-* colours, for the square behind the icon. */
  tint?: string;
};

const Active = createContext<string>("");

/**
 * Page head, then one section at a time. Every section is in the page from the start, so
 * search engines and links to a part of it (#outlook) still work; only the open one is
 * shown, so nobody scrolls through ten screens. Another one can be chosen from wherever the
 * reader is: a computer keeps the row of tabs at the top, a phone has them in a bar by the
 * thumb (SectionBar), and every section ends with the ones that follow (SectionEnd).
 */
export function StickyScrollLayout({
  hero,
  sections: all,
  children,
  rightHeader,
  rightRail,
  lead,
  compact,
  actions,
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
  /** One or two icon buttons at the end of the phone bar. */
  actions?: ReactNode;
}) {
  // A tab with nothing in it is left out, unless that would leave none.
  const filled = all.filter((s) => s.badge !== 0), sections = filled.length ? filled : all;
  const [active, setActive] = useState<string>(sections[0]?.id ?? "");
  const tabsRef = useRef<HTMLDivElement>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLDivElement>(null);
  const [headGone, setHeadGone] = useState(false);
  const [rowGone, setRowGone] = useState(false);
  const [seen, setSeen] = useState<ReadonlySet<string>>(new Set());
  const at = sections.findIndex((s) => s.id === active);
  const [way, setWay] = useState<"next" | "back" | undefined>();
  const [usual, setUsual] = useState<string>();
  // Known only to this browser, and only marked: the sections keep their places.
  useEffect(() => { if (readLearnt().on) setUsual(readsMost(readYou()).find((id) => sections.slice(1).some((s) => s.id === id))); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!headRef.current || !rowRef.current) return;
    // Above the site's own header counts as gone; still further down the page does not.
    const watch = (el: Element, set: (gone: boolean) => void) => {
      const io = new IntersectionObserver(([e]) => set(!e.isIntersecting && e.boundingClientRect.top < 56), { rootMargin: "-56px 0px 0px 0px" });
      io.observe(el);
      return io;
    };
    const both = [watch(headRef.current, setHeadGone), watch(rowRef.current, setRowGone)];
    return () => both.forEach((io) => io.disconnect());
  }, []);
  // Opened means stayed on for a moment, not passed on the way to another.
  useEffect(() => {
    const t = setTimeout(() => setSeen((s) => (s.has(active) ? s : new Set(s).add(active))), 700);
    return () => clearTimeout(t);
  }, [active]);

  // Keep the current tab visible on narrow screens, without moving the page itself.
  useEffect(() => {
    const list = tabsRef.current;
    const tab = list?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (list && tab) list.scrollTo({ left: tab.offsetLeft - list.clientWidth / 2 + tab.clientWidth / 2 });
  }, [active]);

  /** Opens a section at its first line, unless that is already in view. */
  const go = useCallback((id: string) => {
    const from = tabsRef.current?.querySelector('[aria-selected="true"]'), to = tabsRef.current?.querySelector(`[data-tab="${id}"]`);
    setWay(from && to && from !== to ? (from.compareDocumentPosition(to) & Node.DOCUMENT_POSITION_FOLLOWING ? "next" : "back") : undefined);
    setActive(id);
    history.replaceState(history.state, "", `#${id}`);
    const head = headRef.current?.getBoundingClientRect(), row = rowRef.current;
    if (!head || !row || head.bottom >= 56) return;
    // On a phone the row of tabs scrolls away, and stays away while the bar below is used.
    const start = getComputedStyle(row).position === "sticky" ? head.bottom : row.getBoundingClientRect().bottom;
    window.scrollTo({ top: window.scrollY + start - 55, behavior: "instant" });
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
      <div ref={rowRef} className="z-20 -mx-4 flex items-center gap-6 border-b border-border bg-bg px-4 sm:-mx-6 sm:px-6 lg:sticky lg:top-14">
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
                {s.id === usual && <span title="You read this most" className="h-1.5 w-1.5 rounded-full bg-mark"><span className="sr-only">, you read this most</span></span>}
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
      {sections.length > 1 && <SectionEnd sections={sections} at={at} seen={seen} go={go} usual={usual} />}
      </div>
      {sections.length > 1 && <SectionBar sections={sections} at={at} seen={seen} go={go} shown={rowGone} actions={actions} />}
    </Active.Provider>
  );
}

/** One tab's content. `tab` puts a second block in a tab that already has its section. */
export function StickySection({ id, tab, children, className }: { id?: string; tab?: string; children: ReactNode; className?: string }) {
  const mine = tab ?? id ?? "", on = useContext(Active) === mine;
  return (
    <section id={id} data-panel={mine} role="tabpanel" hidden={!on} className={cn("scroll-mt-[23px] lg:scroll-mt-[68px]", className)}>
      {children}
    </section>
  );
}
