import { FollowStar } from "@/components/saved/FollowStar";

/** The star, for the bar at the foot of a stock page on phones. The rest that can be done with the company is beside it, in Explore. */
export function QuickActions({ symbol, exchange }: { symbol: string; exchange: "NSE" | "BSE" }) {
  return <FollowStar symbol={symbol} exchange={exchange} className="!h-12 [&>svg]:!text-fg [&[aria-pressed=true]>svg]:!text-mark" />;
}
