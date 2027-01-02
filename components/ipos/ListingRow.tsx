import Link from "next/link";
import { StockLogo } from "@/components/StockLogo";
import { gain, type Row } from "@/lib/ipo-view";
import { cn } from "@/lib/utils";

const tone = (v: number) => (v > 0 ? "text-accent" : v < 0 ? "text-danger" : "t-muted");
const day = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "2-digit", timeZone: "UTC" });

/** One listing with the one thing worth saying about it. The whole line opens its page. */
export function ListingRow({ row: r }: { row: Row }) {
  return (
    <li className="min-w-0 border-b border-hairline">
      <Link href={`/ipos/${r.slug}`} prefetch={false} className="group flex min-w-0 items-start gap-3 py-3">
        <StockLogo symbol={r.s} size="sm" />
        <span className="block min-w-0 flex-1">
          <span className="flex items-baseline gap-2"><span className="min-w-0 truncate text-sm font-medium group-hover:underline">{r.n}</span><span className="shrink-0 text-xs t-muted">{day(r.on)}</span></span>
          <span className="mt-0.5 block text-sm leading-snug t-mid">{r.says}</span>
        </span>
        <span className="shrink-0 text-right tabular-nums"><span className={cn("block text-sm font-semibold", tone(r.to))}>{gain(r.to)}</span><span className="block text-xs t-muted">{r.one === r.to ? "on day one" : `day one ${gain(r.one)}`}</span></span>
      </Link>
    </li>
  );
}
