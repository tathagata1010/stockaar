import Link from "next/link";
import { Bell } from "lucide-react";
import { FollowStar } from "@/components/saved/FollowStar";

/** Watchlist and price alert as two icons, for the bar at the foot of a stock page on phones. */
export function QuickActions({ symbol, exchange }: { symbol: string; exchange: "NSE" | "BSE" }) {
  return (
    <>
      <FollowStar symbol={symbol} exchange={exchange} className="!h-12 [&>svg]:!text-fg [&[aria-pressed=true]>svg]:!text-mark" />
      <Link href={`/alerts?symbol=${encodeURIComponent(symbol)}`} aria-label={`Set a price alert for ${symbol}`} className="flex h-12 w-11 items-center justify-center"><Bell className="h-5 w-5" /></Link>
    </>
  );
}
