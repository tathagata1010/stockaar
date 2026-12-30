"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import { ArrowRight, Send } from "lucide-react";
import { Words } from "@/components/anim/DotStage";
import { Roll } from "@/components/anim/Roll";
import { still } from "@/components/anim/canvas";
import { useRockets, useShow } from "@/components/newyear/useShow";
import { Segmented } from "@/components/ui/ViewPanel";
import type { Look } from "@/lib/dots";
import { asYear, marketDays, tellDay } from "@/lib/new-year";
import type { YearTurn as Turn } from "@/lib/new-year-data";
import { clockOf, indianDate } from "@/lib/sky";
import { cn } from "@/lib/utils";

const WRITE = 1700, READ = 2100;
const dateOf = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "long", timeZone: "UTC" });

/**
 * The old year in dots, one for each market day, which go up as fireworks and land as the new one.
 * It plays once when it is reached. A tap on the old year names the day; on the new one it lights
 * the sky. Whoever has it open at midnight in India sees the year turn.
 */
export function YearTurn({ turn, wish, film = true, className, children }: {
  turn: Turn;
  /** Shown as a greeting on a page of its own: who it is from, or "" when nobody says. */
  wish?: string;
  /** With a way to the film of the year. */
  film?: boolean;
  className?: string;
  /** Under the picture, in place of the usual buttons. */
  children?: ReactNode;
}) {
  const greeting = wish !== undefined, { year, done, left, ahead, known } = turn, next = year + 1, midnight = Date.UTC(next, 0, 1) - 5.5 * 3_600_000, hasOld = done.length > 100;
  const root = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null), timer = useRef(0);
  const [face, setFace] = useState<"old" | "new" | null>(null), [seen, setSeen] = useState(false), [now, setNow] = useState<number | null>(null), [day, setDay] = useState<number | null>(null), [taps, setTaps] = useState(0);
  const over = now !== null && now >= midnight;
  // The dot in the colour of "here" is the market day that is on, or the next one.
  const here = useMemo(() => { const all = marketDays(next), today = now === null ? "" : indianDate(now), i = all ? Math.max(0, all.findIndex((d) => d >= today)) : 0; return { i, day: all?.[i] ?? null, isToday: all?.[i] === today }; }, [next, now === null ? "" : indianDate(now)]); // eslint-disable-line react-hooks/exhaustive-deps

  const looksOf = useCallback((f: "old" | "new" | null, w: number, h: number): Look[] => {
    const at = { sky: 0.36, foot: 30, most: greeting ? 260 : 190 };
    if (f === "old") return asYear(String(year), done.length + left, w, h, (i) => (i >= done.length ? "soft" : done[i][1] >= 0 ? "up" : "down"), at);
    return f === "new" ? asYear(String(next), ahead, w, h, (i) => (i === here.i ? "mark" : "fg"), at).map((l, i) => (i === here.i ? { ...l, r: l.r * 1.45 } : l)) : [];
  }, [year, next, done, left, ahead, here.i, greeting]);
  const { show, size } = useShow(canvas, (w, h) => looksOf(face, w, h));

  // The clock runs by the second only until midnight, and only in sight.
  useEffect(() => {
    setNow(Date.now());
    if (!seen || over) return;
    const t = setInterval(() => { if (document.visibilityState === "visible") setNow(Date.now()); }, 1000);
    return () => clearInterval(t);
  }, [seen, over]);
  useEffect(() => {
    const eye = new IntersectionObserver(([e]) => setSeen(e.intersectionRatio > 0.35), { threshold: [0, 0.35, 0.7] });
    eye.observe(root.current!);
    return () => eye.disconnect();
  }, []);

  const go = useCallback((to: "old" | "new", then = false) => {
    const s = show.current;
    if (!s || !size) return;
    window.clearTimeout(timer.current);
    setDay(null); setFace(to);
    if (to === "new") { s.turn(looksOf("new", size.w, size.h)); return; }
    const ms = s.write(looksOf("old", size.w, size.h), WRITE);
    if (then) timer.current = window.setTimeout(() => go("new"), ms + READ);
  }, [show, size, looksOf]);
  const begun = useRef(false);
  useEffect(() => {
    if (!seen || !size || now === null || begun.current) return;
    begun.current = true;
    // A greeting is about the new year, so it does not start with the old one.
    if (still() || greeting || !hasOld) go("new"); else go("old", true);
  }, [seen, size, now, greeting, hasOld, go]);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  // Midnight.
  const was = useRef<boolean | null>(null);
  useEffect(() => { if (now === null) return; if (was.current === false && over) { go("new"); setTaps((n) => n + 1); } was.current = over; }, [now, over, go]);
  useEffect(() => { const s = show.current; if (!s) return; s.alive = seen && face === "new"; if (seen) s.wake(); else s.stop(); }, [seen, face, show, size]);
  useRockets(show, seen && face === "new", taps, greeting ? 0.42 : 0.32, greeting ? 60_000 : 30_000, greeting ? 0.55 : 1);

  const spot = (e: { clientX: number; clientY: number }) => { const b = canvas.current!.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top] as const; };
  const tap = (e: MouseEvent) => {
    const s = show.current;
    if (!s || !size) return;
    // From a keyboard there is no place to go by.
    const [x, y] = e.detail ? spot(e) : [size.w * (0.2 + Math.random() * 0.6), size.h * 0.3];
    if (face === "old") { setDay(s.pick(x, y, 14)); return; }
    s.push(x, y); s.fire(x, y, greeting ? 1.15 : 0.95, true); setTaps((n) => n + 1);
  };
  const hover = (e: PointerEvent) => { if (face === "old" && e.pointerType === "mouse") { const [x, y] = spot(e); setDay(show.current?.pick(x, y, 5) ?? null); } };

  const old = face === "old", rose = done.filter(([, m]) => m > 0).length, picked = old && day !== null ? done[day] : null;
  const head = old ? `${year}, one dot a market day` : greeting || over ? "Happy New Year" : `${next} is almost here`;
  const line = old
    ? picked ? tellDay(picked) : day !== null && old ? "Still to come." : `The Nifty rose on ${rose} of ${done.length} days${left ? `, with ${left} still to come` : ""}. ${hasOld ? "Tap a dot for its day." : ""}`
    : `${ahead} market days${known ? "" : " or so"}, one dot each. ${here.day ? (here.isToday ? "The marigold one is today." : `The marigold one is the ${here.i ? "next" : "first"}, on ${dateOf(here.day)}.`) : ""}`;
  return (
    <section ref={root} aria-label={`From ${year} to ${next}`} className={cn("card overflow-hidden", greeting ? "flex flex-col p-4 sm:p-6" : "p-4 sm:p-6 lg:grid lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:gap-x-10", className)}>
      <div className={cn(greeting ? "text-center" : "lg:col-start-2 lg:self-end")}>
        {greeting ? (
          <>
            <h1 className="text-[clamp(1.75rem,8vw,2.75rem)] font-semibold leading-tight tracking-tight"><Words text={`Happy New Year ${next}`} /></h1>
            <p className="arrive mt-1 min-h-6 text-lg t-mid" style={{ animationDelay: "500ms" }}>{wish ? <>from <span className="font-semibold text-fg">{wish}</span></> : "from everyone at Bazaardots"}</p>
          </>
        ) : (
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 aria-live="polite" className="t-h2 min-h-7"><Words text={face ? head : `${year} turns into ${next}`} /></h2>
              <p className="sky-clock min-h-[1.375rem]" role="timer">{now !== null && (over ? <span className="t-mid">Since midnight in India</span> : <><span className="t-mid">{next} in</span>{clockOf(midnight - now).map((x) => <span key={x.unit}><Roll value={-Number(x.n)} text={x.n} className="n" /><small>{x.unit}</small></span>)}</>)}</p>
            </div>
            {hasOld && <Segmented label="Which year" className="shrink-0" options={[{ id: "old", label: year }, { id: "new", label: next }]} value={face ?? "old"} onChange={(id) => go(id as "old" | "new")} />}
          </div>
        )}
      </div>
      <button type="button" onClick={tap} onPointerMove={hover} onPointerLeave={(e) => { if (e.pointerType === "mouse") setDay(null); }} aria-label={old ? `${year} in dots: the Nifty rose on ${rose} of ${done.length} market days` : "Set off a firework"}
        className={cn("relative block w-full touch-manipulation select-none rounded-lg [-webkit-tap-highlight-color:transparent]", greeting ? "min-h-[240px] flex-1" : "h-[196px] sm:h-[250px] lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:h-[270px]")}>
        <canvas ref={canvas} aria-hidden className="absolute inset-0 h-full w-full" />
        {face === "new" && !taps && <span aria-hidden className="arrive absolute inset-x-0 bottom-0 text-center text-xs t-muted" style={{ animationDelay: "4600ms" }}>Tap anywhere to light the sky</span>}
      </button>
      <div className={cn(greeting ? "mt-3" : "mt-3 lg:col-start-2 lg:self-start")}>
        <p className={cn("min-h-[2.6rem] text-sm leading-snug t-mid", greeting && "text-center")}>{line}</p>
        {children ?? (
          <div className="mt-3 flex gap-2">
            {film && <Link href={`/${year}`} className="btn-brand !min-h-11 min-w-0 flex-1"><span className="truncate"><span className="sm:hidden">Watch {year}</span><span className="max-sm:hidden">{year} in one minute</span></span><ArrowRight aria-hidden className="h-4 w-4 shrink-0" /></Link>}
            <Link href="/wish" className={cn(film ? "btn-ghost" : "btn-brand flex-1", "!min-h-11 shrink-0")}><Send aria-hidden className="h-4 w-4" /> Send a wish</Link>
          </div>
        )}
      </div>
    </section>
  );
}
