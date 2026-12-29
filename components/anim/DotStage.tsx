"use client";

import { useCallback, useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { readInks, still, useCanvas, type Rgb } from "@/components/anim/canvas";
import type { Ink, Look, Picture, Tag } from "@/lib/dots";
import { cn } from "@/lib/utils";

/** How long one dot takes, and how far apart the first and the last set off. */
const MOVE = 760;
const APART = { swarm: 420, sweep: 900, rain: 1100, /** Under a finger: no flight, just there. */ snap: 0 } as const;
export type Pace = keyof typeof APART;

/** `p` is how far along its flight a dot is, 0 to 1. */
type Dot = { x: number; y: number; r: number; a: number; c: Rgb; p: number };

const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
/** Falls, and lands with one small bounce. */
const drop = (t: number) => (t < 0.72 ? (t / 0.72) ** 2 : 1 - 0.05 * Math.sin(((t - 0.72) / 0.28) * Math.PI));

/**
 * A stage for dots. Give it a new `scene` and `place`, and every dot flies from where it is to
 * where it belongs next. It draws only while something moves; `alive` keeps the dots hovering
 * a little, like bees, and is for moments that end by themselves.
 */
export function DotStage({ scene, place, pace = "swarm", from = "middle", alive = false, thread = false, className, children, onPick, wait = false }: {
  /** Changes when the picture does. */
  scene: string;
  place: (w: number, h: number) => Look[];
  pace?: Pace;
  /** Where the dots come from the first time. */
  from?: "middle" | "top";
  alive?: boolean;
  /** Joins the dots in order with a thin line, once they have landed. */
  thread?: boolean;
  className?: string;
  /** Words over the dots, given the size of the stage. */
  children?: (size: { w: number; h: number }) => ReactNode;
  /** The dot nearest a pointer or a finger, or null. */
  onPick?: (i: number | null, at: { x: number; y: number }, tapped: boolean) => void;
  /** Hold the first picture back, for a stage that is not on screen yet. */
  wait?: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const s = useRef({ now: [] as Dot[], was: [] as Dot[], to: [] as Dot[], start: 0, raf: 0, pace: pace as Pace, life: 0, alive: false, thread: false, ink: null as Record<Ink, Rgb> | null });

  const draw = useCallback(() => {
    const c = canvas.current, g = c?.getContext("2d"), v = s.current;
    v.raf = 0;
    if (!c || !g) return;
    const w = c.clientWidth, h = c.clientHeight, dpr = c.width / w || 1, t = performance.now() - v.start, n = v.to.length, apart = APART[v.pace], move = v.pace === "snap" ? 130 : MOVE;
    let moving = false;
    // Hovering starts and stops gently.
    const goal = v.alive ? 1 : 0;
    v.life += (goal - v.life) * 0.06;
    if (Math.abs(goal - v.life) < 0.01) v.life = goal;
    if (v.life > 0) moving = true;
    const clock = performance.now() / 1000;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < n; i++) {
      const a = v.was[i], b = v.to[i], d = v.now[i], late = (v.pace === "sweep" ? i / n : (i * 0.618034) % 1) * apart, p = Math.max(0, Math.min(1, (t - late) / move));
      if (p < 1) moving = true;
      const k = v.pace === "rain" ? drop(p) : ease(p), bend = v.pace === "rain" ? 0 : Math.sin(Math.PI * p) * 0.16, dx = b.x - a.x, dy = b.y - a.y;
      d.x = a.x + dx * (v.pace === "rain" ? ease(Math.min(1, p * 1.4)) : k) - dy * bend; d.y = a.y + dy * k + dx * bend;
      d.r = a.r + (b.r - a.r) * Math.min(1, k); d.a = a.a + (b.a - a.a) * Math.min(1, k);
      for (let j = 0; j < 3; j++) d.c[j] = a.c[j] + (b.c[j] - a.c[j]) * Math.min(1, k);
      d.p = p;
    }
    // The thread runs along behind the dots as they land, and is let go at once. It joins them where they are now, so it comes after they have moved.
    const tie = v.thread ? Math.max(0, Math.min(1, (t - MOVE * 0.8) / apart)) : 0;
    if (v.thread && tie < 1) moving = true;
    if (tie > 0) {
      const line = v.ink!.soft, upTo = Math.floor(tie * (n - 1));
      g.beginPath();
      for (let i = 0; i <= upTo; i++) g.lineTo(v.now[i].x, v.now[i].y);
      g.strokeStyle = `rgb(${line.join(",")})`; g.lineWidth = 1.5; g.lineJoin = "round"; g.stroke();
    }
    for (let i = 0; i < n; i++) {
      const d = v.now[i];
      if (d.r < 0.05 || d.a < 0.01) continue;
      const near = v.life * d.p * Math.min(1.3, d.r * 0.3), x = d.x + Math.sin(clock * 1.7 + i * 2.4) * near, y = d.y + Math.cos(clock * 1.3 + i * 1.9) * near;
      g.beginPath(); g.arc(x, y, d.r, 0, 7);
      g.fillStyle = `rgba(${d.c[0] | 0},${d.c[1] | 0},${d.c[2] | 0},${d.a})`;
      g.fill();
    }
    if (moving) v.raf = requestAnimationFrame(draw);
  }, []);
  const redraw = useCallback(() => { if (!s.current.raf) s.current.raf = requestAnimationFrame(draw); }, [draw]);

  const size = useCanvas(canvas, redraw);
  useEffect(() => { const v = s.current; return () => { cancelAnimationFrame(v.raf); v.raf = 0; }; }, []);

  const spot = useRef(place);
  spot.current = place;
  const shown = useRef("");
  useEffect(() => {
    const v = s.current;
    if (!size || wait) return;
    const ink = (v.ink = readInks()), to: Dot[] = spot.current(size.w, size.h).map((l) => ({ x: l.x, y: l.y, r: l.r, a: l.a ?? 1, c: [...ink[l.c]] as Rgb, p: 0 }));
    const first = !v.now.length, same = shown.current === scene;
    // Dots that were not here before come out of the middle, or from above.
    v.was = to.map((d, i) => { const n = v.now[i]; return n ? { ...n, c: [...n.c] as Rgb } : from === "top" ? { ...d, y: -20 - ((i * 0.618) % 1) * 40, c: [...d.c] as Rgb } : { ...d, x: size.w / 2, y: size.h / 2, r: 0, c: [...d.c] as Rgb }; });
    v.now = v.was.map((d) => ({ ...d, c: [...d.c] as Rgb }));
    v.to = to;
    v.pace = first && from === "top" ? "rain" : pace;
    v.thread = thread;
    // A new size or theme is not a new picture, so nothing flies for it.
    v.start = still() || (same && !first) ? -1e6 : performance.now();
    shown.current = scene;
    redraw();
  }, [scene, size, wait, pace, from, thread, redraw]);

  useEffect(() => { s.current.alive = alive && !still(); redraw(); }, [alive, redraw]);

  const nearest = (e: { clientX: number; clientY: number }, slack: number) => {
    const box = canvas.current!.getBoundingClientRect(), x = e.clientX - box.left, y = e.clientY - box.top;
    let best: number | null = null, near = slack;
    s.current.now.forEach((d, i) => { const far = Math.hypot(d.x - x, d.y - y) - d.r; if (far < near) { near = far; best = i; } });
    return { i: best, at: best === null ? { x, y } : { x: s.current.now[best].x, y: s.current.now[best].y } };
  };
  return (
    <div className={cn("relative", className)}>
      <canvas
        ref={canvas} aria-hidden className={cn("absolute inset-0 h-full w-full", onPick && "touch-pan-y")}
        onPointerMove={onPick && ((e) => { if (e.pointerType === "mouse") { const p = nearest(e, 6); onPick(p.i, p.at, false); } })}
        onPointerLeave={onPick && ((e) => { if (e.pointerType === "mouse") onPick(null, { x: 0, y: 0 }, false); })}
        onClick={onPick && ((e) => { const p = nearest(e, 14); onPick(p.i, p.at, true); })}
      />
      {size && children?.(size)}
    </div>
  );
}

/** Words that arrive once the dots have landed. */
export function Tags({ tags, rule, id, delay = 700 }: { tags: Tag[]; rule?: Picture["rule"]; id: string; delay?: number }) {
  return (
    <div key={id} className="pointer-events-none absolute inset-0">
      {rule && <div className="arrive absolute inset-x-0 border-t border-dashed border-border-strong" style={{ top: rule.y, animationDelay: `${delay - 400}ms` }}><span className={cn("absolute whitespace-nowrap bg-card/80 px-1 text-xs t-muted", rule.over ? "bottom-1" : "top-1", rule.x === undefined ? "right-0" : "-translate-x-1/2")} style={rule.x === undefined ? undefined : { left: rule.x }}>{rule.label}</span></div>}
      {tags.map((t, i) => (
        <div key={i} className={cn("arrive absolute leading-tight", t.at !== "right" && "text-center")} style={{ width: t.wide, animationDelay: `${delay + i * 110}ms`, ...(t.at === "right" ? { left: t.x, top: t.y, ["--off" as string]: "-50%" } : { left: t.x - t.wide / 2, top: t.y, ["--off" as string]: t.at === "above" ? "-100%" : "0%" }) } as CSSProperties}>
          <span className="block text-sm font-semibold tabular-nums">{t.big}</span>
          {t.small && <span className="line-clamp-2 text-xs t-muted">{t.small}</span>}
        </div>
      ))}
    </div>
  );
}

/** A sentence that arrives word by word. Read out whole by a screen reader. */
export function Words({ text, className }: { text: string; className?: string }) {
  return (
    <span className={className}>
      <span className="sr-only">{text}</span>
      <span aria-hidden key={text}>{text.split(" ").map((w, i) => <span key={i} className="word-in inline-block" style={{ animationDelay: `${i * 55}ms` }}>{w}&nbsp;</span>)}</span>
    </span>
  );
}
