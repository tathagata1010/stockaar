"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { House, ListFilter, Menu, Search, Star, type LucideIcon } from "lucide-react";
import { LOOKS } from "@/components/desk/looks";
import { activeHref } from "@/components/nav-items";
import { openSearch } from "@/components/search-open";
import { listHref } from "@/components/saved/useFollow";
import { useSession } from "@/components/useSession";
import { FEATURES } from "@/lib/journeys";
import { favourites, readUsage } from "@/lib/usage";
import { cn } from "@/lib/utils";

type Tab = { href: string; label: string; icon: LucideIcon };
const SCANS: Tab = { href: "/scans", label: "Scans", icon: ListFilter };

/** The tool someone uses most, unless the bar already has it. Scans until then. */
function theirs(): Tab {
  const id = favourites(readUsage()).find((f) => f !== "watchlist" && f !== "stock");
  return id ? { href: FEATURES.find((f) => f.id === id)!.href, label: LOOKS[id].short ?? LOOKS[id].name, icon: LOOKS[id].icon } : SCANS;
}

/** A phone's way around: four places and, in the middle under the thumb, the search. The brand's dot hops along the edge to where you are. */
export function BottomTabs({ onMenu, menuOpen }: { onMenu: () => void; menuOpen: boolean }) {
  const path = usePathname(), { email } = useSession();
  const [mine, setMine] = useState(SCANS), dot = useRef<HTMLSpanElement>(null), was = useRef(-1);
  useEffect(() => setMine(theirs()), [path]);
  const active = path === "/" ? "/" : path === "/saved" ? "/watchlist" : activeHref(path);
  const at = menuOpen ? 4 : active === "/" ? 0 : active === mine.href ? 1 : active === "/watchlist" ? 3 : -1;

  useEffect(() => {
    const el = dot.current, from = was.current;
    was.current = at;
    if (!el || at < 0 || from < 0 || from === at || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const x = (i: number) => `${(i + 0.5) * 20}%`, high = -6 - 3 * Math.abs(at - from);
    el.animate([
      { left: x(from), transform: "translate(-50%, -50%)" },
      { left: x((from + at) / 2), transform: `translate(-50%, calc(-50% + ${high}px)) scale(1.25)`, offset: 0.45 },
      { left: x(at), transform: "translate(-50%, -50%) scale(1.3, 0.75)", offset: 0.85 },
      { left: x(at), transform: "translate(-50%, -50%)" },
    ], { duration: 380, easing: "ease-out" });
  }, [at]);

  const cls = (on: boolean) => cn("flex h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-xs", on ? "font-medium text-fg" : "text-muted");
  const tab = ({ href, label, icon: Icon }: Tab, i: number) => (
    <Link key={i} href={href} aria-current={at === i ? "page" : undefined} className={cls(at === i)}>
      <Icon className={cn("h-5 w-5", at === i && "text-mark")} />
      <span className="max-w-full truncate px-1">{label}</span>
    </Link>
  );
  return (
    <nav
      aria-label="Sections"
      className="tabs-bar fixed inset-x-0 bottom-0 z-40 border-t border-border bg-bg lg:hidden"
      style={{ paddingBottom: "var(--safe-b)", paddingInline: "env(safe-area-inset-left) env(safe-area-inset-right)" }}
    >
      <div className="relative mx-auto flex max-w-xl">
        <span ref={dot} aria-hidden className={cn("absolute -top-px h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-mark transition-opacity", at < 0 && "opacity-0")} style={{ left: `${(Math.max(at, 0) + 0.5) * 20}%` }} />
        {tab({ href: "/", label: "Home", icon: House }, 0)}
        {tab(mine, 1)}
        <span className="flex h-14 flex-1 items-center justify-center">
          <button type="button" onClick={openSearch} aria-label="Search stocks, funds and tools" className="grid h-12 w-12 place-items-center rounded-full bg-brand text-brand-fg transition-transform duration-150 active:scale-90"><Search className="h-5 w-5" strokeWidth={2.25} /></button>
        </span>
        {tab({ href: listHref(email), label: "Watchlist", icon: Star }, 3)}
        <button type="button" onClick={onMenu} aria-label="Open menu" aria-expanded={menuOpen} className={cls(menuOpen)}>
          <Menu className={cn("h-5 w-5", menuOpen && "text-mark")} />
          Menu
        </button>
      </div>
    </nav>
  );
}
