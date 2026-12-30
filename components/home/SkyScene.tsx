"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { ArrowRight, Play, Square } from "lucide-react";
import { useBreadth } from "@/components/anim/Live";
import { Roll } from "@/components/anim/Roll";
import { still } from "@/components/anim/canvas";
import { StockLogo } from "@/components/StockLogo";
import { useIndexTick, usePulse } from "@/lib/live";
import { clockOf, flightOf, headlineOf, heightAt, indianDate, lineOf, litMoon, moonAge, skyAt, spread, stepOf, STEPS, timeOf, tonePlayed, whyOf, type DayLine, type SkyNow } from "@/lib/sky";
import { seasonAt } from "@/lib/new-year";
import type { SkyData } from "@/lib/sky-data";
import { cn, formatPct } from "@/lib/utils";

const SkyShow = dynamic(() => import("@/components/newyear/SkyShow"), { ssr: false });
/** The ground, in the picture's own pixels: yesterday's close lies LEVEL below the top of the box, and the day's largest move is HILL high. */
const BOX = 98, LEVEL = 36, HILL = 30;
/** How long it takes to come up, and to play a whole day again. */
const RISE = 1700, REPLAY = 5200;
/** A gust: the kites, stars and clouds move for this long, then rest until there is something new. */
const GUST = 34_000, PLAYED = "stockaar:sky:v1";
const level = (v: number) => v.toLocaleString("en-IN", { maximumFractionDigits: 0 });
const ease = (t: number) => 1 - (1 - t) ** 3;

/** Where each price stands on the ground. A finished day is carried on to its last minute. */
function hillsOf(line: DayLine, rest: boolean) {
  const far = Math.max(line.before * 0.005, ...line.at.map((x) => Math.abs(x.p - line.before))), y = (p: number) => LEVEL - ((p - line.before) / far) * HILL;
  const at = line.at.map((x) => ({ x: (x.step / STEPS) * 100, y: y(x.p), ...x })), last = at.at(-1)!, end = rest ? 100 : last.x;
  const top = `M${at[0].x} ${LEVEL}L${at.map((d) => `${d.x.toFixed(2)} ${d.y.toFixed(1)}`).join("L")}${rest ? `L${end} ${last.y.toFixed(1)}` : ""}`;
  return { at, top, area: `${top}L${end} ${BOX}L${at[0].x} ${BOX}Z` };
}
const ARC = `M0 100L${Array.from({ length: 40 }, (_, i) => `${((i + 1) / 40) * 100} ${(100 - heightAt((i + 1) / 40) * 100).toFixed(2)}`).join("L")}`;
/** Stars in three sets that twinkle in turn: across and down in percent, and how large. */
const STARS = [[[6, 60, 2], [62, 9, 2], [47, 52, 3], [66, 14, 2], [79, 61, 2], [93, 26, 3], [58, 71, 2]], [[13, 71, 2], [42, 46, 2], [70, 24, 2], [71, 42, 3], [88, 8, 2], [97, 54, 2]], [[3, 34, 3], [24, 49, 2], [36, 58, 2], [62, 33, 2], [84, 36, 2], [75, 5, 3], [35, 66, 2]]];

type Frame = { ground: number; sun: number | null; moon: number | null; tone: string; told: number | null };

/**
 * The market's day as a sky, under one line that says what happened. The sun is up while the market is
 * open and the moon while it is shut, the ground is the Nifty's own line, and each kite is a company: the
 * higher it flies, the more it rose, and a tap says what is known about its move. Dragging along the
 * ground, or the button, goes back through the day.
 */
