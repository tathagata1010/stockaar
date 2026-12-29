"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, Check, Play, RotateCcw, Volume2, X } from "lucide-react";
import { Film } from "@/components/film/Film";
import { prime, setVoice, useVoiceChoice } from "@/components/film/voice";
import { storyOf, watched } from "@/components/film/story-client";
import { ShareLink } from "@/components/ShareLink";
import { StockLogo } from "@/components/StockLogo";
import type { Billing } from "@/lib/twelve";
import { cn } from "@/lib/utils";

/**
 * Today's stories one after another. On a phone they open over the whole screen, beside the list on
 * a wider one. They run on by themselves to the last, and there it ends: nothing is added to keep
 * anyone watching.
 */
export function Feed({ list, asked }: { list: Billing[]; /** A link named the first company. */ asked: boolean }) {
  const [at, setAt] = useState(0), [seen, setSeen] = useState<string[]>([]), [over, setOver] = useState(false), [inView, setInView] = useState(true);
  // Null until the screen has been measured. A phone keeps the player closed until it is asked for.
  const [wide, setWide] = useState<boolean | null>(null), [open, setOpen] = useState(false);
  const stage = useRef<HTMLDivElement>(null), box = useRef<HTMLDialogElement>(null), now = list[at], next = list[at + 1], left = list.filter((b) => !seen.includes(b.symbol)).length;

  useEffect(() => {
    const ids = watched(), screen = window.matchMedia("(min-width: 1024px)"), look = () => setWide(screen.matches);
    setSeen(ids); look();
    // Someone coming back carries on where they stopped.
    if (!asked) { const i = list.findIndex((b) => !ids.includes(b.symbol)); if (i > 0) setAt(i); else if (i < 0) setOver(true); }
    else if (!screen.matches) setOpen(true);
    screen.addEventListener("change", look);
    return () => screen.removeEventListener("change", look);
  }, [asked, list]);
  useEffect(() => { const d = box.current; if (!d) return; if (open && wide === false) { if (!d.open) { d.showModal(); d.focus(); } } else if (d.open) d.close(); }, [open, wide]);
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const look = new IntersectionObserver(([e]) => setInView(e.intersectionRatio > 0.45), { threshold: [0, 0.45, 0.9] });
    look.observe(el);
    return () => look.disconnect();
  }, []);

  const show = (i: number) => {
    setOver(false); setAt(i); setOpen(true);
    window.history.replaceState(window.history.state, "", `/watch?s=${encodeURIComponent(list[i].symbol)}`);
  };
  const choice = useVoiceChoice(), pick = (i: number) => { if (choice === "on") prime(); show(i); };
  const begin = (voice: boolean) => { if (voice) prime(); setVoice(voice); show(over || !left ? 0 : Math.max(0, list.findIndex((b) => !seen.includes(b.symbol)))); };
  const shut = () => { setOpen(false); setSeen(watched()); };
  const ended = useCallback(() => { setSeen(watched()); if (next) void storyOf(next.symbol); }, [next]);

  const player = (phone: boolean) => over ? <TheEnd list={list} again={() => show(0)} shut={phone ? shut : undefined} /> : (
    <Film symbol={now.symbol} name={now.name} work={now.work} why={now.why || undefined} active={phone ? open : inView} className="flex-1" flow tapped={phone} onEnd={ended} onBack={at > 0 ? () => show(at - 1) : undefined} onAway={phone ? shut : undefined} onDown={phone ? shut : undefined}
      corner={<><span className="shrink-0 text-sm tabular-nums t-muted">{at + 1} of {list.length}</span>{phone && <button type="button" onClick={shut} aria-label="Close" className="-mr-2 rounded-full p-3 t-muted"><X className="h-5 w-5" /></button>}</>}
      next={next ? { label: `Next: ${next.name}`, go: () => show(at + 1) } : { label: "Finish", go: () => { setOver(true); setSeen(watched()); } }} />
  );
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,500px)_minmax(0,1fr)] lg:gap-10">
      <div ref={stage} className="min-w-0 max-lg:hidden">
        <section aria-label={over ? "The end of today's stories" : `The story of ${now.name}`} className="card flex h-[clamp(500px,calc(100dvh-13.5rem),680px)] flex-col p-6">{wide && player(false)}</section>
      </div>
      <div className="min-w-0">
        <div className="mb-4 flex flex-wrap items-center gap-2 lg:hidden">
          <button type="button" onClick={() => begin(true)} className="btn-brand !min-h-12 flex-1"><Volume2 className="h-4 w-4" />Play with voice</button>
          <button type="button" onClick={() => begin(false)} className="btn-ghost !min-h-12 flex-1"><Play className="h-4 w-4" />Play silently</button>
        </div>
        <ol className="card divide-y divide-hairline px-2 py-1">
          {list.map((b, i) => {
            const on = !!wide && !over && i === at, done = seen.includes(b.symbol);
            return (
              <li key={b.symbol} className="tile-in" style={{ ["--i" as string]: i }}>
                <button type="button" onClick={() => pick(i)} aria-current={on} aria-label={`${b.name}. ${b.why || b.work}`} className={cn("flex w-full items-center gap-3 rounded-md px-2 py-2.5 text-left hover:bg-bg-2 lg:py-2", on && "bg-bg-2")}>
                  <Ring symbol={b.symbol} seen={done} on={on} small />
                  <span className="min-w-0 flex-1 leading-tight"><span className="block truncate text-sm font-medium">{b.name}</span><span className="block truncate text-xs t-muted">{b.why || b.work}</span></span>
                  {done ? <Check aria-label="Watched" className="h-4 w-4 shrink-0 t-muted" /> : <Play aria-hidden className="h-4 w-4 shrink-0 t-muted lg:hidden" />}
                </button>
              </li>
            );
          })}
        </ol>
      </div>
      <dialog ref={box} tabIndex={-1} aria-label={over ? "The end of today's stories" : `The story of ${now.name}`} onClose={shut} className="m-0 h-dvh max-h-none w-full max-w-none bg-card p-0 text-fg outline-none">
        {open && wide === false && (
          <div className="sheet-in mx-auto flex h-full max-w-xl flex-col px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))]">
            {player(true)}
            <p className="mt-2 text-center text-xs t-muted">For informational purposes only. Not investment advice.</p>
          </div>
        )}
      </dialog>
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

function TheEnd({ list, again, shut }: { list: Billing[]; again: () => void; /** Closes the full screen. */ shut?: () => void }) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-start justify-between gap-3"><h2 className="text-2xl font-semibold leading-tight tracking-tight">That was today&rsquo;s twelve</h2>{shut && <button type="button" onClick={shut} aria-label="Close" className="-mr-2 -mt-2 rounded-full p-3 t-muted"><X className="h-5 w-5" /></button>}</div>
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
        <ShareLink title="Twelve companies from today, under a minute each" />
        <Link href="/stocks" className="btn-brand !min-h-11 min-w-0 flex-1">Find another<ArrowRight className="h-4 w-4" /></Link>
      </div>
    </div>
  );
}
