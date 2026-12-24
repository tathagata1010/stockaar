"use client";

import Link from "next/link";
import { Pause, Play } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { quadrantOf, QUADRANTS, type Quadrant, type Spot } from "@/lib/index-days";
import { indexHref } from "@/lib/index-links";
import { cn } from "@/lib/utils";

const PAD = 14;
/** Solid is ahead or behind on both measures; a ring is one of each. Shape says it as well as colour. */
const DOT: Record<Quadrant, string> = {
  leading: "fill-accent stroke-card", improving: "fill-card stroke-accent", weakening: "fill-card stroke-danger", lagging: "fill-danger stroke-card",
};
const PANEL: Record<Quadrant, string> = { leading: "fill-accent/10", improving: "fill-accent/[0.04]", weakening: "fill-danger/[0.04]", lagging: "fill-danger/10" };
const signed = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(1)}`;
const short = (name: string) => name.replace(/^Nifty (India )?/, "");

/** Each index by how far it is ahead of the market over six months (across) and one month (up). */
export function RotationMap({ spots, weeks }: { spots: Spot[]; weeks: string[] }) {
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(760);
  const last = weeks.length - 1;
  const [step, setStep] = useState(last);
  const [playing, setPlaying] = useState(false);
  const [on, setOn] = useState<string | null>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const obs = new ResizeObserver(() => setW(el.clientWidth));
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  // The first time the map is reached it plays the two months once, so that it is clear what the dots do.
  useEffect(() => {
    const el = box.current;
    if (!el || last < 2 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const obs = new IntersectionObserver(([e]) => { if (!e.isIntersecting) return; obs.disconnect(); setStep(0); setPlaying(true); }, { threshold: 0.6 });
    obs.observe(el);
    return () => obs.disconnect();
  }, [last]);
  useEffect(() => {
    if (!playing) return;
    if (step >= last) { setPlaying(false); return; }
    const id = setTimeout(() => setStep((s) => s + 1), 650);
    return () => clearTimeout(id);
  }, [playing, step, last]);

  const h = w < 560 ? 420 : 500;
  const { x, y } = useMemo(() => {
    const xs = spots.flatMap((s) => s.trail.map((t) => t.x)), ys = spots.flatMap((s) => s.trail.map((t) => t.y));
    // Zero always has room on both sides, so no corner disappears.
    const span = (v: number[]) => { const lo = Math.min(...v, 0), hi = Math.max(...v, 0), room = (hi - lo || 1) * 0.14; return [Math.min(lo - room * 0.5, -room), Math.max(hi + room * 0.5, room)] as const; };
    const [x0, x1] = span(xs), [y0, y1] = span(ys);
    return { x: (v: number) => PAD + ((v - x0) / (x1 - x0)) * (w - PAD * 2), y: (v: number) => h - PAD - ((v - y0) / (y1 - y0)) * (h - PAD * 2) };
  }, [spots, w, h]);

  const at = (s: Spot) => s.trail[Math.max(0, s.trail.length - 1 - (last - step))];
  // Labels: beside the dot, nudged off each other; one that finds no room shows when pointed at.
  const placed = useMemo(() => {
    const taken: { l: number; r: number; t: number; b: number }[] = spots.map((s) => { const p = at(s); return { l: x(p.x) - 8, r: x(p.x) + 8, t: y(p.y) - 8, b: y(p.y) + 8 }; });
    const out = new Map<string, { x: number; y: number; end: boolean }>();
    spots.forEach((s, me) => {
      const p = at(s), wide = short(s.name).length * 6.6 + 4, cx = x(p.x), cy = y(p.y);
      for (const [dx, dy] of [[1, 0], [-1, 0], [1, -13], [1, 13], [-1, -13], [-1, 13]]) {
        const l = dx > 0 ? cx + 11 : cx - 11 - wide, spot = { l, r: l + wide, t: cy + dy - 7, b: cy + dy + 7 };
        if (spot.l < 2 || spot.r > w - 2 || spot.t < 2 || spot.b > h - 2) continue;
        if (taken.some((t, i) => i !== me && t.l < spot.r && t.r > spot.l && t.t < spot.b && t.b > spot.t)) continue;
        taken.push(spot);
        out.set(s.slug, { x: dx > 0 ? 11 : -11, y: dy + 4, end: dx < 0 });
        break;
      }
    });
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spots, step, w, h, x, y]);

  const zero = { x: x(0), y: y(0) };
  const active = spots.find((s) => s.slug === on) ?? null;
  const day = new Date(weeks[step]).toLocaleDateString("en-IN", { day: "numeric", month: "long", timeZone: "UTC" });
  const corners: { q: Quadrant; x: number; y: number; w: number; h: number; tx: number; ty: number; end: boolean }[] = [
    { q: "improving", x: 0, y: 0, w: zero.x, h: zero.y, tx: 14, ty: 24, end: false },
    { q: "leading", x: zero.x, y: 0, w: w - zero.x, h: zero.y, tx: w - 14, ty: 24, end: true },
    { q: "lagging", x: 0, y: zero.y, w: zero.x, h: h - zero.y, tx: 14, ty: h - 14, end: false },
    { q: "weakening", x: zero.x, y: zero.y, w: w - zero.x, h: h - zero.y, tx: w - 14, ty: h - 14, end: true },
  ];

  return (
    <div className="card overflow-hidden">
      <div ref={box} className="relative">
        <svg width={w} height={h} role="group" aria-label={`Rotation map on ${day}. The table below lists the same figures.`} className="block" onMouseLeave={() => setOn(null)}>
          {corners.map((c) => (
            <g key={c.q}>
              <rect x={c.x} y={c.y} width={c.w} height={c.h} className={PANEL[c.q]} />
              <text x={c.tx} y={c.ty} textAnchor={c.end ? "end" : "start"} className="fill-fg text-[14px] font-semibold">{QUADRANTS.find((q) => q.id === c.q)!.name}</text>
            </g>
          ))}
          <line x1={0} x2={w} y1={zero.y} y2={zero.y} className="stroke-border-strong" />
          <line x1={zero.x} x2={zero.x} y1={0} y2={h} className="stroke-border-strong" />
          {spots.map((s) => {
            const show = on ? s.slug === on : s.from !== null;
            const trail = s.trail.slice(0, Math.max(1, s.trail.length - (last - step)));
            return show && trail.length > 1 ? <polyline key={s.slug} points={trail.map((t) => `${x(t.x).toFixed(1)},${y(t.y).toFixed(1)}`).join(" ")} fill="none" strokeWidth={on ? 2 : 1.5} strokeLinejoin="round" strokeLinecap="round" className={on ? "stroke-mark" : "stroke-border-strong"} /> : null;
          })}
          {spots.map((s) => {
            const p = at(s), label = placed.get(s.slug), big = s.slug === on;
            return (
              <g key={s.slug} style={{ transform: `translate(${x(p.x)}px, ${y(p.y)}px)`, transition: "transform 600ms cubic-bezier(.2,.8,.2,1)", opacity: on && !big ? 0.35 : 1 }}>
                <a href={indexHref(s.slug)} aria-label={`${s.name}: ${QUADRANTS.find((q) => q.id === quadrantOf(p.x, p.y))!.name}, ${signed(p.x)} points over six months, ${signed(p.y)} this month`} onMouseEnter={() => setOn(s.slug)} onFocus={() => setOn(s.slug)} onBlur={() => setOn(null)}>
                  <circle r={16} fill="transparent" />
                  <circle r={big ? 8 : 6} strokeWidth={2.5} className={DOT[quadrantOf(p.x, p.y)]} />
                  {(label || big) && <text x={label?.x ?? 11} y={label?.y ?? 4} textAnchor={label?.end ? "end" : "start"} className={cn("text-[12px]", big ? "fill-fg font-semibold" : "fill-text-mid")}>{short(s.name)}</text>}
                </a>
              </g>
            );
          })}
        </svg>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-hairline px-4 py-3 text-sm">
        <button type="button" onClick={() => { if (playing) setPlaying(false); else { if (step >= last) setStep(0); setPlaying(true); } }} className="btn-ghost !min-h-8 !rounded-full !px-3 !py-1">
          {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}{playing ? "Pause" : "Replay two months"}
        </button>
        <input type="range" min={0} max={last} value={step} onChange={(e) => { setPlaying(false); setStep(Number(e.target.value)); }} aria-label="Week" aria-valuetext={day} className="w-36 accent-[rgb(var(--brand))]" />
        <span className="tabular-nums t-mid">{step === last ? `Now, ${day}` : day}</span>
        <p className="basis-full t-muted sm:ml-auto sm:basis-auto" aria-live="polite">
          {active ? <><Link href={indexHref(active.slug)} className="font-medium text-fg">{active.name}</Link>: {signed(at(active).x)} points over six months, {signed(at(active).y)} this month</> : "Lines show who changed corner in the past month"}
        </p>
      </div>
    </div>
  );
}
