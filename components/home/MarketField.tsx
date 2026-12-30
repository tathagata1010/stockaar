"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { useBreadth } from "@/components/anim/Live";
import { Roll } from "@/components/anim/Roll";
import { StockLogo } from "@/components/StockLogo";
import { hear, spellTime, tell } from "@/lib/ask-event";
import { apart, gathered, grouped, ring, worthOf, type Field, type FieldAsk } from "@/lib/field";
import { usePulse } from "@/lib/live";
import logos from "@/lib/logo-index.json";
import { cn, formatPct } from "@/lib/utils";

const SMALL = new Set(logos.small.split(" ")), KNOWN = new Set([...SMALL, ...logos.full.split(" ")]);
/** How long the dots take to move, and how long each question stays up while the picture plays by itself. */
const MOVE = 900, SPREAD = 260, STAY = 6600;
/** A dot whose price has just moved swells once and takes its new colour, spread out so that the market seems to stir. */
const STIR = 700, STIR_SPREAD = 1800;
/** Under the pointer the picture is magnified, so that the smallest company can still be picked out. */
const LENS = 0.36, ZOOM = 1.5;

/** Logos asked for at a time, on a phone and on a wider screen. Everyone else stays a dot, so a phone loads little. */
const LOGOS = [22, 40];

type Dot = { x: number; y: number; r: number; dim: number };
type Paper = { up: string; down: string; dust: string; fg: string };

const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const late = (i: number) => ((i * 0.618034) % 1) * SPREAD;
/** Where a dot shows with the magnifier over it: near the middle things spread out and grow. */
function through(L: { x: number; y: number; k: number }, d: Dot): Dot {
  if (L.k < 0.01 || d.dim > 0.5) return d;
  const dx = d.x - L.x, dy = d.y - L.y, far = Math.hypot(dx, dy) / LENS;
  if (far >= 1) return d;
  const z = ZOOM * L.k, out = (z + 1) / (z * far + 1);
  return { x: L.x + dx * out, y: L.y + dy * out, r: d.r * Math.max(0.75, (z + 1) / (z * far + 1) ** 2), dim: d.dim };
}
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
 * pass gather in the middle, each with its own sector, and the rest move out to the ring. Each question
 * is a scan, and one typed in the box beside it (AskMarket) is answered here too. For someone new the
 * answer is told in large words beside it (Telling), and for someone who is back, above it.
 */
