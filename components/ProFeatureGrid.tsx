import Link from "next/link";
import { Bot, Bell, BarChart3, Flame, AlertTriangle, Mail, Target, Search, LineChart } from "lucide-react";

export type ProFeature = {
  icon: React.ReactNode;
  title: string;
  body: string;
  href?: string;
  proOnly?: boolean;
};

export const PRO_FEATURES: ProFeature[] = [
  {
    icon: <Bot className="h-4 w-4" />,
    title: "AI summary of a company",
    body: "What the company does, what could go right, what could go wrong, and what to read next.",
    href: "/stock/RELIANCE",
    proOnly: true,
  },
  {
    icon: <Target className="h-4 w-4" />,
    title: "Scorecard",
    body: "Price, growth, quality and trend, scored with fixed rules you can read.",
    href: "/stock/RELIANCE",
  },
  {
    icon: <Flame className="h-4 w-4" />,
    title: "Unusual moves",
    body: "Heavy trading, new one-year highs and opening jumps, found each session.",
    href: "/hot-stocks",
    proOnly: true,
  },
  {
    icon: <Search className="h-4 w-4" />,
    title: "Screener",
    body: "Filter stocks on P/E, size, dividend, trend and more. Save a search, or download it.",
    href: "/screener",
    proOnly: true,
  },
  {
    icon: <Bell className="h-4 w-4" />,
    title: "Price alerts",
    body: "An email when a stock crosses the price you set, during market hours.",
    href: "/alerts",
  },
  {
    icon: <Mail className="h-4 w-4" />,
    title: "Morning email",
    body: "What moved and what to watch, before the market opens. Free for everyone.",
  },
  {
    icon: <BarChart3 className="h-4 w-4" />,
    title: "Market map",
    body: "Every sector and its largest companies in one picture.",
    href: "/dashboard",
  },
  {
    icon: <LineChart className="h-4 w-4" />,
    title: "Watchlist",
    body: "Your stocks with their price, their year and their latest news.",
    href: "/watchlist",
  },
];

/** Compact feature card. `locked=true` adds a lock overlay + greyed look. */
export function ProFeatureCard({
  feature,
  locked,
}: {
  feature: ProFeature;
  locked: boolean;
}) {
  const inner = (
    <div
      className="card h-full p-4"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand/15 text-brand">
          {feature.icon}
        </div>
        {feature.proOnly && locked && (
          <span className="rounded-full bg-warning/15 px-2 py-0.5 text-[11px] font-bold text-warning">
            Pro
          </span>
        )}
        {feature.proOnly && !locked && (
          <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[11px] font-bold text-accent">
            Unlocked
          </span>
        )}
      </div>
      <div className="mt-3 text-sm font-semibold">{feature.title}</div>
      <p className="mt-1 text-xs leading-relaxed text-muted">{feature.body}</p>
      {locked && feature.proOnly && (
        <div className="mt-3 flex items-center gap-1 text-xs font-semibold text-warning">
          Upgrade to unlock
        </div>
      )}
    </div>
  );
  if (locked || !feature.href) return inner;
  return (
    <Link href={feature.href} className="block h-full">
      {inner}
    </Link>
  );
}

/** Grid of all Pro features; locked vs unlocked styling driven by `isPro`. */
export function ProFeatureGrid({ isPro }: { isPro: boolean }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {PRO_FEATURES.map((f) => (
        <ProFeatureCard key={f.title} feature={f} locked={!isPro && !!f.proOnly} />
      ))}
    </div>
  );
}

/** Small banner row that converts: "You're missing X — upgrade to unlock." */
export function MissingOutBanner({ count }: { count: number }) {
  return (
    <div className="card flex flex-wrap items-center justify-between gap-3 px-5 py-4">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-warning/15 text-warning">
          <AlertTriangle className="h-4 w-4" />
        </div>
        <div>
          <div className="text-sm font-semibold">
            You&apos;re missing {count} Pro feature{count === 1 ? "" : "s"}.
          </div>
          <div className="text-xs text-muted">
            They are listed below.
          </div>
        </div>
      </div>
      <Link href="#pricing" className="btn-brand whitespace-nowrap px-4 py-2 text-xs">
        See Pro
      </Link>
    </div>
  );
}
