"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { StockLogo } from "@/components/StockLogo";
import { hear, spellTime, tell } from "@/lib/ask-event";
import { gathered, ring, worthOf, type Field, type FieldAsk } from "@/lib/field";
import logos from "@/lib/logo-index.json";
import { cn, formatPct } from "@/lib/utils";

const SMALL = new Set(logos.small.split(" ")), KNOWN = new Set([...SMALL, ...logos.full.split(" ")]);
/** How long the dots take to move, and how long each question stays up while the picture plays by itself. */
const MOVE = 900, SPREAD = 260, STAY = 4800;
/** Logos asked for at a time. Everyone else stays a dot, so a phone loads little. */
const LOGOS = 22;

type Dot = { x: number; y: number; r: number; dim: number };
type Paper = { up: string; down: string; dust: string; fg: string };

const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const late = (i: number) => ((i * 0.618034) % 1) * SPREAD;
const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Where every dot belongs when question `ask` is up. -1 is everyone, close together. */
function placesFor(f: Field, ask: FieldAsk | null): Dot[] {
  const spot = (at: number[], i: number) => ({ x: at[i * 3] / 1000, y: at[i * 3 + 1] / 1000, r: at[i * 3 + 2] / 1000, dim: 0 });
  if (!ask) return f.symbols.map((_, i) => spot(f.at, i));
  const { hits, at } = ask, place = new Map(hits.map((h, n) => [h, n]));
  let n = 0;
  return f.symbols.map((_, i) => { const p = place.get(i); return p === undefined ? { ...ring(n++, f.symbols.length - hits.length), dim: 1 } : spot(at, p); });
}

/**
 * Every company as a dot. It plays through a few questions once, then waits: the ones that
 * pass gather in the middle, the rest move out to the ring. Each question is a scan, and one
 * typed in the box beside it (AskMarket) is answered here too.
 */
