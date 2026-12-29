"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Sparkles, X, type LucideIcon } from "lucide-react";
import { DeskRows } from "@/components/desk/DeskRows";
import { LOOKS } from "@/components/desk/looks";
import { lastDesk, today, useDesk } from "@/components/desk/useDesk";
import { useLearntOnce } from "@/components/learner/store";
import type { DeskCard } from "@/lib/desk";
import { sinceLast } from "@/lib/desk-since";
import { useSwipe } from "@/lib/hooks/useSwipe";
import { FEATURES, type FeatureId } from "@/lib/journeys";
import { ordered } from "@/lib/learner";
import { cn } from "@/lib/utils";

const SEEN = "stockaar:daily:v1";
const ORDER: { id: FeatureId; name: string }[] = [
  { id: "watch", name: "Stories" }, { id: "dots", name: "Connect" }, { id: "play", name: "Riddle" }, { id: "market", name: "Today" }, { id: "flows", name: "Who buys" }, { id: "world", name: "World" }, { id: "rotation", name: "Sectors" }, { id: "scans", name: "Lists" }, { id: "volume", name: "Big volume" },
  { id: "results", name: "Results" }, { id: "concalls", name: "Calls" }, { id: "materials", name: "Oil and gold" }, { id: "mood", name: "Mood" },
];
const NEW: DeskCard = {
  says: "What we added lately.",
  rows: [
    { label: "Today's cards", note: "Eight quick guesses that learn what you like", href: "/today" },
    { label: "Every mutual fund", note: "What a SIP in it really made, and what it charges", href: "/funds" },
    { label: "Calculators for every money question", note: "SIP, EMI, income tax, PPF, retirement and more", href: "/calculators" },
    { label: "Made for you", note: "What the companies you open share, and others like them", href: "/you" },
    { label: "Your portfolio", note: "Your real return against the Nifty, from your broker's file", href: "/tools/portfolio" },
    { label: "Famous investors' rules", note: "Buffett, Graham, Lynch and O'Neil, on today's figures", href: "/scans#g-Investors" },
    { label: "Connect the dots", note: "Find the way from one company to another", href: "/dots" },
    { label: "Guess the company", note: "One a day, hidden behind its own figures", href: "/play" },
    { label: "Who is buying", note: "Foreign funds against everyone else, over a year", href: "/flows" },
    { label: "2026 in one minute", note: "A hundred dots tell the market's year", href: "/2026" },
  ],
};

type Story = { id: string; name: string; icon: LucideIcon; tint: string; href?: string; open?: string; card: DeskCard };

