"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Plus } from "lucide-react";
import { toast } from "@/lib/toast";

type Pick = { symbol: string; name: string; exchange: "NSE" | "BSE" };

const POPULAR: Pick[] = [
  { symbol: "RELIANCE",  name: "Reliance Industries",        exchange: "NSE" },
  { symbol: "TCS",       name: "Tata Consultancy Services",  exchange: "NSE" },
  { symbol: "HDFCBANK",  name: "HDFC Bank",                  exchange: "NSE" },
  { symbol: "INFY",      name: "Infosys",                    exchange: "NSE" },
  { symbol: "ICICIBANK", name: "ICICI Bank",                 exchange: "NSE" },
  { symbol: "BHARTIARTL",name: "Bharti Airtel",              exchange: "NSE" },
];

export function EmptyWatchlist() {
  const [adding, setAdding] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const router = useRouter();

  async function quickAdd(p: Pick) {
    setAdding(p.symbol);
    try {
      const res = await fetch("/api/watchlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ symbol: p.symbol, exchange: p.exchange }),
      });
      if (res.ok) {
        toast.success(`${p.symbol} added`, "Now tracking on your watchlist.");
        startTransition(() => router.refresh());
      } else {
        const body = await res.json().catch(() => ({ error: "Failed to add" }));
        toast.danger("Could not add", body.error ?? "Try again");
      }
    } catch {
      toast.danger("Network error", "Could not add. Try again.");
    } finally {
      setAdding(null);
    }
  }

  return (
    <div>
      <div>
        <h2 className="t-h2">Nothing here yet</h2>
        <p className="mt-0.5 text-sm t-mid">Search for a stock to follow it, or start with one of these.</p>
        <ul className="mt-4 grid gap-x-12 border-t border-border sm:grid-cols-2">
          {POPULAR.map((p) => {
            const isAdding = adding === p.symbol;
            return (
              <li key={p.symbol} className="flex items-center justify-between gap-3 border-b border-hairline py-2.5">
                <Link href={`/stock/${p.symbol}`} className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium hover:underline">{p.name}</div>
                  <div className="t-caption">{p.symbol}</div>
                </Link>
                <button
                  type="button"
                  onClick={() => quickAdd(p)}
                  disabled={isAdding}
                  className="btn-ghost shrink-0 disabled:opacity-50"
                >
                  <Plus className="h-3 w-3" />
                  {isAdding ? "Adding…" : "Add"}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
