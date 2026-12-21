"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { House, ListFilter, Menu, Newspaper, Star } from "lucide-react";
import { cn } from "@/lib/utils";
import { activeHref } from "@/components/nav-items";

const TABS = [
  { href: "/dashboard", label: "Home", icon: House },
  { href: "/scans", label: "Scans", icon: ListFilter },
  { href: "/watchlist", label: "Watchlist", icon: Star },
  { href: "/news", label: "News", icon: Newspaper },
];

export function BottomTabs({ onMenu, menuOpen }: { onMenu: () => void; menuOpen: boolean }) {
  const active = activeHref(usePathname());
  const cls = (on: boolean) =>
    cn("flex h-14 flex-1 flex-col items-center justify-center gap-0.5 text-xs", on ? "font-medium text-fg" : "text-muted");

  return (
    <nav
      aria-label="Sections"
      className="fixed inset-x-0 bottom-0 z-40 flex border-t border-border bg-bg lg:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      {TABS.map(({ href, label, icon: Icon }) => {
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