/** The day in a few short cards, opened from a row of circles. A circle keeps its ring until it has been read today. */
export function DailyRow({ regulars = false, className }: { /** Beside the picture on the home page: two rows of circles, and only for people who have been here before. */ regulars?: boolean; className?: string }) {
  const desk = useDesk(regulars);
  const [seen, setSeen] = useState<string[]>([]);
  const [at, setAt] = useState<number | null>(null);
  const box = useRef<HTMLDialogElement>(null), learnt = useLearntOnce();
  // Those this person reads at this time of day come first.
  const order = useMemo(() => { const ids = learnt ? ordered(ORDER.map((o) => o.id), learnt, Date.now(), "row") : ORDER.map((o) => o.id); return ids.map((id) => ORDER.find((o) => o.id === id)!); }, [learnt]);

  useEffect(() => {
    try { const s = JSON.parse(localStorage.getItem(SEEN) ?? "null"); if (s?.day === today() && Array.isArray(s.ids)) setSeen(s.ids); } catch { /* nothing kept */ }
  }, []);

  const stories: Story[] = desk ? [
    ...order.filter((o) => desk[o.id]?.rows.length).map((o) => ({ ...o, icon: LOOKS[o.id].icon, tint: LOOKS[o.id].tint, href: FEATURES.find((f) => f.id === o.id)!.href, open: LOOKS[o.id].name.toLowerCase(), card: { ...desk[o.id]!, rows: sinceLast(o.id, desk[o.id]!.rows, lastDesk()) } })),
    { id: "new", name: "What's new", icon: Sparkles, tint: "--t-plum", card: NEW },
  ] : [];

  function show(i: number) {
    setAt(i);
    if (!box.current?.open) box.current?.showModal();
    const ids = [...new Set([...seen, stories[i].id])];
    setSeen(ids);
    try { localStorage.setItem(SEEN, JSON.stringify({ day: today(), ids })); } catch { /* storage is off */ }
  }
  const shut = () => box.current?.close();
  const story = at === null ? null : stories[at];

  const step = (by: number) => { if (at === null) return; if (at + by >= stories.length) shut(); else if (at + by >= 0) show(at + by); };
  const swipe = useSwipe((way) => (way === "down" ? shut() : step(way === "left" ? 1 : -1)));

  if (desk === null) return null;
  return (
    <section aria-label="Today in short" className={className}>
      <ul className={cn("-mx-4 flex gap-4 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:gap-6 sm:px-0", regulars && "lg:grid lg:max-w-xl lg:grid-cols-7 lg:gap-x-0 lg:gap-y-4 lg:[&>li]:justify-self-center")}>
        {desk === undefined ? Array.from({ length: 10 }, (_, i) => <li key={i} className="flex w-[68px] shrink-0 flex-col items-center gap-1.5"><span className="h-[60px] w-[60px] rounded-full shimmer" /><span className="h-4 w-12 rounded shimmer" /></li>)
          : stories.map((s, i) => (
            <li key={s.id} className="shrink-0">
              <button type="button" onClick={() => show(i)} className="flex w-[68px] flex-col items-center gap-1.5" style={{ ["--tint" as string]: `var(${s.tint})` }}>
                <span className={cn("rounded-full border-2 p-[3px]", seen.includes(s.id) ? "border-border" : "border-mark")}><span aria-hidden className="icon-tile !h-[50px] !w-[50px] !rounded-full"><s.icon className="h-5 w-5" /></span></span>
                <span className="whitespace-nowrap text-xs t-mid">{s.name}</span>
                {!seen.includes(s.id) && <span className="sr-only">, not read today</span>}
              </button>
            </li>
          ))}
      </ul>
      <dialog
        ref={box}
        aria-label={story?.name}
        onClose={() => setAt(null)}
        onClick={(e) => { if (e.target === e.currentTarget) shut(); }}
        onKeyDown={(e) => { if (e.key === "ArrowRight" && at !== null && at < stories.length - 1) step(1); if (e.key === "ArrowLeft") step(-1); }}
        {...swipe}
        className="m-0 h-dvh max-h-none w-full max-w-none bg-card p-0 text-fg backdrop:bg-black/50 sm:m-auto sm:h-[620px] sm:w-[420px] sm:rounded-2xl"
      >
        {story && at !== null && (
          <div key={story.id} className="sheet-in flex h-full flex-col p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]" style={{ ["--tint" as string]: `var(${story.tint})` }}>
            <div aria-hidden className="flex gap-1">{stories.map((s, i) => <span key={s.id} className={cn("h-1 flex-1 rounded-full", i <= at ? "bg-mark" : "bg-bg-2")} />)}</div>
            <div className="mt-4 flex items-center gap-3">
              <span aria-hidden className="icon-tile"><story.icon className="h-5 w-5" /></span>
              <h2 className="flex-1 t-h3">{story.name}</h2>
              <button type="button" onClick={shut} aria-label="Close" className="rounded-full p-2 t-muted hover:bg-bg-2 hover:text-fg"><X className="h-5 w-5" /></button>
            </div>
            <p className="mt-5 text-xl font-semibold leading-snug">{story.card.says}</p>
            <div data-scrolls className="mt-3 min-h-0 flex-1 overflow-y-auto overscroll-contain"><DeskRows rows={story.card.rows.slice(0, 5)} onGo={shut} /></div>
            <div className="flex items-center gap-2 pt-4">
              <button type="button" disabled={at === 0} onClick={() => step(-1)} aria-label="Previous" className="btn-ghost !min-h-11 !px-3 disabled:opacity-40"><ArrowLeft className="h-4 w-4" /></button>
              {story.href && <Link href={story.href} onClick={shut} className="btn-ghost !min-h-11 min-w-0 flex-1">Open {story.open}</Link>}
              <button type="button" onClick={() => step(1)} className="btn-brand !min-h-11 min-w-0 flex-1">{at < stories.length - 1 ? <>Next<ArrowRight className="h-4 w-4" /></> : "Done"}</button>
            </div>
          </div>
        )}
      </dialog>
    </section>
  );
}
