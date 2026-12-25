"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { House, ListFilter, Menu, Newspaper, Star, type LucideIcon } from "lucide-react";
import { LOOKS } from "@/components/desk/looks";
import { FEATURES } from "@/lib/journeys";
import { favourites, readUsage } from "@/lib/usage";
import { cn } from "@/lib/utils";
import { activeHref } from "@/components/nav-items";

type Tab = { href: string; label: string; icon: LucideIcon };
const TABS: Tab[] = [
  { href: "/", label: "Home", icon: House },
  { href: "/scans", label: "Scans", icon: ListFilter },
  { href: "/watchlist", label: "Watchlist", icon: Star },
];
const NEWS: Tab = { href: "/news", label: "News", icon: Newspaper };

/** The tool someone uses most, unless the bar already has it. News until then. */
function theirs(): Tab {
  const id = favourites(readUsage()).find((f) => f !== "scans" && f !== "watchlist");
  return id ? { href: FEATURES.find((f) => f.id === id)!.href, label: LOOKS[id].short ?? LOOKS[id].name, icon: LOOKS[id].icon } : NEWS;
}

export function BottomTabs({ onMenu, menuOpen }: { onMenu: () => void; menuOpen: boolean }) {
  const path = usePathname(), active = path === "/" ? "/" : activeHref(path);
  const [mine, setMine] = useState(NEWS);
  useEffect(() => setMine(theirs()), [path]);
  const cls = (on: boolean) =>
    cn("flex h-14 flex-1 flex-col items-center justify-center gap-0.5 text-xs", on ? "font-medium text-fg" : "text-muted");

  return (
    <nav
      aria-label="Sections"
      className="fixed inset-x-0 bottom-0 z-40 flex border-t border-border bg-bg lg:hidden"
      style={{ paddingBottom: "var(--safe-b)", paddingInline: "env(safe-area-inset-left) env(safe-area-inset-right)" }}
    >
      {[...TABS, mine].map(({ href, label, icon: Icon }) => {
        const on = !menuOpen && active === href;
        return (
          <Link key={href} href={href} aria-current={on ? "page" : undefined} className={cls(on)}>
            <Icon className={cn("h-5 w-5", on && "text-mark")} />
            {label}
          </Link>
        );
      })}
      <button type="button" onClick={onMenu} aria-label="Open menu" aria-expanded={menuOpen} className={cls(menuOpen)}>
        <Menu className="h-5 w-5" />
        Menu
      </button>
    </nav>
  );
}
