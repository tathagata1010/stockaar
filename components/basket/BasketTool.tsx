"use client";

import { useRouter } from "next/navigation";
import { useTransition, type ReactNode } from "react";
import { X } from "lucide-react";
import { StockLogo } from "@/components/StockLogo";
import { SymbolPicker } from "@/components/SymbolPicker";
import { MOST } from "@/lib/basket";
import { cn } from "@/lib/utils";

/** Which companies are in it. The address holds the list, so a basket can be kept as a bookmark or sent to someone. */
export function BasketTool({ picked, ready, children }: { picked: { s: string; n: string }[]; ready: { name: string; s: string[] }[]; children: ReactNode }) {
  const router = useRouter(), [busy, start] = useTransition(), now = picked.map((p) => p.s), go = (s: string[]) => start(() => router.replace(`/tools/basket?s=${s.map(encodeURIComponent).join(",")}`, { scroll: false }));
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <section aria-label="What is in it" className="card min-w-0 self-start p-4 sm:p-5">
        <h2 className="t-h3">In your basket</h2>
        <p className="mt-0.5 text-sm t-mid">₹1,00,000 a year ago, split equally</p>
        <ul className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0 [&>*]:shrink-0">
          {picked.map((p) => <li key={p.s}><button type="button" disabled={busy || picked.length < 2} onClick={() => go(now.filter((s) => s !== p.s))} aria-label={`Take out ${p.n}`} className="flex min-h-11 items-center gap-2 rounded-full border border-border bg-card py-1 pl-1.5 pr-3 text-sm font-medium hover:bg-bg-2"><StockLogo symbol={p.s} size="sm" /><span className="max-w-[10rem] truncate">{p.n}</span>{picked.length > 1 && <X aria-hidden className="h-3.5 w-3.5 t-muted" />}</button></li>)}
        </ul>
        <div className="mt-4">{picked.length < MOST ? <SymbolPicker placeholder="Add a company" clearOnSelect disabled={busy} recentKey="stockaar:basket:recents" onSelect={(e) => { if (!now.includes(e.symbol)) go([...now, e.symbol]); }} /> : <p className="text-sm t-muted">Ten companies is the most.</p>}</div>
        <p className="mb-2 mt-4 text-sm font-medium">Or start from one of these</p>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0 [&>*]:shrink-0">{ready.map((r) => <button key={r.name} type="button" disabled={busy} aria-pressed={r.s.join() === now.join()} onClick={() => go(r.s)} className="pill">{r.name}</button>)}</div>
      </section>
      <div aria-busy={busy} className={cn("min-w-0 transition-opacity", busy && "opacity-60")}>{children}</div>
    </div>
  );
}