export function MarketField({ field, className }: { field: Field; className?: string }) {
  const router = useRouter();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ask, setAsk] = useState(-1);
  const [own, setOwn] = useState<FieldAsk | null>(null);
  const [playing, setPlaying] = useState(false);
  const [pick, setPick] = useState<number | null>(null);
  const [touch, setTouch] = useState(false), [side, setSide] = useState(0);
  const pills = useRef<HTMLDivElement>(null), tip = useRef<HTMLSpanElement>(null), mouse = useRef<{ clientX: number; clientY: number } | null>(null), seek = useRef<(() => void) | null>(null), down = useRef<{ x: number; y: number } | null>(null);
  // What is on the canvas lives outside React: it changes sixty times a second.
  const s = useRef({ now: [] as Dot[], from: [] as Dot[], to: [] as Dot[], start: 0, raf: 0, ask: -1, pick: null as number | null, own: null as FieldAsk | null, img: new Map<string, HTMLImageElement | null>(), paper: null as Paper | null, move: { from: [] as number[], to: [] as number[], hot: [] as number[], start: -1e6 }, lens: { x: 0, y: 0, tx: 0, ty: 0, k: 0, on: false } });

  const draw = useCallback(() => {
    const c = canvas.current, g = c?.getContext("2d"), v = s.current;
    if (!c || !g) return;
    if (!v.paper) {
      const css = getComputedStyle(document.documentElement), rgb = (n: string) => css.getPropertyValue(n).trim().split(/\s+/).join(",");
      v.paper = { up: rgb("--accent"), down: rgb("--danger"), dust: rgb("--border-strong"), fg: rgb("--fg") };
    }
    const { up, down, dust, fg } = v.paper, dpr = c.width / c.clientWidth || 1, w = c.clientWidth, h = c.clientHeight, R = Math.min(w, h) / 2 - 3;
    const t = performance.now() - v.start, stir = performance.now() - v.move.start, L = v.lens;
    let moving = false;
    if (L.k !== (L.on ? 1 : 0) || L.x !== L.tx || L.y !== L.ty) {
      const near = (a: number, b: number, by: number) => (Math.abs(b - a) < 0.002 ? b : a + (b - a) * by);
      L.k = near(L.k, L.on ? 1 : 0, 0.16); L.x = near(L.x, L.tx, 0.35); L.y = near(L.y, L.ty, 0.35);
      moving = true;
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    const paint = (i: number) => {
      const a = v.from[i], b = v.to[i], p = Math.max(0, Math.min(1, (t - late(i)) / MOVE)), k = ease(p), bend = Math.sin(Math.PI * p) * 0.14;
      if (p < 1) moving = true;
      const dx = b.x - a.x, dy = b.y - a.y, d = v.now[i];
      d.x = a.x + dx * k - dy * bend; d.y = a.y + dy * k + dx * bend; d.r = a.r + (b.r - a.r) * k; d.dim = a.dim + (b.dim - a.dim) * k;
      const q = Math.max(0, Math.min(1, (stir - late(i) * (STIR_SPREAD / SPREAD)) / STIR)), hot = v.move.hot[i] ?? 0;
      if (hot && q < 1) moving = true;
      const seen = through(L, d), swell = hot && q < 1 ? 1 + Math.sin(Math.PI * q) * hot : 1;
      const x = w / 2 + seen.x * R, y = h / 2 + seen.y * R, r = Math.max(0.7, seen.r * R * swell, v.pick === i ? 12 * L.k : 0), move = v.move.from[i] + (v.move.to[i] - v.move.from[i]) * ease(q), tone = move > 0 ? up : move < 0 ? down : dust;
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
    };
    for (let i = v.to.length - 1; i >= 0; i--) paint(i);
    // The one pointed at lies on top of its neighbours.
    if (v.pick !== null) {
      paint(v.pick);
      if (tip.current) Object.assign(tip.current.style, above(c, through(L, v.now[v.pick])));
    }
    v.raf = moving ? requestAnimationFrame(draw) : 0;
    // The dots have come to rest under a mouse that did not move.
    if (!moving && L.on) seek.current?.();
  }, [field]);
  const redraw = useCallback(() => { if (!s.current.raf) s.current.raf = requestAnimationFrame(draw); }, [draw]);

  const logoOf = useCallback((sym: string) => {
    if (!KNOWN.has(sym) || s.current.img.has(sym)) return;
    s.current.img.set(sym, null);
    const img = new Image();
    img.onload = () => { s.current.img.set(sym, img); redraw(); };
    img.src = `/api/logo/${encodeURIComponent(sym)}`;
  }, [redraw]);
  /** Fetches the logos a view shows, the largest companies first. */
  const fetchLogos = useCallback((a: FieldAsk | null) => {
    const list = (a ? a.hits.map((i) => field.symbols[i]) : field.symbols).filter((x) => KNOWN.has(x)).slice(0, LOGOS[window.innerWidth < 700 ? 0 : 1]);
    list.forEach(logoOf);
  }, [field, logoOf]);

  const go = useCallback((n: number, byItself = false, quiet = false) => {
    const v = s.current, a = n < 0 ? null : field.asks[n] ?? v.own;
    v.ask = n; v.pick = null;
    v.from = v.now.map((d) => ({ ...d }));
    v.to = placesFor(field, a);
    v.start = still() ? -1e6 : performance.now();
    setAsk(n); setPick(null);
    fetchLogos(a);
    redraw();
    if (quiet) return;
    const who = a ? a.hits : field.symbols.map((_, i) => i);
    tell("stockaar:showing", { id: a?.id ?? "", n: a ? a.hits.length : field.whole.n, rose: who.filter((i) => (v.move.to[i] ?? field.move[i]) > 0).length, playing: byItself });
  }, [field, fetchLogos, redraw]);

  // First light: everyone comes out of the middle.
  useEffect(() => {
    const c = canvas.current, v = s.current;
    if (!c) return;
    v.now = field.symbols.map(() => ({ x: 0, y: 0, r: 0, dim: 0 }));
    v.move = { from: field.move.map((m) => m / 10), to: field.move.map((m) => m / 10), hot: [], start: -1e6 };
    const fit = () => { setSide(Math.min(c.clientWidth, c.clientHeight) - 6); const dpr = Math.min(2, window.devicePixelRatio || 1); c.width = Math.round(c.clientWidth * dpr); c.height = Math.round(c.clientHeight * dpr); redraw(); };
    fit(); go(-1, true, true);
    const size = new ResizeObserver(fit); size.observe(c);
    const theme = new MutationObserver(() => { v.paper = null; redraw(); }); theme.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    // It plays only while someone can see it.
    let played = false;
    const seen = new IntersectionObserver(([e]) => { if (e.isIntersecting && !played && !still()) { played = true; setPlaying(true); } else if (!e.isIntersecting) setPlaying(false); }, { threshold: 0.4 });
    seen.observe(c);
    return () => { size.disconnect(); theme.disconnect(); seen.disconnect(); cancelAnimationFrame(v.raf); v.raf = 0; };
  }, [field, go, redraw]);

  // Newer prices: every company that moved since the last ones takes its turn.
  const pulse = usePulse();
  useEffect(() => {
    const m = s.current.move;
    if (!pulse || !m.to.length) return;
    m.from = m.to;
    m.to = field.symbols.map((x, i) => pulse.stocks[x]?.[1] ?? m.from[i]);
    m.hot = m.to.map((v, i) => { const by = Math.abs(v - m.from[i]); return by < 0.02 ? 0 : 0.18 + Math.min(by, 1.5) * 0.3; });
    m.start = still() ? -1e6 : performance.now();
    redraw();
  }, [pulse, field, redraw]);

  // While it plays, the box beside it spells out each question before the dots answer.
  useEffect(() => {
    if (!playing) return;
    const n = ask + 1, next = field.asks[n], wait = ask < 0 ? 1100 : STAY;
    const timers = next ? [setTimeout(() => tell("stockaar:asking", { id: next.id, text: next.ask, spell: true }), wait - (ask < 0 ? 0 : spellTime(next.ask))), setTimeout(() => go(n, true), wait + (ask < 0 ? spellTime(next.ask) : 0))]
      : [setTimeout(() => { tell("stockaar:asking", { id: "", text: "", spell: false }); go(-1, true); setPlaying(false); }, wait)];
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
        s.current.own = { id: "own", href, ask: "", label: "Your question", says: hits.length === 1 ? "company fits your question" : "companies fit your question", hits, ...(grouped(hits.map((i) => worthOf(field, i)), hits.map((i) => field.kinds[field.kind[i]])) ?? { at: gathered(hits.map((i) => worthOf(field, i))) }) };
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

  /** The magnifier as it will be once it has caught up with the pointer. */
  const settled = () => { const L = s.current.lens; return L.on ? { x: L.tx, y: L.ty, k: 1 } : { x: 0, y: 0, k: 0 }; };
  const find = (e: { clientX: number; clientY: number }, slack: number): number | null => {
    const c = canvas.current!, box = c.getBoundingClientRect(), R = Math.min(box.width, box.height) / 2 - 3, x = (e.clientX - box.left - box.width / 2) / R, y = (e.clientY - box.top - box.height / 2) / R;
    const L = settled();
    let best: number | null = null, near = Infinity;
    s.current.now.forEach((dot, i) => { if (dot.dim > 0.5) return; const d = through(L, dot); const far = Math.hypot(d.x - x, d.y - y) - d.r; if (far < slack / R && far < near) { near = far; best = i; } });
    return best;
  };
  const point = (i: number | null) => { if (s.current.pick === i) return; s.current.pick = i; setPick(i); if (i !== null) logoOf(field.symbols[i]); redraw(); };
  useEffect(() => { seek.current = () => { if (mouse.current) point(find(mouse.current, 3)); }; });
  // Someone who stops to read one company is not hurried on to the next question.
  useEffect(() => {
    if (pick === null || !playing) return;
    const t = setTimeout(() => setPlaying(false), 900);
    return () => clearTimeout(t);
  }, [pick, playing]);
  /** Moves the magnifier, or puts it away. */
  const magnify = (e: { clientX: number; clientY: number } | null) => {
    const L = s.current.lens;
    L.on = !!e && !still();
    mouse.current = e && { clientX: e.clientX, clientY: e.clientY };
    if (e) {
      const c = canvas.current!, box = c.getBoundingClientRect(), R = Math.min(box.width, box.height) / 2 - 3;
      L.tx = (e.clientX - box.left - box.width / 2) / R; L.ty = (e.clientY - box.top - box.height / 2) / R;
      if (L.k < 0.02) { L.x = L.tx; L.y = L.ty; }
    }
    redraw();
  };

  const on = ask < 0 ? null : field.asks[ask] ?? own, { up: rose, down: fell } = useBreadth(field.rose, field.fell);
  const pillsShown = [{ n: -1, label: "Everyone" }, ...(own ? [{ n: field.asks.length, label: own.label }] : []), ...field.asks.map((a, n) => ({ n, label: a.label }))];
  const spot = pick === null ? null : through(settled(), s.current.now[pick]);
  const moved = pick === null ? 0 : s.current.move.to[pick] ?? field.move[pick] / 10, known = pick !== null && (moved !== 0 || !field.quiet.includes(pick));

  return (
    <div className={cn("min-w-0", className)}>
      <div className="for-known min-h-[74px] text-center" aria-live={playing ? "off" : "polite"}>
        <p className="text-balance text-lg leading-snug sm:text-xl"><Count to={on ? on.hits.length : field.symbols.length} className="text-[1.75rem] font-semibold tracking-tight sm:text-[2rem]" /> <span className="font-medium">{on ? on.says : "companies, one dot each"}</span></p>
        {on ? (
          <Link href={on.href} className="group mt-0.5 inline-flex max-w-full items-center gap-1 text-sm t-mid hover:text-fg"><span className="truncate underline-offset-4 group-hover:underline">{on.hits.slice(0, 2).map((i) => field.names[i]).join(on.hits.length > 2 ? ", " : " and ")}{on.hits.length > 2 && ` and ${on.hits.length - 2} more`}</span><ArrowRight aria-hidden className="h-3.5 w-3.5 shrink-0" /></Link>
        ) : rose + fell === 0 ? <p className="mt-0.5 text-sm t-mid">The larger the dot, the more it is worth</p> : <p className="mt-0.5 text-sm t-mid"><span className="font-medium text-accent"><Roll value={rose} text={String(rose)} /> rose</span> and <span className="font-medium text-danger"><Roll value={fell} text={String(fell)} /> fell</span> in the latest session</p>}
      </div>

      <div className="relative mx-auto h-[min(88vw,360px)] w-full sm:h-[400px] lg:h-[430px]">
        <canvas
          ref={canvas}
          aria-hidden
          className={cn("block h-full w-full touch-pan-y", pick !== null && "cursor-pointer")}
          onPointerMove={(e) => { if (e.pointerType === "mouse") { setTouch(false); magnify(e); point(find(e, 3)); } }}
          onPointerDown={(e) => { down.current = { x: e.clientX, y: e.clientY }; }}
          onPointerUp={(e) => {
            // A sideways swipe asks the next question, or goes back one.
            const dx = down.current ? e.clientX - down.current.x : 0;
            if (e.pointerType === "mouse" || Math.abs(dx) < 40) return;
            down.current = null;
            const at = pillsShown.findIndex((p) => p.n === ask) + (dx < 0 ? 1 : -1);
            choose(pillsShown[(at + pillsShown.length) % pillsShown.length].n);
          }}
          onPointerLeave={(e) => { if (e.pointerType === "mouse") { magnify(null); point(null); } }}
          onClick={(e) => {
            if (!down.current) return;
            const i = find(e, (e.nativeEvent as PointerEvent).pointerType === "mouse" ? 3 : 10);
            setPlaying(false);
            if ((e.nativeEvent as PointerEvent).pointerType === "mouse") { if (i !== null) router.push(`/stock/${encodeURIComponent(field.symbols[i])}`); }
            else { setTouch(true); point(i); }
          }}
        />
        {on?.tags && side > 0 && (
          <div key={`${on.id}-${on.hits.length}`} aria-hidden className="pointer-events-none absolute inset-y-[3px] left-1/2 aspect-square -translate-x-1/2">
            {/* On a narrow phone the names need more room than the dots leave them. */}
            {apart(on.tags.map((t) => ({ ...t, text: t.name, x: (0.5 + t.x / 2000) * side, y: (0.5 + t.y / 2000) * side })), 12, side, side).map((t, i) => (
              <span key={t.text} className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: t.x, top: t.y }}>
                <span className={cn("arrive block whitespace-nowrap rounded-full border bg-card px-2 text-xs leading-5", t.on ? "border-mark font-medium" : "border-border")} style={{ animationDelay: `${MOVE + i * 90}ms` }}>{t.text} <b className="font-semibold tabular-nums">{t.n}</b></span>
              </span>
            ))}
          </div>
        )}
        {pick !== null && spot && (touch ? (
          <Link href={`/stock/${encodeURIComponent(field.symbols[pick])}`} className="card sheet-in absolute inset-x-0 bottom-0 mx-auto flex w-fit max-w-full items-center gap-3 px-4 py-3 shadow-[var(--e-4)]">
            <StockLogo symbol={field.symbols[pick]} size="sm" />
            <span className="min-w-0"><span className="block truncate text-sm font-semibold">{field.names[pick]}</span>{known ? <Move v={moved} /> : <span className="text-xs t-mid">No price for the latest session</span>}</span>
            <span className="btn-brand !min-h-9 shrink-0 !px-3">Open</span>
          </Link>
        ) : (
          <span ref={tip} className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-md bg-fg px-2.5 py-1.5 text-xs font-medium text-bg" style={above(canvas.current, spot)}>{field.names[pick]}{known ? ` ${formatPct(moved)}` : ", no price for the latest session"}</span>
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
export function Count({ to, from: first = to, className }: { to: number; /** Where it starts, when it is new. */ from?: number; className?: string }) {
  const [v, setV] = useState(first), was = useRef(first);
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
