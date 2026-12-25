"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef } from "react";
import { readInks, useCanvas } from "@/components/anim/canvas";
import { PlayBar, usePlayback } from "@/components/anim/Playback";
import { StockLogo } from "@/components/StockLogo";
import { MONEY, worthOf, type Basket } from "@/lib/basket";

const EACH = 500, FOOT = 8, TOP = 26;
const rupees = (v: number) => `₹${Math.round(v).toLocaleString("en-IN")}`;
const month = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { month: "short", year: "numeric", timeZone: "UTC" });

/** The money itself: a pile of dots for each company, growing and shrinking through the year. */
export function BasketPlay({ basket }: { basket: Basket }) {
  const canvas = useRef<HTMLCanvasElement>(null), heads = useRef<(HTMLSpanElement | null)[]>([]), sums = useRef<(HTMLSpanElement | null)[]>([]), bars = useRef<(HTMLSpanElement | null)[]>([]), date = useRef<HTMLParagraphElement>(null);
  const size = useCanvas(canvas, () => film.again()), worth = useMemo(() => worthOf(basket), [basket]), nifty = useMemo(() => basket.nifty.map((v) => v * MONEY), [basket]), top = Math.max(...worth, ...nifty);
  const plan = useMemo(() => {
    if (!size) return null;
    const { w, h } = size, n = basket.rows.length, step = w / n, start = MONEY / n / EACH, tall = Math.max(...basket.rows.flatMap((r) => r.v)) * start;
    let d = 15;
    while (d > 2.5 && Math.ceil(tall / Math.max(1, Math.floor((step * 0.78) / d))) * d > h - TOP - FOOT) d -= 0.25;
    const across = Math.max(1, Math.floor((step * 0.78) / d));
    return { w, h, step, d, across, start, floor: h - FOOT, line: h - FOOT - (start / across) * d, inks: readInks() };
  }, [size, basket]);
  const film = usePlayback((p) => {
    const g = canvas.current?.getContext("2d");
    if (!g || !plan) return;
    const { w, h, step, d, across, start, floor, line, inks } = plan, f = p * (basket.weeks.length - 1), k = Math.min(basket.weeks.length - 2, Math.floor(f)), t = f - k, at = (v: number[]) => v[k] + (v[k + 1] - v[k]) * t, dpr = canvas.current!.width / w;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    basket.rows.forEach((r, i) => {
      const v = at(r.v), dots = v * start, x0 = step * (i + 0.5) - ((across - 1) * d) / 2;
      g.fillStyle = `rgb(${inks[v >= 1 ? "up" : "down"].join(",")})`;
      for (let j = 0; j < dots; j++) {
        g.globalAlpha = Math.min(1, dots - j) * 0.9;
        g.beginPath(); g.arc(x0 + (j % across) * d, floor - d / 2 - Math.floor(j / across) * d, d * 0.42, 0, 7); g.fill();
      }
      const head = heads.current[i];
      if (head) { head.textContent = rupees(v * (MONEY / basket.rows.length)); head.style.top = `${Math.max(0, floor - Math.ceil(dots / across) * d - 21)}px`; }
    });
    g.globalAlpha = 1; g.strokeStyle = `rgb(${inks.fg.join(",")})`; g.lineWidth = 1; g.setLineDash([3, 4]); g.beginPath(); g.moveTo(0, line); g.lineTo(w, line); g.stroke(); g.setLineDash([]);
    [worth, nifty].forEach((list, i) => { if (!list.length) return; const v = at(list); if (sums.current[i]) sums.current[i]!.textContent = rupees(v); if (bars.current[i]) bars.current[i]!.style.width = `${(v / top) * 100}%`; });
    if (date.current) date.current.textContent = new Date(basket.weeks[Math.round(f)]).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  }, 9, { ready: !!plan });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (plan) film.again(); }, [plan]);
  return (
    <div ref={film.box}>
      <div className="grid gap-2">
        {["Your basket", "Nifty 50"].map((name, i) => (
          <div key={name} className="grid grid-cols-[88px_minmax(0,1fr)_96px] items-center gap-3 text-sm">
            <span className={i ? "t-mid" : "font-semibold"}>{name}</span>
            <span className="h-4 overflow-hidden rounded bg-bg-2"><span ref={(e) => { bars.current[i] = e; }} className={`block h-full rounded ${i ? "bg-border-strong" : "bg-d1"}`} /></span>
            <span ref={(e) => { sums.current[i] = e; }} className="text-right font-semibold tabular-nums" />
          </div>
        ))}
      </div>
      <p ref={date} className="mt-4 text-sm tabular-nums t-mid">&nbsp;</p>
      <div className="relative">
        <canvas ref={canvas} role="img" aria-label={basket.rows.map((r) => `${r.n}: ${rupees((MONEY / basket.rows.length) * r.v.at(-1)!)}`).join("; ")} className="block h-[260px] w-full sm:h-[320px]" />
        {plan && basket.rows.map((r, i) => <span key={r.s} ref={(e) => { heads.current[i] = e; }} aria-hidden className={`pointer-events-none absolute z-10 bg-card/90 text-center font-medium tabular-nums ${basket.rows.length > 6 ? "text-[10px] sm:text-xs" : "text-xs sm:text-sm"}`} style={{ left: plan.step * i, width: plan.step }} />)}
      </div>
      <div className="grid" style={{ gridTemplateColumns: `repeat(${basket.rows.length}, minmax(0, 1fr))` }}>
        {basket.rows.map((r) => <Link key={r.s} href={`/stock/${encodeURIComponent(r.s)}`} className="flex min-h-11 flex-col items-center gap-1 pt-1 text-center"><StockLogo symbol={r.s} size="sm" /><span className="w-full truncate px-0.5 text-xs t-mid">{r.n.split(" ")[0]}</span></Link>)}
      </div>
      <PlayBar film={film} from={month(basket.weeks[0])} to={month(basket.weeks.at(-1)!)} label="Week of the year" className="mt-3" />
      <p className="mt-1 text-xs t-muted">Each dot is ₹{EACH}. The dashed line is what went into each company.</p>
    </div>
  );
}