export function MarketField({ field, className }: { field: Field; className?: string }) {
  const router = useRouter();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ask, setAsk] = useState(-1);
  const [own, setOwn] = useState<FieldAsk | null>(null);
  const [playing, setPlaying] = useState(false);
  const [pick, setPick] = useState<number | null>(null);
  const [touch, setTouch] = useState(false);
  const pills = useRef<HTMLDivElement>(null), down = useRef<{ x: number; y: number } | null>(null);
  // What is on the canvas lives outside React: it changes sixty times a second.
  const s = useRef({ now: [] as Dot[], from: [] as Dot[], to: [] as Dot[], start: 0, raf: 0, ask: -1, pick: null as number | null, own: null as FieldAsk | null, img: new Map<string, HTMLImageElement | null>(), paper: null as Paper | null });

  const draw = useCallback(() => {
    const c = canvas.current, g = c?.getContext("2d"), v = s.current;
    if (!c || !g) return;
    if (!v.paper) {
      const css = getComputedStyle(document.documentElement), rgb = (n: string) => css.getPropertyValue(n).trim().split(/\s+/).join(",");
      v.paper = { up: rgb("--accent"), down: rgb("--danger"), dust: rgb("--border-strong"), fg: rgb("--fg") };
    }
    const { up, down, dust, fg } = v.paper, dpr = c.width / c.clientWidth || 1, w = c.clientWidth, h = c.clientHeight, R = Math.min(w, h) / 2 - 3;
    const t = performance.now() - v.start;
    let moving = false;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    for (let i = v.to.length - 1; i >= 0; i--) {
      const a = v.from[i], b = v.to[i], p = Math.max(0, Math.min(1, (t - late(i)) / MOVE)), k = ease(p), bend = Math.sin(Math.PI * p) * 0.14;
      if (p < 1) moving = true;
      const dx = b.x - a.x, dy = b.y - a.y, d = v.now[i];
      d.x = a.x + dx * k - dy * bend; d.y = a.y + dy * k + dx * bend; d.r = a.r + (b.r - a.r) * k; d.dim = a.dim + (b.dim - a.dim) * k;
      const x = w / 2 + d.x * R, y = h / 2 + d.y * R, r = Math.max(0.7, d.r * R), move = field.move[i] / 10, tone = move > 0 ? up : move < 0 ? down : dust;
      const strong = 0.3 + Math.min(Math.abs(move), 3) / 3 * 0.7, img = d.dim < 0.5 && r > 8 ? v.img.get(field.symbols[i]) : null;
      g.beginPath(); g.arc(x, y, r, 0, 7);
      g.fillStyle = d.dim > 0.5 ? `rgba(${dust},0.55)` : `rgba(${tone},${move ? strong : 0.7})`;
      g.fill();
      if (img) {
        const inner = r - Math.max(1.6, r * 0.1);
        g.save(); g.beginPath(); g.arc(x, y, inner, 0, 7); g.fillStyle = "#fff"; g.fill(); g.clip();
        const side = Math.min(inner * 1.44, SMALL.has(field.symbols[i]) ? 22 : 999);
        g.drawImage(img, x - side / 2, y - side / 2, side, side); g.restore();
      }
      if (v.pick === i) { g.beginPath(); g.arc(x, y, r + 2.5, 0, 7); g.lineWidth = 2; g.strokeStyle = `rgb(${fg})`; g.stroke(); }
    }
    v.raf = moving ? requestAnimationFrame(draw) : 0;
  }, [field]);
  const redraw = useCallback(() => { if (!s.current.raf) s.current.raf = requestAnimationFrame(draw); }, [draw]);

  /** Fetches the logos a view shows, the largest companies first. */
  const fetchLogos = useCallback((a: FieldAsk | null) => {
    const list = (a ? a.hits.map((i) => field.symbols[i]) : field.symbols).filter((x) => KNOWN.has(x)).slice(0, LOGOS);
    for (const sym of list) {
      if (s.current.img.has(sym)) continue;
      s.current.img.set(sym, null);
      const img = new Image();
      img.onload = () => { s.current.img.set(sym, img); redraw(); };
      img.src = `/api/logo/${encodeURIComponent(sym)}`;
    }
  }, [field, redraw]);

  const go = useCallback((n: number) => {
    const v = s.current, a = n < 0 ? null : field.asks[n] ?? v.own;
    v.ask = n; v.pick = null;
    v.from = v.now.map((d) => ({ ...d }));
    v.to = placesFor(field, a);
    v.start = still() ? -1e6 : performance.now();
    setAsk(n); setPick(null);
    fetchLogos(a);
    redraw();
  }, [field, fetchLogos, redraw]);

  // First light: everyone comes out of the middle.
  useEffect(() => {
    const c = canvas.current, v = s.current;
    if (!c) return;
    v.now = field.symbols.map(() => ({ x: 0, y: 0, r: 0, dim: 0 }));
    const fit = () => { const dpr = Math.min(2, window.devicePixelRatio || 1); c.width = Math.round(c.clientWidth * dpr); c.height = Math.round(c.clientHeight * dpr); redraw(); };
    fit(); go(-1);
    const size = new ResizeObserver(fit); size.observe(c);
    const theme = new MutationObserver(() => { v.paper = null; redraw(); }); theme.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    // It plays only while someone can see it.
    let played = false;
    const seen = new IntersectionObserver(([e]) => { if (e.isIntersecting && !played && !still()) { played = true; setPlaying(true); } else if (!e.isIntersecting) setPlaying(false); }, { threshold: 0.4 });
    seen.observe(c);
    return () => { size.disconnect(); theme.disconnect(); seen.disconnect(); cancelAnimationFrame(v.raf); v.raf = 0; };
  }, [field, go, redraw]);

  // While it plays, the box beside it spells out each question before the dots answer.
  useEffect(() => {
    if (!playing) return;
    const n = ask + 1, next = field.asks[n], wait = ask < 0 ? 1700 : STAY;
    const timers = next ? [setTimeout(() => tell("stockaar:asking", { id: next.id, text: next.ask, spell: true }), wait - (ask < 0 ? 0 : spellTime(next.ask))), setTimeout(() => go(n), wait + (ask < 0 ? spellTime(next.ask) : 0))]
      : [setTimeout(() => { tell("stockaar:asking", { id: "", text: "", spell: false }); go(-1); setPlaying(false); }, wait)];
    return () => timers.forEach(clearTimeout);
  }, [playing, ask, field.asks, go]);

  const choose = useCallback((n: number) => {
    setPlaying(false);
    const a = field.asks[n];
    tell("stockaar:asking", { id: a?.id ?? "", text: a?.ask ?? "", spell: false });
    go(n);
  }, [field, go]);

  useEffect(() => {
    const inSight = () => { const box = canvas.current?.getBoundingClientRect(); if (box && (box.top < 0 || box.bottom > window.innerHeight)) canvas.current!.scrollIntoView({ block: "center", behavior: still() ? "auto" : "smooth" }); };
    const stops = [
      hear("stockaar:answered", ({ symbols, href }) => {
        const at = new Map(field.symbols.map((x, i) => [x, i])), hits = symbols.flatMap((x) => at.get(x) ?? []).sort((a, b) => a - b);
        if (!hits.length) return;
        s.current.own = { id: "own", href, ask: "", label: "Your question", says: hits.length === 1 ? "company fits your question" : "companies fit your question", hits, at: gathered(hits.map((i) => worthOf(field, i))) };
        setOwn(s.current.own); setPlaying(false); go(field.asks.length); inSight();
      }),
      hear("stockaar:choose", ({ id }) => { choose(field.asks.findIndex((a) => a.id === id)); inSight(); }),
    ];
    return () => stops.forEach((stop) => stop());
  }, [field, go, choose]);

  // Keeps the open question in sight on a phone, without moving the page.
  useEffect(() => {
    const row = pills.current, pill = row?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (row && pill) row.scrollTo({ left: pill.offsetLeft - row.clientWidth / 2 + pill.clientWidth / 2, behavior: still() ? "auto" : "smooth" });
  }, [ask]);

  const find = (e: { clientX: number; clientY: number }, slack: number): number | null => {
    const c = canvas.current!, box = c.getBoundingClientRect(), R = Math.min(box.width, box.height) / 2 - 3, x = (e.clientX - box.left - box.width / 2) / R, y = (e.clientY - box.top - box.height / 2) / R;
    let best: number | null = null, near = Infinity;
    s.current.now.forEach((d, i) => { if (d.dim > 0.5) return; const far = Math.hypot(d.x - x, d.y - y) - d.r; if (far < slack / R && far < near) { near = far; best = i; } });
    return best;
  };
  const point = (i: number | null) => { if (s.current.pick === i) return; s.current.pick = i; setPick(i); redraw(); };

  const on = ask < 0 ? null : field.asks[ask] ?? own, { rose, fell } = field;
  const pillsShown = [{ n: -1, label: "Everyone" }, ...(own ? [{ n: field.asks.length, label: own.label }] : []), ...field.asks.map((a, n) => ({ n, label: a.label }))];
  const spot = pick === null ? null : s.current.now[pick];

  return (
    <div className={cn("min-w-0", className)}>
      <div className="min-h-[74px] text-center" aria-live={playing ? "off" : "polite"}>
        <p className="text-balance text-lg leading-snug sm:text-xl"><Count to={on ? on.hits.length : field.symbols.length} className="text-[1.75rem] font-semibold tracking-tight sm:text-[2rem]" /> <span className="font-medium">{on ? on.says : "companies, one dot each"}</span></p>
        {on ? (
          <Link href={on.href} className="group mt-0.5 inline-flex max-w-full items-center gap-1 text-sm t-mid hover:text-fg"><span className="truncate underline-offset-4 group-hover:underline">{on.hits.slice(0, 2).map((i) => field.names[i]).join(on.hits.length > 2 ? ", " : " and ")}{on.hits.length > 2 && ` and ${on.hits.length - 2} more`}</span><ArrowRight aria-hidden className="h-3.5 w-3.5 shrink-0" /></Link>
        ) : <p className="mt-0.5 text-sm t-mid"><span className="font-medium text-accent">{rose} rose</span> and <span className="font-medium text-danger">{fell} fell</span> in the latest session</p>}
      </div>

      <div className="relative mx-auto h-[min(88vw,360px)] w-full sm:h-[400px] lg:h-[430px]">
        <canvas
          ref={canvas}
          aria-hidden
          className={cn("block h-full w-full touch-pan-y", pick !== null && "cursor-pointer")}
          onPointerMove={(e) => { if (e.pointerType === "mouse") { setTouch(false); point(find(e, 3)); } }}
          onPointerDown={(e) => { down.current = { x: e.clientX, y: e.clientY }; }}
          onPointerUp={(e) => {
            // A sideways swipe asks the next question, or goes back one.
            const dx = down.current ? e.clientX - down.current.x : 0;
            if (e.pointerType === "mouse" || Math.abs(dx) < 40) return;
            down.current = null;
            const at = pillsShown.findIndex((p) => p.n === ask) + (dx < 0 ? 1 : -1);
            choose(pillsShown[(at + pillsShown.length) % pillsShown.length].n);
          }}
          onPointerLeave={(e) => { if (e.pointerType === "mouse") point(null); }}
          onClick={(e) => {
            if (!down.current) return;
            const i = find(e, (e.nativeEvent as PointerEvent).pointerType === "mouse" ? 3 : 10);
            setPlaying(false);
            if ((e.nativeEvent as PointerEvent).pointerType === "mouse") { if (i !== null) router.push(`/stock/${encodeURIComponent(field.symbols[i])}`); }
            else { setTouch(true); point(i); }
          }}
        />
        {pick !== null && spot && (touch ? (
          <Link href={`/stock/${encodeURIComponent(field.symbols[pick])}`} className="card sheet-in absolute inset-x-0 bottom-0 mx-auto flex w-fit max-w-full items-center gap-3 px-4 py-3 shadow-[var(--e-4)]">
            <StockLogo symbol={field.symbols[pick]} size="sm" />
            <span className="min-w-0"><span className="block truncate text-sm font-semibold">{field.names[pick]}</span><Move v={field.move[pick] / 10} /></span>
            <span className="btn-brand !min-h-9 shrink-0 !px-3">Open</span>
          </Link>
        ) : (
          <span className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-md bg-fg px-2.5 py-1.5 text-xs font-medium text-bg" style={above(canvas.current, spot)}>{field.names[pick]} {formatPct(field.move[pick] / 10)}</span>
        ))}
      </div>

      <div ref={pills} role="group" aria-label="Ask the market" className="relative -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:justify-center sm:px-0">
        {pillsShown.map(({ n, label }) => (
          <button key={n} type="button" aria-pressed={ask === n} onClick={() => choose(n)} className="pill relative shrink-0 overflow-hidden">
            {label}
            {playing && ask === n && n >= 0 && <span aria-hidden key={ask} className="fill-up absolute inset-x-0 bottom-0 h-[3px] bg-mark" style={{ animationDuration: `${STAY}ms` }} />}
          </button>
        ))}
      </div>
    </div>
  );
}

