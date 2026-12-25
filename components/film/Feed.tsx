"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, Check, RotateCcw } from "lucide-react";
import { Film } from "@/components/film/Film";
import { storyOf, watched } from "@/components/film/story-client";
import { ShareLink } from "@/components/ShareLink";
import { StockLogo } from "@/components/StockLogo";
import type { Billing } from "@/lib/twelve";
import { cn } from "@/lib/utils";

/** Today's stories one after another. It has an end, and it says so: nothing is added to keep anyone scrolling. */
export function Feed({ list, asked }: { list: Billing[]; /** A link named the first company. */ asked: boolean }) {
  const [at, setAt] = useState(0), [seen, setSeen] = useState<string[]>([]), [over, setOver] = useState(false), [inView, setInView] = useState(true);
  const stage = useRef<HTMLDivElement>(null), row = useRef<HTMLUListElement>(null), now = list[at], next = list[at + 1];

  useEffect(() => {
    const ids = watched();
    setSeen(ids);
    // Someone coming back carries on where they stopped.
    if (!asked) { const i = list.findIndex((b) => !ids.includes(b.symbol)); if (i > 0) setAt(i); else if (i < 0) setOver(true); }
  }, [asked, list]);
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const look = new IntersectionObserver(([e]) => setInView(e.intersectionRatio > 0.45), { threshold: [0, 0.45, 0.9] });
    look.observe(el);
    return () => look.disconnect();
  }, []);

  const open = (i: number) => {
    setOver(false); setAt(i);
    window.history.replaceState(null, "", `/watch?s=${encodeURIComponent(list[i].symbol)}`);
    const el = row.current?.children[i] as HTMLElement | undefined;
    if (el && row.current) row.current.scrollTo({ left: el.offsetLeft - row.current.clientWidth / 2 + el.offsetWidth / 2, behavior: "smooth" });
  };
  const ended = useCallback(() => { setSeen(watched()); if (next) void storyOf(next.symbol); }, [next]);

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,500px)_minmax(0,1fr)] lg:gap-10">
      <div ref={stage} className="min-w-0 lg:order-1">
        {/* On a phone the companies are circles above the picture. */}
        <ul ref={row} className="relative -mx-4 mb-3 flex gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:px-0 lg:hidden">
          {list.map((b, i) => (
            <li key={b.symbol} className="shrink-0">
              <button type="button" onClick={() => open(i)} aria-current={!over && i === at} aria-label={`${b.name}. ${b.why}`} className="flex w-[60px] flex-col items-center gap-1">
                <Ring symbol={b.symbol} seen={seen.includes(b.symbol)} on={!over && i === at} />
                <span className="w-full truncate text-center text-xs t-mid">{b.name.split(" ")[0]}</span>
              </button>
            </li>
          ))}
        </ul>
        <section aria-label={over ? "The end of today's stories" : `The story of ${now.name}`} className="card flex h-[max(520px,calc(100dvh-19.5rem))] flex-col p-4 sm:h-[680px] sm:p-6">
          {over ? <TheEnd list={list} again={() => open(0)} />
            : <Film symbol={now.symbol} name={now.name} why={now.why} active={inView} className="flex-1" onEnd={ended} onBack={at > 0 ? () => open(at - 1) : undefined} corner={<span className="shrink-0 text-sm tabular-nums t-muted">{at + 1} of {list.length}</span>}
                next={next ? { label: `Next: ${next.name}`, go: () => open(at + 1) } : { label: "Finish", go: () => { setOver(true); setSeen(watched()); } }} />}
        </section>
      </div>
      <div className="min-w-0 max-lg:hidden lg:order-2">
        <ol className="card divide-y divide-hairline px-2 py-1">
          {list.map((b, i) => (
            <li key={b.symbol}>
              <button type="button" onClick={() => open(i)} aria-current={!over && i === at} className={cn("flex w-full items-center gap-3 rounded-md px-2 py-2 text-left hover:bg-bg-2", !over && i === at && "bg-bg-2")}>
                <Ring symbol={b.symbol} seen={seen.includes(b.symbol)} on={!over && i === at} small />
                <span className="min-w-0 flex-1 leading-tight"><span className="block truncate text-sm font-medium">{b.name}</span><span className="block truncate text-xs t-muted">{b.why}</span></span>
                {seen.includes(b.symbol) && <Check aria-label="Watched" className="h-4 w-4 shrink-0 t-muted" />}
              </button>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

/** A logo in a ring: marigold until it has been watched today. */
export function Ring({ symbol, seen, on = false, small = false }: { symbol: string; seen: boolean; on?: boolean; small?: boolean }) {
  return (
    <span className={cn("shrink-0 rounded-2xl border-2 p-[3px] transition-colors", small ? "rounded-xl p-0.5" : "", on ? "border-fg" : seen ? "border-border" : "border-mark")}>
      <StockLogo symbol={symbol} size={small ? "sm" : "md"} />
    </span>
  );
}

function TheEnd({ list, again }: { list: Billing[]; again: () => void }) {
  return (
    <div className="flex h-full flex-col">
      <h2 className="text-2xl font-semibold leading-tight tracking-tight">That was today&rsquo;s twelve</h2>
      <p className="mt-2 text-sm t-mid">New ones come after the market&rsquo;s next session. Which would you like to know more about?</p>
      <ul className="my-auto grid grid-cols-3 gap-x-3 gap-y-4 py-4 sm:grid-cols-4">
        {list.slice(-12).map((b, i) => (
          <li key={b.symbol} className="tile-in" style={{ ["--i" as string]: i }}>
            <Link href={`/stock/${encodeURIComponent(b.symbol)}`} className="flex flex-col items-center gap-1.5 text-center"><StockLogo symbol={b.symbol} size="md" /><span className="line-clamp-2 text-xs leading-tight t-mid">{b.name}</span></Link>
          </li>
        ))}
      </ul>
      <div className="flex gap-2">
        <button type="button" onClick={again} aria-label="Watch again from the first" className="btn-ghost !min-h-11 !px-3"><RotateCcw className="h-4 w-4" /></button>
        <ShareLink title="Twelve companies from today, thirty seconds each" />
        <Link href="/stocks" className="btn-brand !min-h-11 min-w-0 flex-1">Find another<ArrowRight className="h-4 w-4" /></Link>
      </div>
    </div>
  );
}
