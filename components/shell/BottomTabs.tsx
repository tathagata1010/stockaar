"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { Activity, House, Search, Star, type LucideIcon } from "lucide-react";
import { jobOf } from "@/components/nav-items";
import { openSearch } from "@/components/search-open";
import { listHref } from "@/components/saved/useFollow";
import { useSession } from "@/components/useSession";
import { cn } from "@/lib/utils";

/** Four dots, one of them ours: everything there is, and the way to it. */
export function DotsIcon({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2}>
      <circle cx={6.5} cy={6.5} r={3.25} /><circle cx={17.5} cy={6.5} r={3.25} /><circle cx={6.5} cy={17.5} r={3.25} /><circle cx={17.5} cy={17.5} r={4.25} className="fill-mark" stroke="none" />
    </svg>
  );
}

/** Which of the five a page belongs to. Everything that is not home, the market or the list is found in Explore. */
export function placeOf(path: string): 0 | 1 | 3 | 4 | -1 {
  if (path === "/") return 0;
  if (path === "/saved" || path === "/watchlist") return 3;
  const job = jobOf(path)?.id;
  return !job ? -1 : job === "market" || job === "sectors" ? 1 : 4;
}

/**
 * A phone's way around: five places that never move or change, with the search under the thumb.
 * The brand's dot hops along the edge to where you are.
 */
export function BottomTabs({ onExplore, exploring }: { onExplore: () => void; exploring: boolean }) {
  const path = usePathname() ?? "/", { email } = useSession();
  const dot = useRef<HTMLSpanElement>(null), was = useRef(-1);
  const page = placeOf(path), at = exploring ? 4 : page;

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

  const cls = (on: boolean) => cn("tab flex h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 font-medium", on ? "text-fg" : "text-text-mid");
  const tab = (i: number, href: string, label: string, Icon: LucideIcon) => (
    <Link href={href} aria-current={page === i ? "page" : undefined} className={cls(at === i)}>
      <Icon aria-hidden className={cn("h-[22px] w-[22px]", at === i && "text-mark")} />
      <span className="max-w-full truncate px-0.5">{label}</span>
    </Link>
  );
  return (
    <nav
      aria-label="Main"
      className="tabs-bar fixed inset-x-0 bottom-0 z-40 border-t border-border bg-bg lg:hidden"
      style={{ paddingBottom: "var(--safe-b)", paddingInline: "env(safe-area-inset-left) env(safe-area-inset-right)" }}
    >
      <div className="relative mx-auto flex max-w-xl">
        <span ref={dot} aria-hidden className={cn("absolute -top-px h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-mark transition-opacity", at < 0 && "opacity-0")} style={{ left: `${(Math.max(at, 0) + 0.5) * 20}%` }} />
        {tab(0, "/", "Home", House)}
        {tab(1, "/dashboard", "Market", Activity)}
        <button type="button" onClick={openSearch} aria-label="Search stocks, funds and tools" className="group flex h-14 flex-1 items-center justify-center">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-brand text-brand-fg transition-transform duration-150 group-active:scale-90"><Search aria-hidden className="h-[22px] w-[22px]" strokeWidth={2.25} /></span>
        </button>
        {tab(3, listHref(email), "Watchlist", Star)}
        <button type="button" onClick={onExplore} aria-expanded={exploring} aria-haspopup="dialog" className={cls(at === 4)}>
          <DotsIcon className="h-[22px] w-[22px]" />
          Explore
        </button>
      </div>
    </nav>
  );
}
