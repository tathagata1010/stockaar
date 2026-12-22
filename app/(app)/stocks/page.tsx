import Link from "next/link";
import { PageFooter } from "@/components/PageFooter";
import { NSE_SYMBOLS, type SymbolEntry } from "@/lib/nse-symbols";

export const metadata = {
  title: "All NSE Stocks A to Z",
  description: `Browse ${NSE_SYMBOLS.length} NSE-listed companies from A to Z and open any share price, chart and fundamentals page.`,
  alternates: { canonical: "/stocks" },
};

const GROUPS = (() => {
  const map = new Map<string, SymbolEntry[]>();
  for (const s of [...NSE_SYMBOLS].sort((x, y) => x.name.localeCompare(y.name))) {
    const first = s.name[0].toUpperCase();
    const key = /[A-Z]/.test(first) ? first : "0-9";
    map.set(key, [...(map.get(key) ?? []), s]);
  }
  return [...map];
})();

export default function StocksPage() {
  return (
    <main className="space-y-8">
      <div>
        <h1 className="t-hero">All stocks, A to Z</h1>
        <p className="mt-2 text-sm t-mid">{NSE_SYMBOLS.length} NSE-listed companies covered on Stockaar.</p>
      </div>
      <nav aria-label="Jump to letter" className="flex flex-wrap gap-2">
        {GROUPS.map(([k]) => (
          <a key={k} href={`#letter-${k}`} className="chip hover:text-brand">{k}</a>
        ))}
      </nav>
      {GROUPS.map(([k, items]) => (
        <section key={k} id={`letter-${k}`} className="scroll-mt-6">
          <h2 className="t-h2">{k}</h2>
          <ul className="mt-3 grid gap-x-6 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((s) => (
              <li key={s.symbol} className="min-w-0 truncate text-sm">
                <Link prefetch={false} href={`/stock/${s.symbol}`} className="t-mid hover:text-brand">
                  {s.name} <span className="t-muted">({s.symbol})</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <PageFooter kind="market" page="stocks" />
    </main>
  );
}