export function SkyScene({ data, children, note }: { data: SkyData; /** The small heading above the line. */ children: ReactNode; note?: ReactNode }) {
  const root = useRef<HTMLElement>(null), sun = useRef<HTMLSpanElement>(null), moon = useRef<HTMLSpanElement>(null), hills = useRef<HTMLDivElement>(null), tip = useRef<HTMLSpanElement>(null), tag = useRef<HTMLParagraphElement>(null), hand = useRef<HTMLDivElement>(null);
  const [now, setNow] = useState<number | null>(null), [seen, setSeen] = useState(false), [playing, setPlaying] = useState(false), [flight, setFlight] = useState(0), [gust, setGust] = useState(0), [wide, setWide] = useState(0), [chosen, setChosen] = useState<string | null>(null);
  const raf = useRef(0), blown = useRef(0), held = useRef(false), told = useRef<number | null>(null);
  const sky: SkyNow | null = useMemo(() => (now === null ? null : skyAt(now)), [now]);
  const pulse = usePulse(), tick = useIndexTick("nifty-50"), { up, down } = useBreadth(data.up, data.down);
  const line = useDayLine(data.line, now, !!sky?.open, tick?.[0] ?? null, pulse?.at ?? null), drawn = !!line && (!sky?.open || line.day === indianDate(now!)), ground = useMemo(() => (drawn ? hillsOf(line!, !sky?.open) : null), [drawn, line, sky?.open]);
  const last = line?.at.at(-1)?.p, price = tick?.[0] ?? data.level ?? last ?? null, move = tick?.[1] ?? data.move ?? (last ? (last / line!.before - 1) * 100 : null);

  // The clock, and whether anyone is looking.
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => { if (document.visibilityState === "visible") setNow(Date.now()); }, 20_000), back = () => { if (document.visibilityState === "visible") setNow(Date.now()); };
    document.addEventListener("visibilitychange", back);
    const eye = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.2 });
    const room = new ResizeObserver(([e]) => setWide(Math.round(e.contentRect.width)));
    if (root.current) { eye.observe(root.current); room.observe(root.current); }
    return () => { room.disconnect(); clearInterval(t); document.removeEventListener("visibilitychange", back); eye.disconnect(); };
  }, []);

  /** Puts everything that moves where it belongs. It changes sixty times a second while a day plays, so React is left out of it. */
  const paint = useCallback((f: Frame) => {
    const stand = (el: HTMLElement | null, at: number | null) => { if (!el) return; el.style.opacity = at === null ? "0" : "1"; if (at !== null) { el.style.left = `${at * 100}%`; el.style.bottom = `${heightAt(at) * 100}%`; } };
    stand(sun.current, f.sun); stand(moon.current, f.moon);
    if (root.current) root.current.dataset.tone = f.tone;
    if (!ground || !hills.current) return;
    const end = ground.at.at(-1)!, all = f.ground * STEPS >= end.step;
    hills.current.style.clipPath = `inset(-20px ${all ? -40 : 100 - f.ground * 100}% 0 -2px)`;
    const here = all ? end : ground.at.findLast((x) => x.step <= f.ground * STEPS) ?? ground.at[0];
    hills.current.dataset.way = here.p >= line!.before ? "up" : "down";
    if (tip.current) { tip.current.style.left = `${here.x}%`; tip.current.style.top = `${here.y}px`; tip.current.style.opacity = f.told !== null || !all ? "1" : ""; }
    // The words on the ground tell that moment instead of now.
    root.current!.toggleAttribute("data-told", f.told !== null);
    if (tag.current && f.told !== null) {
      const by = formatPct((here.p / line!.before - 1) * 100), said = [timeOf(here.step), level(here.p), by];
      said.forEach((x, i) => { tag.current!.children[i].textContent = x; });
      hand.current?.setAttribute("aria-valuenow", String(Math.round(here.step))); hand.current?.setAttribute("aria-valuetext", `${said[0]}, Nifty ${said[1]}, ${by}`);
    }
  }, [ground, line]);
  /** How it stands now. */
  const rest = useCallback((): Frame | null => sky && { ground: sky.open ? sky.sun! : 1, sun: sky.sun, moon: sky.moon, tone: sky.tone, told: null }, [sky]);
  const settle = useCallback(() => { cancelAnimationFrame(raf.current); raf.current = 0; told.current = null; const r = rest(); if (r) paint(r); setPlaying(false); }, [rest, paint]);
  const breeze = useCallback(() => { if (Date.now() - blown.current > GUST) { blown.current = Date.now(); setGust((g) => g + 1); } }, []);

  // Kept outside the running animation, so that a new minute or a new price does not start it again.
  const live = useRef({ rest, paint, settle, end: 1 });
  live.current = { rest, paint, settle, end: sky?.open ? sky.sun! : 1 };
  const run = useCallback((ms: number, frame: (at: number) => Frame) => {
    cancelAnimationFrame(raf.current);
    const from = performance.now();
    const step = (t: number) => { const at = Math.min(1, Math.max(0, (t - from) / ms)); if (at >= 1) { live.current.settle(); return; } live.current.paint(frame(at)); raf.current = requestAnimationFrame(step); };
    raf.current = requestAnimationFrame(step);
  }, []);
  const replay = useCallback(() => {
    if (raf.current && playing) { settle(); return; }
    setPlaying(true); setFlight((f) => f + 1); blown.current = Date.now(); setGust((g) => g + 1);
    const { end } = live.current;
    run(Math.max(1800, REPLAY * end), (at) => ({ ground: at * end, sun: at * end, moon: null, tone: tonePlayed(at * end), told: at * end }));
  }, [playing, run, settle]);

  // The first time it is seen it comes up. The first time that day, a finished day is played through.
  const ready = !!sky && seen, begun = useRef(false);
  useEffect(() => {
    if (!ready || begun.current) return;
    begun.current = true;
    const r = live.current.rest()!;
    root.current!.dataset.ready = "";
    setFlight(1); breeze();
    if (still()) { live.current.paint(r); return; }
    let first = false;
    try { const today = indianDate(Date.now()); first = localStorage.getItem(PLAYED) !== today; localStorage.setItem(PLAYED, today); } catch { /* storage is off */ }
    if (first && r.moon !== null && line) { setPlaying(true); run(REPLAY, (at) => ({ ground: at, sun: at, moon: null, tone: tonePlayed(at), told: at })); return; }
    run(RISE, (at) => { const e = ease(at); return { ...r, ground: r.ground * e, sun: r.sun !== null && r.sun > 0 && r.moon === null ? r.sun * e : r.sun, moon: r.moon !== null ? r.moon * e : null }; });
  }, [ready, run, breeze, line]);
  // Time passes, and prices arrive.
  useEffect(() => { if (begun.current && !raf.current && told.current === null) { const r = rest(); if (r) paint(r); } }, [rest, paint]);
  useEffect(() => { if (seen && begun.current) breeze(); }, [seen, pulse, breeze]);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  /** Goes back to one moment of the day, 0 to 1. */
  const go = (at: number) => {
    if (!ground || !sky) return;
    cancelAnimationFrame(raf.current); raf.current = 0; if (playing) setPlaying(false);
    const p = Math.max(ground.at[0].step / STEPS, Math.min(ground.at.at(-1)!.step / STEPS, at));
    told.current = p;
    paint({ ground: p, sun: p, moon: null, tone: tonePlayed(p), told: p });
  };
  const point = (e: PointerEvent<HTMLDivElement>) => { const b = e.currentTarget.getBoundingClientRect(); go((e.clientX - b.left) / b.width); };
  const keys = (e: KeyboardEvent) => {
    const at = told.current ?? live.current.end, to = { ArrowLeft: at - 1 / STEPS, ArrowDown: at - 1 / STEPS, ArrowRight: at + 1 / STEPS, ArrowUp: at + 1 / STEPS, PageDown: at - 0.1, PageUp: at + 0.1, Home: 0, End: 1 }[e.key];
    if (to !== undefined) { e.preventDefault(); go(to + 1e-6); } else if (e.key === "Escape") settle();
  };

  const kites = data.kites.map((k) => ({ ...k, m: pulse?.stocks[k.s]?.[1] ?? k.m })).sort((a, b) => a.m - b.m), high = flightOf(kites.map((k) => k.m)), age = moonAge(now ?? 0);
  // Where the kites hang and where the sun or moon is, as globals.css lays them out. With little room the highest kite has the headline on its left, so it never goes that way.
  const big = wide >= 860, shown = big ? kites.map((_, i) => i) : [0, 3, 4], left = big ? 368 : 0, span = wide - left, body = sky?.sun ?? sky?.moon ?? null, bodyX = body === null || heightAt(body) < 0.15 ? null : (big ? 384 : 18) + body * (wide - (big ? 402 : 36));
  const spots = shown.map((_, n) => left + (span * (n + 0.5)) / shown.length), hung = spread(spots.map((x, n) => ({ x, half: Math.max(26, (kites[shown[n]]?.n.length ?? 0) * 3.3), from: !big && n === 2 ? x : left + 40 })), bodyX, wide);
  const aside = (i: number) => { const n = shown.indexOf(i); return n < 0 || !wide ? 0 : hung[n] - spots[n]; };
  // The one told below: the one that was tapped, or else the largest move.
  const first = kites[0], top = kites.at(-1), about = kites.find((k) => k.s === chosen) ?? (first && top ? (Math.abs(first.m) > Math.abs(top.m) ? first : top) : null);
  // Until the clock is read it is told as of when the page was made, so that the words do not change while it loads.
  const t = now ?? data.at, open = sky?.open ?? data.open, says = headlineOf(open && line?.day !== indianDate(t) ? null : line, t, move, up, down, open);
  const moved = (k: (typeof kites)[number]) => `${k.n} ${k.m >= 0 ? "rose" : "fell"} ${Math.abs(k.m).toFixed(2)}%${(k === top && k.m > 0) || (k === first && k.m < 0) ? ", the most in the Nifty 50" : ""}`;
  return (
    <section ref={root} data-nosnippet aria-label="The market's day" className="sky" data-gust={gust ? gust % 2 : undefined} data-away={seen ? undefined : ""}>
      <div className="sky-view">
        <div aria-hidden className="sky-stars">{STARS.map((set, i) => <span key={i}>{set.map(([x, y, d]) => <i key={x} style={{ left: `${x}%`, top: `${y}%`, width: d, height: d }} />)}</span>)}</div>
        <div aria-hidden className="sky-clouds">{[0, 1].map((i) => <svg key={i} viewBox="0 -8 96 38"><path d="M14 29a12 12 0 0 1 3-23.500A18 18 0 0 1 50 9a13 13 0 0 1 21 3 9 9 0 0 1 12 17Z" /></svg>)}</div>
        {now !== null && (sky?.tone === "night" || sky?.tone === "dusk") && seasonAt(now) && <SkyShow on={seen} gust={gust} />}
        <div aria-hidden className="sky-way">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d={ARC} vectorEffect="non-scaling-stroke" /></svg>
          <span ref={moon} className="sky-moon">{now !== null && <svg viewBox="-20 -20 40 40"><circle r={17} className="dark" /><g transform="rotate(-18)"><path d={litMoon(age, 17)} /><g className="marks"><circle cx={-5} cy={-6} r={3.2} /><circle cx={5} cy={4} r={4.200} /><circle cx={-6} cy={7} r={2} /></g></g></svg>}</span>
          <span ref={sun} className="sky-sun">{pulse && <i key={pulse.at} className="beat" />}</span>
        </div>
        <div className="sky-words">
          <div className="sky-hi">{children}</div>
          <p className="sr-only">{sky?.says}</p>
          <Clock sky={sky} on={seen} done={() => setNow(Date.now())} />
          <p className="sky-say">{says}</p>
        </div>
        {flight > 0 && (
          <ul key={flight} className="sky-air" aria-label="The biggest moves in the Nifty 50">
            {kites.map((k, i) => (
              <li key={k.s} className="kite" data-way={k.m >= 0 ? "up" : "down"} data-spot={i} style={{ "--t": high[i].toFixed(3), "--i": i, left: aside(i) } as CSSProperties}>
                <button type="button" aria-pressed={k === about} aria-describedby={`sky-why-${i}`} onClick={() => setChosen(k.s)} onPointerEnter={(e) => { if (e.pointerType === "mouse") setChosen(k.s); }}>
                  <span className="kite-name"><span className="block truncate">{k.n}</span><Roll value={k.m} text={formatPct(k.m)} className="kite-move" /></span>
                  <span aria-hidden className="kite-body"><svg viewBox="0 0 36 48"><path d="M18 1 35 19 18 42 1 19Z" /><path d="m18 41-5 6.500h10Z" /><path className="spar" d="M18 1v41M1 19Q18 9 35 19" /></svg><StockLogo symbol={k.s} size="xs" className="!h-5 !w-5 !rounded-full !border-0 !text-[8px]" /></span>
                </button>
                <svg aria-hidden className="kite-line" viewBox="0 0 10 100" preserveAspectRatio="none"><path d="M5 0C8 30 2 65 5 100" vectorEffect="non-scaling-stroke" /></svg>
              </li>
            ))}
          </ul>
        )}
        <div className="sky-land">
          <div className="sky-day">
            {ground && <div ref={hills} className="sky-hills" data-way={(move ?? 0) >= 0 ? "up" : "down"}><svg aria-hidden viewBox={`0 0 100 ${BOX}`} preserveAspectRatio="none"><path className="fill" d={ground.area} /><path className="edge" d={ground.top} vectorEffect="non-scaling-stroke" /></svg></div>}
            {ground && <span ref={tip} aria-hidden className={cn("sky-tip", sky?.open && "is-live")}>{sky?.open && pulse && <i key={pulse.at} className="beat" />}</span>}
          </div>
          <div aria-hidden className="sky-hours"><span>9:15</span><span>3:30</span></div>
          {price !== null && move !== null && <p className="sky-level"><span>Nifty 50</span> <Roll value={price} text={level(price)} className="font-semibold tabular-nums" /> <Roll value={move} text={formatPct(move)} className="font-semibold tabular-nums" /></p>}
          <p ref={tag} aria-hidden className="sky-level sky-told"><b /><span /><b /></p>
          {ground && <div ref={hand} data-noswipe role="slider" tabIndex={0} aria-label="Go back through the day" aria-valuemin={0} aria-valuemax={STEPS} aria-valuenow={Math.round(ground.at.at(-1)!.step)} aria-valuetext={`${timeOf(ground.at.at(-1)!.step)}, Nifty ${level(ground.at.at(-1)!.p)}`} className="sky-hand"
            onPointerDown={(e) => { held.current = true; e.currentTarget.setPointerCapture(e.pointerId); point(e); }}
            onPointerMove={(e) => { if (held.current || e.pointerType === "mouse") point(e); }}
            onPointerUp={(e) => { held.current = false; if (e.pointerType !== "mouse") settle(); }} onPointerCancel={() => { held.current = false; settle(); }} onPointerLeave={() => { if (!held.current) settle(); }}
            onKeyDown={keys} onBlur={() => { if (told.current !== null) settle(); }} />}
        </div>
      </div>
      <div className="sky-foot">
        {/* All of them are laid in one place, so that it is always as tall as the longest and nothing below it moves. */}
        <div className="sky-whys">
          {kites.map((k, i) => shown.includes(i) && (
            <Link key={k.s} id={`sky-why-${i}`} prefetch={false} href={`/stock/${encodeURIComponent(k.s)}`} data-on={k === about ? "" : undefined} className="sky-why group">
              <span className="block text-[15px] font-semibold leading-snug">{moved(k)}<ArrowRight aria-hidden className="ml-1.5 inline h-4 w-4 align-[-3px] t-muted transition-transform group-hover:translate-x-0.5" /></span>
              <span className="mt-0.5 block text-sm leading-snug t-mid">{whyOf(k)}</span>
            </Link>
          ))}
        </div>
        {ground && <button type="button" onClick={replay} aria-label={playing ? "Stop" : "Play the day again"} className="btn-ghost sky-again">{playing ? <Square aria-hidden className="h-3.5 w-3.5 fill-current" /> : <Play aria-hidden className="h-4 w-4 fill-current" />}<span aria-hidden className="max-sm:sr-only">{playing ? "Stop" : "Replay"}</span></button>}
        {(kites.length > 0 || note) && <p className="sky-note t-caption">{kites.length > 0 && <span>Pick a kite to read about its move.</span>} {note && <span>{note}</span>}</p>}
      </div>
    </section>
  );
}

