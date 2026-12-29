"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { readInks, useCanvas } from "@/components/anim/canvas";
import { PlayBar, usePlayback } from "@/components/anim/Playback";
import { StockLogo } from "@/components/StockLogo";
import type { MarketYear } from "@/lib/market-year";
import { along, LEVELS, levelOf, SAME } from "@/lib/market-year-scale";
import { cn, formatPct } from "@/lib/utils";

const TICKS: [number, string][] = [[-50, "Halved"], [-20, "−20%"], [0, "No change"], [20, "+20%"], [50, "+50%"], [100, "Doubled"]];
const day = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const month = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { month: "short", year: "numeric", timeZone: "UTC" });
/** The first stretch of the film: everyone leaves the hive. */
const LEAVE = 0.09;

/** A year of the market in fifteen seconds. Each dot is one company: it sets out from the middle and moves right as its price rises, left as it falls. */
export function YearSwarm() {
  const [year, setYear] = useState<MarketYear | null | undefined>(), [picked, setPicked] = useState<number | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null), date = useRef<HTMLSpanElement>(null), says = useRef<HTMLSpanElement>(null), upBar = useRef<HTMLSpanElement>(null), index = useRef<HTMLSpanElement>(null);
  const load = useRef<HTMLDivElement>(null), spots = useRef<{ x: Float32Array; y: Float32Array }>({ x: new Float32Array(0), y: new Float32Array(0) });

  // Asked for only when the picture is near, since many visitors come for the figures above it.
  useEffect(() => {
    const look = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      look.disconnect();
      fetch("/api/market-year").then((r) => (r.ok ? r.json() : null)).then((b) => setYear(b?.data ?? null)).catch(() => setYear(null));
    }, { rootMargin: "400px" });
    look.observe(load.current!);
    return () => look.disconnect();
  }, []);

  const size = useCanvas(canvas, () => film.again());
  /** Where every company stands in every week, worked out once for each size. */
  const plan = useMemo(() => {
    if (!year || !size) return null;
    const n = year.rows.length, weeks = year.weeks.length, { w, h } = size, top = 8, foot = 26, room = h - top - foot, mid = top + room / 2, side = 8;
    const levels = year.rows.map((r) => [...r.c].map(levelOf)), step = (w - side * 2) / (LEVELS - 1);
    // The busiest companies stand nearest the middle line, so a newcomer never pushes the others about.
    const place = Array.from({ length: weeks }, (_, k) => { const count = new Array<number>(LEVELS).fill(0), at = levels.map((l) => count[l[k]]++); return { tall: Math.max(...count), at }; });
    // Crowded weeks need smaller dots. The size drifts from week to week rather than jumping.
    const fits = place.map(({ tall }, k) => Math.min(step * 0.96, k ? room / tall : Infinity, 11)), dots = fits.map((d, k) => Math.min(d, fits.slice(Math.max(0, k - 2), k + 3).reduce((a, b) => a + b, 0) / fits.slice(Math.max(0, k - 2), k + 3).length)), inks = readInks();
    const x = place.map((_, k) => Float32Array.from(levels, (l) => side + l[k] * step)), y = place.map(({ at }, k) => Float32Array.from(at, (a) => mid + (a % 2 ? 1 : -1) * Math.ceil(a / 2) * dots[k]));
    // Before the first week everyone is together, packed as seeds are in a sunflower.
    const near = Math.min(3.4, (room / 2 - 6) / Math.sqrt(n));
    dots[0] = near * 1.75;
    x[0] = Float32Array.from({ length: n }, (_, i) => side + SAME * step + Math.cos(i * 2.39996) * Math.sqrt(i) * near); y[0] = Float32Array.from({ length: n }, (_, i) => mid + Math.sin(i * 2.39996) * Math.sqrt(i) * near);
    const up = place.map((_, k) => levels.filter((l) => l[k] > SAME).length);
    return { n, weeks, x, y, up, levels, r: dots.map((d) => d * 0.45), inks, zero: side + SAME * step, foot: h - foot, ticks: TICKS.filter(([pct]) => w > 460 || (pct !== 50 && (pct !== -20 || w > 340))).map(([pct, label]) => ({ x: side + along(pct) * (w - side * 2), label: pct === 100 ? (w > 460 ? "Doubled or more" : "Doubled+") : label })) };
  }, [year, size]);

  const film = usePlayback((p) => {
    const g = canvas.current?.getContext("2d");
    if (!g || !plan || !year || !size) return;
    const f = p < LEAVE ? (1 - (1 - p / LEAVE) ** 3) : 1 + ((p - LEAVE) / (1 - LEAVE)) * (plan.weeks - 2), k = Math.min(plan.weeks - 2, Math.floor(f)), t = f - k, dpr = canvas.current!.width / size.w;
    if (spots.current.x.length !== plan.n) spots.current = { x: new Float32Array(plan.n), y: new Float32Array(plan.n) };
    const { x, y } = spots.current, r = plan.r[k] + (plan.r[k + 1] - plan.r[k]) * t;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, size.w, size.h);
    g.strokeStyle = `rgb(${plan.inks.soft.join(",")})`; g.lineWidth = 1; g.setLineDash([3, 4]); g.beginPath(); g.moveTo(plan.zero, 2); g.lineTo(plan.zero, plan.foot); g.stroke(); g.setLineDash([]);
    const near = Math.round(f);
    for (const side of ["up", "down"] as const) {
      g.fillStyle = `rgb(${plan.inks[side].join(",")})`; g.globalAlpha = 0.82; g.beginPath();
      for (let i = 0; i < plan.n; i++) {
        if ((plan.levels[i][near] > SAME) !== (side === "up")) continue;
        x[i] = plan.x[k][i] + (plan.x[k + 1][i] - plan.x[k][i]) * t; y[i] = plan.y[k][i] + (plan.y[k + 1][i] - plan.y[k][i]) * t;
        g.moveTo(x[i] + r, y[i]); g.arc(x[i], y[i], r, 0, 7);
      }
      g.fill();
    }
    g.globalAlpha = 1;
    if (picked !== null) { g.strokeStyle = `rgb(${plan.inks.mark.join(",")})`; g.lineWidth = 2.5; g.beginPath(); g.arc(x[picked], y[picked], r + 4, 0, 7); g.stroke(); }
    const share = Math.round((plan.up[near] / plan.n) * 100), rose = year.nifty[near];
    if (date.current) date.current.textContent = day(year.weeks[near]);
    if (says.current) says.current.textContent = near === 0 ? `${plan.n} companies set out` : `${share}% are above where they began`;
    if (upBar.current) upBar.current.style.width = `${near === 0 ? 50 : share}%`;
    if (index.current) index.current.textContent = rose === undefined ? "" : `Nifty 50 ${rose > 0 ? "+" : rose < 0 ? "−" : ""}${Math.abs(rose).toFixed(1)}%`;
  }, 15, { ready: !!plan });
  useEffect(() => { if (plan) film.again(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [plan, picked]);

  const pick = (e: { clientX: number; clientY: number }, slack: number) => {
    if (!plan) return;
    const b = canvas.current!.getBoundingClientRect(), px = e.clientX - b.left, py = e.clientY - b.top;
    let best: number | null = null, near = slack;
    for (let i = 0; i < plan.n; i++) { const d = Math.hypot(spots.current.x[i] - px, spots.current.y[i] - py); if (d < near) { near = d; best = i; } }
    setPicked(best);
  };
  if (year === null) return <p className="text-sm t-muted">The year could not be loaded. Try again in a few minutes.</p>;
  const row = picked !== null ? year?.rows[picked] : undefined;
  return (
    <div ref={load}>
      <div ref={film.box}>
        <div className="flex flex-wrap items-baseline justify-between gap-x-4">
          <p className="text-xl font-semibold tabular-nums tracking-tight sm:text-2xl"><span ref={says}>&nbsp;</span></p>
          <p className="text-sm tabular-nums t-mid"><span ref={date} className="font-medium text-fg" /> · <span ref={index} /></p>
        </div>
        <div aria-hidden className="mt-3 flex h-2 overflow-hidden rounded-full bg-danger/80"><span ref={upBar} className="ml-auto border-l-2 border-card bg-accent" style={{ width: "50%" }} /></div>
        <div className="relative mt-3">
          <canvas ref={canvas} role="img" aria-label="Every company as a dot, placed by how far its price has moved over the year" className={cn("block h-[260px] w-full touch-pan-y sm:h-[340px]", !year && "rounded-lg shimmer")} onClick={(e) => pick(e, 18)} onPointerMove={(e) => { if (e.pointerType === "mouse" && !film.playing) pick(e, 8); }} />
          {plan?.ticks.map((t) => <span key={t.label} aria-hidden className="absolute bottom-0 -translate-x-1/2 on-chart whitespace-nowrap t-muted" style={{ left: Math.max(22, Math.min(size!.w - (size!.w > 460 ? 46 : 28), t.x)) }}>{t.label}</span>)}
        </div>
      </div>
      <PlayBar film={film} from={year ? month(year.weeks[0]) : ""} to={year ? month(year.weeks.at(-1)!) : ""} label="Week of the year" className={cn("mt-2", !year && "invisible")} />
      <div className="mt-2 flex min-h-11 items-center" aria-live="polite">
        {row ? (
          <Link href={`/stock/${encodeURIComponent(row.s)}`} className="flex min-w-0 items-center gap-2.5 text-sm"><StockLogo symbol={row.s} size="sm" /><span className="font-medium underline underline-offset-4">{row.s}</span><span className={cn("tabular-nums", row.r >= 0 ? "text-accent" : "text-danger")}>{formatPct(row.r)}</span><span className="t-muted">over the whole year</span></Link>
        ) : <p className="text-sm t-muted">Each dot is a company. Tap one to see which.</p>}
      </div>
    </div>
  );
}
