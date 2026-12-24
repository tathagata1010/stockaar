"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { usePulse } from "@/lib/live";
import { treemap } from "@/lib/treemap";
import { cn, formatCompactINR, formatINR, formatPct } from "@/lib/utils";

export type MapStock = { s: string; n: string; sec: string; mc: number; p: number | null; d: number | null; r1m: number | null; r3m: number | null; r1y: number | null; st: number | null };

const MODES = [
  { id: "d", label: "Today", full: 3 },
  { id: "r1m", label: "1 month", full: 12 },
  { id: "r3m", label: "3 months", full: 25 },
  { id: "r1y", label: "1 year", full: 50 },
  { id: "st", label: "Strength", full: 99 },
] as const;
type Mode = (typeof MODES)[number];

const LABEL = 18;

/** Green for up and red for down, deeper the bigger the move. Strength runs from 1 to 99 around its middle. */
function tone(s: MapStock, mode: Mode): { background: string; light: boolean } {
  const v = s[mode.id];
  if (v === null) return { background: "rgb(var(--border))", light: false };
  const x = mode.id === "st" ? (v - 50) / 49 : Math.max(-1, Math.min(1, v / mode.full));
  const depth = 0.12 + Math.abs(x) * 0.78;
  return { background: `rgb(var(--${x >= 0 ? "accent" : "danger"}) / ${depth.toFixed(2)})`, light: depth > 0.5 };
}
const text = (s: MapStock, mode: Mode) => (s[mode.id] === null ? "No data" : mode.id === "st" ? `Strength ${s.st}` : formatPct(s[mode.id]!));

export function MarketMap({ stocks }: { stocks: MapStock[] }) {
  const router = useRouter();
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [mode, setMode] = useState<Mode>(MODES[0]);
  const [active, setActive] = useState<MapStock | null>(null);
  const pulse = usePulse();
  /** The same company at its latest price. Sizes stay put, so no box moves under a finger. */
  const latest = (s: MapStock): MapStock => { const t = pulse?.stocks[s.s]; return t ? { ...s, p: t[0], d: t[1] } : s; };

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const obs = new ResizeObserver(measure);
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const shown = active && latest(active);

  const sectors = useMemo(() => {
    const by = new Map<string, MapStock[]>();
    for (const s of stocks) by.set(s.sec, [...(by.get(s.sec) ?? []), s]);
    const groups = [...by].map(([name, list]) => ({ name, list, total: list.reduce((t, s) => t + s.mc, 0) }));
    return treemap(groups, (g) => g.total, { x: 0, y: 0, w: size.w, h: size.h }).map(({ item, box }) => {
      const label = box.h > 50 && box.w > 50 ? LABEL : 0;
      return { ...item, box, label, cells: treemap(item.list, (s) => s.mc, { x: 1, y: label, w: box.w - 2, h: box.h - label - 1 }) };
    });
  }, [stocks, size]);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Colour by" className="flex overflow-hidden rounded-md border border-border">
          {MODES.map((m) => (
            <button key={m.id} type="button" aria-pressed={mode.id === m.id} onClick={() => setMode(m)} className={cn("h-9 whitespace-nowrap px-2 text-sm sm:px-3", mode.id === m.id ? "bg-brand font-medium text-brand-fg" : "hover:bg-bg-2")}>{m.label}</button>
          ))}
        </div>
        <p aria-live="polite" className="min-h-5 text-sm tabular-nums t-mid">
          {shown ? <><span className="font-medium text-fg">{shown.n}</span> {shown.p !== null && formatINR(shown.p)} · {text(shown, mode)} · {formatCompactINR(shown.mc)}</> : "Point at a box for details. Tap or click to open the stock."}
        </p>
      </div>
      <div ref={ref} className="relative mt-3 h-[760px] w-full overflow-hidden rounded-lg bg-border sm:h-[680px]" onMouseLeave={() => setActive(null)}>
        {sectors.map((g, i) => (
          <div key={g.name} className="tile-in absolute overflow-hidden bg-bg" style={{ ["--i" as string]: i, left: g.box.x, top: g.box.y, width: g.box.w - 2, height: g.box.h - 2 }}>
            {g.label > 0 && <div className="truncate px-1 text-xs font-medium leading-[18px]">{g.name}</div>}
            {g.cells.map(({ item, box }) => {
              const s = latest(item);
              const t = tone(s, mode);
              const fits = box.w > 44 && box.h > 22;
              return (
                <button
                  key={s.s}
                  type="button"
                  tabIndex={fits ? 0 : -1}
                  aria-label={`${s.n}, ${text(s, mode)}`}
                  onMouseEnter={() => setActive(item)}
                  onFocus={() => setActive(item)}
                  onClick={() => router.push(`/stock/${s.s}`)}
                  className={cn("absolute overflow-hidden border border-bg text-left transition-[background-color] duration-700 hover:border-fg focus-visible:z-10", t.light ? "text-white dark:text-black" : "text-fg")}
                  style={{ left: box.x, top: box.y, width: box.w, height: box.h, background: t.background }}
                >
                  {fits && (
                    <span className="block px-1 pt-0.5 leading-tight" style={{ fontSize: Math.max(11, Math.min(20, box.w / 7)) }}>
                      <span className="block truncate font-semibold">{s.s}</span>
                      {box.h > 40 && <span className="block truncate text-[0.85em] tabular-nums">{mode.id === "st" ? s.st : text(s, mode)}</span>}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
