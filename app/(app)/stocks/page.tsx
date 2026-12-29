import Link from "next/link";
import { PageFooter } from "@/components/PageFooter";
import { StockLogo } from "@/components/StockLogo";
import { Tabbed } from "@/components/ui/Tabbed";
import { NSE_SYMBOLS, type SymbolEntry } from "@/lib/nse-symbols";
import { preview } from "@/lib/seo";

export const metadata = preview({
  title: "All NSE Stocks A to Z",
  description: `Browse ${NSE_SYMBOLS.length} NSE-listed companies from A to Z and open any share price, chart and fundamentals page.`,
  alternates: { canonical: "/stocks" },
});

const GROUPS = (() => {
  const map = new Map<string, SymbolEntry[]>();
  for (const s of [...NSE_SYMBOLS].sort((x, y) => x.name.localeCompare(y.name))) {
    const first = s.name[0].toUpperCase();
    const key = /[A-Z]/.test(first) ? first : "0-9";
    map.set(key, [...(map.get(key) ?? []), s]);
  }
  // The few names that start with a figure come last, so the page opens on A.
  return [...map].sort(([a], [b]) => Number(a === "0-9") - Number(b === "0-9"));
})();

export default function StocksPage() {
  return (
    <main>
      <div className="page-head">
        <h1 className="t-hero">All stocks, A to Z</h1>
        <p className="mt-1 text-sm t-mid">{NSE_SYMBOLS.length} companies listed on NSE. Pick a letter.</p>
      </div>
      <Tabbed onward label="First letter" items={GROUPS.map(([k, items]) => ({
        id: `letter-${k}`, label: k, content: (
          <ul className="grid gap-x-4 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((s) => (
              <li key={s.symbol} className="min-w-0">
                <Link prefetch={false} href={`/stock/${encodeURIComponent(s.symbol)}`} className="flex items-center gap-2.5 rounded-md px-2 py-1.5 text-sm hover:bg-bg-2">
                  <StockLogo symbol={s.symbol} sector={s.sector} size="xs" animated={false} />
                  <span className="min-w-0"><span className="block truncate font-medium">{s.name}</span><span className="block truncate t-caption">{s.symbol} · {s.sector}</span></span>
                </Link>
              </li>
            ))}
          </ul>
        ),
      }))} />
      <PageFooter page="stocks" />
    </main>
  );
}
