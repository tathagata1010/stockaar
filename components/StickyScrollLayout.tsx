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

const Active = createContext<{ active: string; flow: boolean }>({ active: "", flow: false });

/**
 * Page head, then one section at a time. Every section is in the page from the start, so
 * search engines and links to a part of it (#outlook) still work; only the open one is
 * shown, so nobody scrolls through ten screens. Another one can be chosen from wherever the
 * reader is: a computer keeps the row of tabs at the top, a phone has them in a bar by the
 * thumb (SectionBar), and every section ends with the ones that follow (SectionEnd).
 *
 * With `flow` the sections stand one under another instead, for a page people read from top to
 * bottom, such as a company's. The same bar then says where they are and jumps to another.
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
  flow = false,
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
  /** One long page. */
  flow?: boolean;
}) {
  // A tab with nothing in it is left out, unless that would leave none.
  const filled = all.filter((s) => s.badge !== 0), sections = filled.length ? filled : all;
  const [active, setActive] = useState<string>(sections[0]?.id ?? "");
  const tabsRef = useRef<HTMLDivElement>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLDivElement>(null), bodyRef = useRef<HTMLDivElement>(null);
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
  // Where the reader is on a long page: the last section whose first line has passed the upper third of the screen.
  const jumped = useRef(0);
  useEffect(() => {
    if (!flow) return;
    let raf = 0;
    const look = () => {
      raf = 0;
      if (performance.now() - jumped.current < 600) return;
      const line = innerHeight / 3, passed = [...(bodyRef.current?.querySelectorAll<HTMLElement>("[data-panel]") ?? [])].filter((e) => e.offsetHeight && e.getBoundingClientRect().top <= line);
      const id = passed.at(-1)?.dataset.panel;
      if (id) setActive(id);
    };
    const on = () => { raf ||= requestAnimationFrame(look); };
    addEventListener("scroll", on, { passive: true });
    return () => { removeEventListener("scroll", on); cancelAnimationFrame(raf); };
  }, [flow]);
  // Opened means stayed on for a moment, not passed on the way to another.
  useEffect(() => {
    const t = setTimeout(() => setSeen((s) => (s.has(active) ? s : new Set(s).add(active))), 700);
    return () => clearTimeout(t);
  }, [active]);

  // Keep the current tab visible on narrow screens, without moving the page itself.
  useEffect(() => {
    const list = tabsRef.current;
    const tab = list?.querySelector<HTMLElement>("[data-on]");
    if (list && tab) list.scrollTo({ left: tab.offsetLeft - list.clientWidth / 2 + tab.clientWidth / 2 });
  }, [active]);

  /** Opens a section at its first line, unless that is already in view. */
  const go = useCallback((id: string) => {
    if (flow) {
      jumped.current = performance.now();
      setActive(id);
      history.replaceState(history.state, "", `#${id}`);
      document.getElementById(id)?.scrollIntoView({ block: "start", behavior: "instant" });
      return;
    }
    const from = tabsRef.current?.querySelector("[data-on]"), to = tabsRef.current?.querySelector(`[data-tab="${id}"]`);
    setWay(from && to && from !== to ? (from.compareDocumentPosition(to) & Node.DOCUMENT_POSITION_FOLLOWING ? "next" : "back") : undefined);
    setActive(id);
    history.replaceState(history.state, "", `#${id}`);
    const head = headRef.current?.getBoundingClientRect(), row = rowRef.current;
    if (!head || !row || head.bottom >= 56) return;
    // On a phone the row of tabs scrolls away, and stays away while the bar below is used.
    const start = getComputedStyle(row).position === "sticky" ? head.bottom : row.getBoundingClientRect().bottom;
    window.scrollTo({ top: window.scrollY + start - 55, behavior: "instant" });
  }, [flow]);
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
  const swipe = useSwipe((dir) => { if (flow) return; const to = dir === "left" ? next : dir === "right" ? before : undefined; if (to) go(to.id); });
  return (
    <Active.Provider value={{ active, flow }}>
      <div ref={headRef} className="pb-4">{hero}</div>
      <div ref={rowRef} className={cn("z-20 -mx-4 flex items-center gap-6 border-b border-border bg-bg px-4 sm:-mx-6 sm:px-6 lg:sticky lg:top-14", flow && "max-lg:hidden")}>
        <div ref={tabsRef} role={flow ? "group" : "tablist"} aria-label="Sections" onKeyDown={onKeyDown} className="relative flex min-w-0 flex-1 gap-5 overflow-x-auto [scrollbar-width:none]">
          {sections.map((s) => {
            const on = active === s.id;
            return (
              <button
                key={s.id}
                type="button"
                data-tab={s.id}
                data-on={on || undefined}
                {...(flow ? { "aria-current": on || undefined } : { role: "tab", "aria-selected": on, tabIndex: on ? 0 : -1 })}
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
      <div ref={bodyRef} data-way={flow ? undefined : way} {...(flow ? {} : swipe)}>
      {lead && (
        <div hidden={!flow && !first} className={cn("gap-4 pt-4 xl:grid-cols-[minmax(0,1fr)_300px]", (flow || first) && "grid")}>
          <div className="min-w-0">{lead}</div>
          {rightRail && <aside className="hidden xl:block">{rightRail}</aside>}
        </div>
      )}
      <div className={cn(lead && (flow || first) ? "pt-4" : "pt-6", rightRail && !lead && "grid gap-8 xl:grid-cols-[minmax(0,1fr)_300px]")}>
        <div className="min-w-0">
          {rightHeader}
          {children}
        </div>
        {rightRail && !lead ? <aside className="hidden xl:block">{rightRail}</aside> : null}
      </div>
      {sections.length > 1 && !flow && <SectionEnd sections={sections} at={at} seen={seen} go={go} usual={usual} />}
      </div>
      {sections.length > 1 && <SectionBar sections={sections} at={at} seen={seen} go={go} shown={flow ? headGone : rowGone} actions={actions} />}
    </Active.Provider>
  );
}

/** One tab's content. `tab` puts a second block in a tab that already has its section. */
export function StickySection({ id, tab, children, className }: { id?: string; tab?: string; children: ReactNode; className?: string }) {
  const mine = tab ?? id ?? "", { active, flow } = useContext(Active), on = flow || active === mine;
  return (
    <section id={id} data-panel={mine} role={flow ? undefined : "tabpanel"} hidden={!on} className={cn("scroll-mt-[23px] lg:scroll-mt-[68px]", flow && "flow-part", className)}>
      {children}
    </section>
  );
}

/** Where a section of a long page begins: its drawing, its name and what it answers. */
export function SectionHeader({ of, title, subtitle }: { of?: StickySection; title: string; subtitle?: ReactNode }) {
  return (
    <div className="mb-4 flex items-start gap-3" style={{ ["--tint" as string]: `var(${of?.tint ?? "--brand"})` }}>
      {of?.icon && <span aria-hidden className="icon-tile tile-in shrink-0">{of.icon}</span>}
      <div className="min-w-0">
        <h2 className="text-xl font-semibold leading-tight tracking-tight sm:text-2xl">{title}</h2>
        {subtitle && <p className="mt-0.5 text-sm t-mid">{subtitle}</p>}
      </div>
    </div>
  );
}
