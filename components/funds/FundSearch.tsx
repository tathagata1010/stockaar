"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Search } from "lucide-react";
import { FundRow, Pct } from "@/components/funds/bits";
import { fits, useFollowed, useFunds } from "@/components/funds/store";

/** Type a few letters of any fund. The list is fetched on the first touch. */
export function FundSearch({ onPick, placeholder = "Search any fund", skip = [] }: { /** In place of opening its page. */ onPick?: (id: string) => void; placeholder?: string; skip?: string[] }) {
  const [q, setQ] = useState(""), [touched, setTouched] = useState(false), all = useFunds(touched), router = useRouter();
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const found = words.join("").length > 1 && all ? all.funds.map((f) => ({ f, s: skip.includes(f.id) ? 0 : fits(f, words) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s).slice(0, 6).map((x) => x.f) : null;
  const go = (id: string) => { if (onPick) { onPick(id); setQ(""); } else router.push(`/funds/${id}`); };
  return (
    <div>
      <form onSubmit={(e) => { e.preventDefault(); if (found?.[0]) go(found[0].id); }} className="relative max-w-xl">
        <Search aria-hidden className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 t-muted" />
        <input type="search" value={q} aria-label={placeholder} onFocus={() => setTouched(true)} onChange={(e) => { setTouched(true); setQ(e.target.value); }} placeholder={placeholder} className="h-12 w-full rounded-md border border-border bg-card pl-10 pr-3 outline-none focus:border-brand" />
      </form>
      {found && (found.length ? (
        <ul className="card mt-2 max-w-xl divide-y divide-hairline px-3">{found.map((f) => <li key={f.id}>{onPick ? <button type="button" onClick={() => go(f.id)} className="flex min-h-12 w-full items-center justify-between gap-3 py-2 text-left text-sm"><span className="font-medium">{f.n}</span><Pct v={f.y[2]} /></button> : <FundRow f={f} lead={<Pct v={f.y[2]} />} />}</li>)}</ul>
      ) : <p className="mt-2 text-sm t-muted">No fund with those words.</p>)}
    </div>
  );
}

/** Funds followed on this device, with today's figures. */
export function YourFunds() {
  const ids = useFollowed(), all = useFunds(!!ids?.length), mine = ids?.flatMap((id) => all?.funds.find((f) => f.id === id) ?? []) ?? [];
  if (!mine.length) return null;
  return (
    <section className="mt-6">
      <div className="flex items-center justify-between gap-3"><h2 className="t-h3">Your funds</h2>{mine.length > 1 && <Link href={`/funds/compare?f=${mine.slice(0, 4).map((f) => f.id).join(",")}`} className="inline-flex min-h-10 items-center text-sm font-medium underline underline-offset-4">Compare them</Link>}</div>
      <ul className="card mt-1 divide-y divide-hairline px-3">{mine.slice(0, 5).map((f) => <li key={f.id}><FundRow f={f} note={f.b5 !== null && f.y[2] !== null ? `${Math.abs(f.y[2] - f.b5).toFixed(1)} points a year ${f.y[2] >= f.b5 ? "ahead of" : "behind"} its index` : undefined} lead={<Pct v={f.y[0]} signed />} /></li>)}</ul>
      <p className="mt-1.5 t-caption">Over one year. Kept on this device.</p>
    </section>
  );
}