const above = (c: HTMLCanvasElement | null, d: Dot) => {
  if (!c) return {};
  const R = Math.min(c.clientWidth, c.clientHeight) / 2 - 3;
  return { left: Math.max(70, Math.min(c.clientWidth - 70, c.clientWidth / 2 + d.x * R)), top: c.clientHeight / 2 + (d.y - d.r) * R - 7 };
};

const Move = ({ v }: { v: number }) => <span className={cn("text-xs font-medium tabular-nums", v > 0 ? "text-accent" : v < 0 ? "text-danger" : "t-muted")}>{formatPct(v)} today</span>;

/** A number that runs to its new value along with the dots. */
function Count({ to, className }: { to: number; className?: string }) {
  const [v, setV] = useState(to), was = useRef(to);
  useEffect(() => {
    const from = was.current;
    was.current = to;
    if (from === to || still()) { setV(to); return; }
    const start = performance.now();
    let raf = requestAnimationFrame(function step(now) { const p = Math.min(1, (now - start) / (MOVE + SPREAD)); setV(Math.round(from + (to - from) * ease(p))); if (p < 1) raf = requestAnimationFrame(step); });
    return () => cancelAnimationFrame(raf);
  }, [to]);
  return <span className={cn("tabular-nums", className)}>{v}</span>;
}
