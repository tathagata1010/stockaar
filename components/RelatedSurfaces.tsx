import Link from "next/link";
import { Stethoscope, Bell, Newspaper, Layers3, Star, Flame, LineChart, SearchCheck, Compass, FileText } from "lucide-react";
import { cn } from "@/lib/utils";
import { NSE_SYMBOLS_LITE } from "@/lib/nse-symbols-lite";

type Kind =
  | "stock"     // a specific ticker page / stock context
  | "reader"    // reading an article; may or may not have a stock context
  | "news"      // /news market feed
  | "sector"    // /sectors/[sector]
  | "trending"  // /trending
  | "market";   // dashboard / general

export type RelatedSurfacesProps = {
  kind: Kind;
  contextSymbol?: string | null;
  contextName?: string | null;
  sector?: string | null;
  className?: string;
};

type Card = {
  href: string;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
};

function symbolMeta(sym?: string | null) {
  if (!sym) return null;
  return NSE_SYMBOLS_LITE.find((s) => s.symbol === sym) ?? null;
}

function buildCards({ kind, contextSymbol, contextName, sector }: RelatedSurfacesProps): Card[] {
  const meta = symbolMeta(contextSymbol);
  const name = contextName ?? meta?.name ?? contextSymbol ?? "";
  const sec = sector ?? meta?.sector ?? null;

  const cards: Card[] = [];

  if (contextSymbol) {
    if (kind !== "stock") {
      cards.push({
        href: `/stock/${contextSymbol}`,
        label: `${name || contextSymbol} page`,
        desc: "Price · fundamentals · scorecard",
        icon: LineChart,
      });
    }
    cards.push({
      href: `/tools/doctor?symbol=${contextSymbol}`,
      label: "Portfolio Doctor",
      desc: "Check it with your other holdings",
      icon: Stethoscope,
    });
    cards.push({
      href: `/alerts?symbol=${contextSymbol}`,
      label: "Set an alert",
      desc: "Email when something changes",
      icon: Bell,
    });
    cards.push({
      href: `/watchlist?add=${contextSymbol}`,
      label: "Add to watchlist",
      desc: "Follow its price",
      icon: Star,
    });
    cards.push({
      href: `/tools/stock-check?symbol=${contextSymbol}`,
      label: "Stock check",
      desc: "All four scores",
      icon: SearchCheck,
    });
  }

  if (sec) {
    cards.push({
      href: `/sectors/${encodeURIComponent(sec)}`,
      label: `${sec} sector`,
      desc: "See its peers",
      icon: Layers3,
    });
  }

  if (kind !== "news") {
    cards.push({
      href: contextSymbol ? `/news?stock=${contextSymbol}` : "/news",
      label: contextSymbol ? `${contextSymbol} news` : "Market news",
      desc: "Latest headlines",
      icon: Newspaper,
    });
  }

  if (kind !== "trending") {
    cards.push({
      href: "/trending",
      label: "Trending on Reddit",
      desc: "Most discussed stocks",
      icon: Flame,
    });
  }

  if (kind === "market" || kind === "reader" || kind === "news") {
    cards.push({
      href: "/hot-stocks",
      label: "Movers",
      desc: "Biggest moves today",
      icon: FileText,
    });
  }

  if (kind !== "sector" && !contextSymbol) {
    cards.push({
      href: "/sectors",
      label: "Sectors",
      desc: "Which industries are moving",
      icon: Layers3,
    });
  }

  // Cap so the strip stays tight — 6 cards fits nicely on a 2-3 col grid.
  return cards.slice(0, 6);
}

export function RelatedSurfaces(props: RelatedSurfacesProps) {
  const cards = buildCards(props);
  if (cards.length === 0) return null;
  return (
    <nav aria-label="Related" className={cn("mt-12 border-t border-border pt-5", props.className)}>
      <h2 className="t-h3">Next</h2>
      <ul className="mt-3 grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((c) => (
          <li key={c.href + c.label}>
            <Link href={c.href} className="block py-1.5 text-sm hover:underline">
              <span className="font-medium">{c.label}</span> <span className="t-muted">{c.desc}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
