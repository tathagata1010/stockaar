"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export type StickySection = {
  id: string;
  label: string;
  icon?: ReactNode;
  badge?: string | number;
};

const USER_SCROLL = ["wheel", "touchmove", "keydown"] as const;

/** Page head, one row of section tabs that follows the scroll, then the sections. */
export function StickyScrollLayout({
  hero,
  sections,
  children,
  rightHeader,
  rightRail,
}: {
  hero: ReactNode;
  sections: StickySection[];
  children: ReactNode;
  rightHeader?: ReactNode;
  rightRail?: ReactNode;
}) {
  const [active, setActive] = useState<string>(sections[0]?.id ?? "");
  /** Set while a clicked tab is being held in place; calling it lets go. */
  const releaseRef = useRef<(() => void) | null>(null);
  const tabsRef = useRef<HTMLUListElement>(null);
  const ids = sections.map((s) => s.id).join("|");

  useEffect(() => {
    const els = ids.split("|").map((id) => document.getElementById(id)).filter((e): e is HTMLElement => !!e);
    if (els.length === 0) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (releaseRef.current) return;
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]?.target.id) setActive(visible[0].target.id);
      },
      { rootMargin: "-20% 0px -65% 0px", threshold: 0 },
    );
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [ids]);

  // Keep the current tab visible on narrow screens, without moving the page itself.
  useEffect(() => {
    const list = tabsRef.current;
    const tab = list?.querySelector<HTMLElement>('[aria-current="true"]');
    if (list && tab) list.scrollTo({ left: tab.offsetLeft - list.clientWidth / 2 + tab.clientWidth / 2 });
  }, [active]);

  useEffect(() => () => releaseRef.current?.(), []);

  function go(id: string) {
    const el = document.getElementById(id);
    if (!el) return;
    releaseRef.current?.();
    setActive(id);
    const align = () => el.scrollIntoView({ block: "start", behavior: "instant" });
    align();
    // Sections above load as they come near and push this one down, so keep
    // re-aligning until they settle or the reader scrolls.
    const watcher = new ResizeObserver(align);
    watcher.observe(document.body);
    const release = () => {
      watcher.disconnect();
      clearTimeout(timer);
      USER_SCROLL.forEach((e) => window.removeEventListener(e, release));
      releaseRef.current = null;
    };
    const timer = setTimeout(release, 3000);
    USER_SCROLL.forEach((e) => window.addEventListener(e, release, { passive: true }));
    releaseRef.current = release;
  }

  return (
    <div>
      <div className="pb-5">{hero}</div>
      <nav aria-label="On this page" className="sticky top-14 z-20 -mx-4 border-b border-border bg-bg px-4 sm:-mx-6 sm:px-6">
        <ul ref={tabsRef} className="relative flex gap-5 overflow-x-auto [scrollbar-width:none]">
          {sections.map((s) => {
            const on = active === s.id;
            return (
              <li key={s.id} className="shrink-0">
                <button
                  type="button"
                  aria-current={on ? "true" : undefined}
                  onClick={() => go(s.id)}
                  className={cn(
                    "flex h-11 items-center gap-1.5 whitespace-nowrap border-b-2 text-sm",
                    on ? "border-mark font-medium text-fg" : "border-transparent text-text-mid hover:text-fg",
                  )}
                >
                  {s.label}
                  {typeof s.badge === "number" && <span className="t-caption tabular-nums">{s.badge}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className={cn("pt-6", rightRail && "grid gap-8 xl:grid-cols-[minmax(0,1fr)_300px]")}>
        <div className="min-w-0">
          {rightHeader}
          <div className="space-y-12">{children}</div>
        </div>
        {rightRail ? <aside className="hidden xl:block">{rightRail}</aside> : null}
      </div>
    </div>
  );
}

export function StickySection({ id, children, className }: { id: string; children: ReactNode; className?: string }) {
  return (
    <section id={id} className={cn("scroll-mt-16", className)}>
      {children}
    </section>
  );
}
