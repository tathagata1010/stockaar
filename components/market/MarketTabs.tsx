"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { Activity, ArrowLeftRight, BadgeIndianRupee, CandlestickChart, Gauge, Globe, Grid2x2, Landmark, LayoutGrid, Layers, List, PackageCheck } from "lucide-react";
import { cn } from "@/lib/utils";

const TABS = [
  { id: "market", href: "/market", label: "Health", icon: Activity },
  { id: "mood", href: "/mood", label: "Mood", icon: Gauge },
  { id: "flows", href: "/flows", label: "Who is buying", icon: ArrowLeftRight },
  { id: "rotation", href: "/rotation", label: "Rotation", icon: Grid2x2 },
  { id: "futures", href: "/futures", label: "Futures", icon: CandlestickChart },
  { id: "world", href: "/world", label: "World", icon: Globe },
  { id: "valuation", href: "/valuation", label: "Valuation", icon: BadgeIndianRupee },
  { id: "indices", href: "/indices", label: "Indices", icon: List },
  { id: "volume", href: "/volume", label: "Volume and delivery", icon: PackageCheck },
  { id: "map", href: "/map", label: "Map", icon: LayoutGrid },
  { id: "sectors", href: "/sectors", label: "Sectors", icon: Layers },
  { id: "etfs", href: "/etfs", label: "ETFs", icon: Landmark },
] as const;
export type MarketTab = (typeof TABS)[number]["id"];

/** The pages that read the whole market, one tap apart. */
export function MarketTabs({ active }: { active: MarketTab }) {
  const row = useRef<HTMLElement>(null);
  // The page being read is brought into sight, however far along the row it is.
  useEffect(() => { const el = row.current, on = el?.querySelector<HTMLElement>("[aria-current]"); if (el && on) { const a = on.getBoundingClientRect(), b = el.getBoundingClientRect(); el.scrollLeft += a.left - b.left - (b.width - a.width) / 2; } }, [active]);
  return (
    <nav ref={row} aria-label="Market pages" className="-mx-4 mb-6 overflow-x-auto px-4 [scrollbar-width:none] sm:-mx-6 sm:px-6">
      <ul className="flex w-max gap-1.5">
        {TABS.map(({ id, href, label, icon: Icon }) => (
          <li key={id}>
            <Link href={href} aria-current={id === active ? "page" : undefined}
              className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-sm max-sm:min-h-11 font-medium transition-colors", id === active ? "border-brand bg-brand text-brand-fg" : "border-border bg-card t-mid hover:border-border-strong hover:text-fg")}>
              <Icon aria-hidden className="h-4 w-4" />{label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
