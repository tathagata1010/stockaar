"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Shuffle, X } from "lucide-react";
import { Chain } from "@/components/dots/Chain";
import { HubTag } from "@/components/dots/Puzzle";
import { Stage } from "@/components/dots/Stage";
import { buzz } from "@/components/dots/web-client";
import { StockLogo } from "@/components/StockLogo";
import { SymbolPicker } from "@/components/SymbolPicker";
import { because, hubName, hubsOf, indexIn, plain, route, type Web } from "@/lib/links";
import { cn } from "@/lib/utils";

const RECENTS = "stockaar:dots:recents";

/** Wander from company to company, or ask how any two are connected. */
export function Explore({ web, start, other, onMove }: { web: Web; start?: string; /** Asked for in the link. */ other?: string; onMove: (from: string, to: string | null) => void }) {
  const [trail, setTrail] = useState<{ c: number; via?: number }[]>(() => [{ c: Math.max(0, indexIn(web, start)) }]), [open, setOpen] = useState<number | null>(null), [to, setTo] = useState(() => indexIn(web, other));
  const hubs = useMemo(() => hubsOf(web), [web]), at = trail.at(-1)!.c, name = plain(web.n[at]), last = trail.length > 1 ? trail.at(-1)! : null, move = web.d[at];
  const way = useMemo(() => (to >= 0 && to !== at ? route(web, hubs, at, to) : null), [web, hubs, at, to]);
  useEffect(() => onMove(web.s[at], to >= 0 && to !== at ? web.s[to] : null), [at, to, web, onMove]);
  const go = (c: number, via?: number) => { buzz(); setTrail((t) => [...(via === undefined ? [] : t), { c, via }].slice(-12)); setOpen(null); };

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,2fr)]">
      <section aria-label="The web" className="card min-w-0 p-4 sm:p-6">
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1 sm:max-w-sm"><SymbolPicker size="sm" recentKey={RECENTS} placeholder="Any company" onSelect={(e) => { const c = indexIn(web, e.symbol); if (c >= 0) go(c); }} /></div>
          <button type="button" onClick={() => { const pool = web.big.filter((c) => c !== at && hubs[c].length > 2); go(pool[Math.floor(Math.random() * pool.length)]); }} className="btn-ghost !min-h-11 shrink-0"><Shuffle className="h-4 w-4" /><span className="max-sm:sr-only">Surprise me</span></button>
        </div>
        <Stage web={web} hubs={hubs} at={at} open={open} onOpen={(h) => { buzz(); setOpen(h); }} onGo={(c) => go(c, open ?? undefined)} been={trail.map((t) => t.c)} className="mt-4" />
        <p aria-live="polite" className="mt-2 min-h-[2.5rem] text-sm leading-snug t-mid sm:min-h-0">{last?.via !== undefined ? `${because(web, last.via, trail.at(-2)!.c, at)}.` : !hubs[at].length ? "Pick another company to look around from." : open === null ? "Tap a circle to see who is in it, then a company to move there." : "Tap a company to move there."}</p>
        {trail.length > 1 && (
          <ol aria-label="The way you came" className="-mx-4 mt-3 flex items-center gap-1 overflow-x-auto border-t border-hairline px-4 pt-3 [scrollbar-width:none] sm:mx-0 sm:px-0">
            {trail.map((t, i) => (
              <li key={i} className="flex shrink-0 items-center gap-1">
                {i > 0 && <span aria-hidden className="flex gap-1 px-0.5">{[0, 1, 2].map((k) => <span key={k} className="h-1 w-1 rounded-full bg-mark" />)}</span>}
                <button type="button" disabled={i === trail.length - 1} onClick={() => { setTrail(trail.slice(0, i + 1)); setOpen(null); }} aria-label={`Back to ${plain(web.n[t.c])}`} className="chain-stop rounded-lg p-1"><StockLogo symbol={web.s[t.c]} size="sm" className={cn(i === trail.length - 1 && "outline outline-2 outline-offset-2 outline-mark")} /></button>
              </li>
            ))}
          </ol>
        )}
      </section>

      <div className="grid min-w-0 content-start gap-4">
        <section aria-label={name} className="card min-w-0 p-4 sm:p-5">
          <Link href={`/stock/${encodeURIComponent(web.s[at])}`} className="group flex items-center gap-3">
            <StockLogo symbol={web.s[at]} />
            <span className="min-w-0 flex-1 leading-tight"><span className="line-clamp-2 font-semibold">{name}</span><span className="text-sm t-muted">Open its page{move !== null && <span className={cn("ml-2 tabular-nums", move > 0 ? "text-accent" : move < 0 ? "text-danger" : "")}>{move > 0 ? "+" : ""}{move.toFixed(1)}%</span>}</span></span>
            <ArrowRight aria-hidden className="h-4 w-4 shrink-0 t-muted transition-transform group-hover:translate-x-0.5" />
          </Link>
          {hubs[at].length > 0 && (
            <>
              <h2 className="mt-4 border-t border-hairline pt-4 text-sm font-semibold">{hubs[at].length === 1 ? "What ties it to others" : `${hubs[at].length} things tie it to others`}</h2>
              <ul className="mt-2.5 flex flex-wrap gap-2">{hubs[at].slice(0, 9).map((h) => <li key={h} className="max-w-full"><HubTag web={web} hub={h} onClick={() => { buzz(); setOpen(h); }} /></li>)}</ul>
            </>
          )}
          {open !== null && web.h[open].href && <Link href={web.h[open].href!} className="mt-4 inline-flex min-h-10 items-center gap-1 text-sm font-medium underline underline-offset-4">More about {hubName(web.h[open])}<ArrowRight className="h-4 w-4" /></Link>}
        </section>
        <section aria-labelledby="any-two" className="card min-w-0 p-4 sm:p-5">
          <div className="flex items-start justify-between gap-2">
            <h2 id="any-two" className="font-semibold leading-tight">{way ? `${name} to ${plain(web.n[to])}: ${way.length} ${way.length === 1 ? "link" : "links"}` : `How is ${name} connected to…`}</h2>
            {to >= 0 && <button type="button" onClick={() => setTo(-1)} aria-label="Clear" className="-m-2 rounded-full p-3 t-muted hover:bg-bg-2 hover:text-fg"><X className="h-4 w-4" /></button>}
          </div>
          {way ? <div className="mt-4"><Chain web={web} from={at} steps={way} /></div> : (
            <>
              <div className="mt-3"><SymbolPicker size="sm" recentKey={RECENTS} placeholder="Any other company" onSelect={(e) => setTo(indexIn(web, e.symbol))} /></div>
              {to >= 0 && to !== at && <p className="mt-2 text-sm t-mid">Nothing on file joins these two.</p>}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