/** How long until the bell, by the second. Read out once in words beside it, never every second. */
function Clock({ sky, on, done }: { sky: SkyNow | null; on: boolean; done: () => void }) {
  const [t, setT] = useState<number | null>(null), over = useRef(done);
  over.current = done;
  useEffect(() => {
    if (!sky || !on) return;
    const beat = () => { if (document.visibilityState !== "visible") return; const n = Date.now(); setT(n); if (n >= sky.until) over.current(); };
    beat();
    const every = setInterval(beat, 1000);
    return () => clearInterval(every);
  }, [sky, on]);
  if (!sky) return <p aria-hidden className="sky-clock">&nbsp;</p>;
  return <p aria-hidden className="sky-clock"><span className="t-mid">{sky.open ? "Closes in" : "Opens in"}</span>{clockOf(sky.until - (t ?? Date.now())).map((x) => <span key={x.unit}><Roll value={Number(x.n)} text={x.n} className="n" /><small>{x.unit}</small></span>)}</p>;
}

/** The day's line. While the market is open it grows by the latest price, and the whole of it is read again every few minutes. */
function useDayLine(sent: DayLine | null, now: number | null, open: boolean, price: number | null, at: number | null): DayLine | null {
  const [fresh, setFresh] = useState<DayLine | null>(null), asked = useRef(0), line = fresh ?? sent;
  const today = now === null ? "" : indianDate(now), stale = now !== null && (!line || (open && (line.day !== today || stepOf(now) - line.at.at(-1)!.step > 3)));
  useEffect(() => {
    if (!stale || Date.now() - asked.current < 5 * 60_000) return;
    asked.current = Date.now();
    fetch("/api/indices/nifty-50/history?range=1d").then((r) => (r.ok ? r.json() : null)).then((b) => { const l = b?.data && lineOf(b.data.points, b.data.previousClose ?? 0); if (l) setFresh(l); }).catch(() => { /* The line already shown stays. */ });
  }, [stale, now]);
  return useMemo(() => {
    if (!open || !line || price === null || at === null) return line;
    // Before today's first prices arrive the ground is still yesterday's.
    const step = stepOf(at), last = line.at.at(-1)!;
    return line.day === indianDate(at) && step > last.step && step <= STEPS ? { ...line, at: [...line.at, { step, p: price }] } : line;
  }, [line, open, price, at]);
}
