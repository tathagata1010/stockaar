"use client";

import Link from "next/link";
import { Eraser } from "lucide-react";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { RecordTable } from "@/components/market/RecordTable";
import { ShareLink } from "@/components/ShareLink";
import { MoreItems } from "@/components/ui/More";
import { StockLogo } from "@/components/StockLogo";
import { Delta } from "@/components/ui/StockCells";
import { findMatches, loadPack, PERIODS, PRESETS, resample, shapeRecord, unit, writeShape, type Loaded, type Period } from "@/lib/shapes";
import { cn } from "@/lib/utils";

const W = 480, H = 240, EDGE = 14;
const COLS = 96;
const px = (i: number, n: number) => EDGE + (i / (n - 1)) * (W - EDGE * 2);
const py = (v: number) => H - EDGE - v * (H - EDGE * 2);
const path = (line: number[], w = W, h = H, edge = EDGE) => line.map((v, i) => `${i ? "L" : "M"}${(edge + (i / (line.length - 1)) * (w - edge * 2)).toFixed(1)} ${(h - edge - v * (h - edge * 2)).toFixed(1)}`).join("");

export function ShapeFinder({ start, startPeriod }: { start: number[] | null; startPeriod: Period }) {
  const [line, setLine] = useState<number[]>(start ?? PRESETS[1].line);
  const [preset, setPreset] = useState<string | null>(start ? null : PRESETS[1].id);
  const [period, setPeriod] = useState<Period>(startPeriod);
  const [bigOnly, setBigOnly] = useState(false);
  const [data, setData] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState(false);
  const [try_, setTry] = useState(0);

  useEffect(() => {
    let live = true;
    setFailed(false);
    fetch("/api/shapes").then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status))))).then((j) => { if (live) setData(loadPack(j.data)); }).catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [try_]);

  const shown = useDeferredValue(line);
  const matches = useMemo(() => (data && shown.length > 1 ? findMatches(data, shown, period, { bigOnly }) : []), [data, shown, period, bigOnly]);
  const record = useMemo(() => (data && shown.length > 1 ? shapeRecord(data, shown, period) : null), [data, shown, period]);
  // The address always describes what is on screen, so it can be shared or reopened.
  useEffect(() => {
    if (line.length < 2) return;
    const id = setTimeout(() => window.history.replaceState(window.history.state, "", `/shapes?d=${writeShape(line)}&over=${period}`), 300);
    return () => clearTimeout(id);
  }, [line, period]);

  const over = PERIODS.find((p) => p.id === period)!.label;
  return (
    <div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,560px)_1fr]">
        <div>
          <Pad line={line} onDraw={(l) => { setLine(l); setPreset(null); }} />
          <p className="mt-2 text-sm t-muted">Drag across the box to draw, from left to right.</p>
        </div>
        <div className="space-y-5">
          <fieldset>
            <legend className="t-label">Or start from a shape</legend>
            <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4">
              {PRESETS.map((p) => (
                <button key={p.id} type="button" aria-pressed={preset === p.id} onClick={() => { setLine(p.line); setPreset(p.id); }} className={cn("card flex flex-col items-center gap-1 px-2 py-2.5 text-center text-xs font-medium", preset === p.id ? "border-brand ring-1 ring-brand" : "t-mid hover:border-border-strong")}>
                  <svg viewBox="0 0 64 32" aria-hidden className="h-8 w-16"><path d={path(p.line, 64, 32, 3)} fill="none" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" className="stroke-brand" /></svg>
                  {p.name}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="t-label">Over the last</legend>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {PERIODS.map((p) => <button key={p.id} type="button" aria-pressed={p.id === period} onClick={() => setPeriod(p.id)} className="pill">{p.label}</button>)}
            </div>
          </fieldset>
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={bigOnly} onChange={(e) => setBigOnly(e.target.checked)} className="h-4 w-4 accent-[rgb(var(--brand))]" />Only the 200 most traded</label>
            <ShareLink title="Stocks with this chart shape" />
          </div>
        </div>
      </div>

      <section aria-labelledby="matches" className="mt-10">
        <h2 id="matches" className="t-h2">Closest charts over the last {over}</h2>
        <div aria-live="polite" className="sr-only">{data ? `${matches.length} matches` : "Loading prices"}</div>
        {failed ? (
          <p className="mt-3 card p-5 text-sm">The prices did not load. <button type="button" onClick={() => setTry((n) => n + 1)} className="font-medium underline underline-offset-4">Try again</button></p>
        ) : !data ? (
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{Array.from({ length: 8 }, (_, i) => <div key={i} className="h-40 rounded-lg shimmer" />)}</div>
        ) : matches.length === 0 ? (
          <p className="mt-3 card p-5 text-sm t-mid">Nothing looks like this over {over}. Try a longer or shorter period, or a simpler line.</p>
        ) : (
          <MoreItems key={`${period}${preset}${bigOnly}`} first={8} className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {matches.map((m) => (
              <li key={m.s} className="min-w-0">
                <Link href={`/stock/${encodeURIComponent(m.s)}`} className="card block h-full p-3 sm:p-4">
                  <span className="flex items-center gap-2.5"><StockLogo symbol={m.s} size="xs" /><span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{m.s}</span><span className="block truncate text-xs t-muted">{m.n}</span></span><span className="chip tabular-nums max-sm:hidden">{m.match}% alike</span></span>
                  <Overlay line={m.line} drawn={shown} />
                  <span className="flex items-center justify-between text-sm"><span className="t-muted"><span className="max-sm:hidden">{over}</span><span className="sm:hidden">{m.match}% alike</span></span><Delta value={m.change} /></span>
                </Link>
              </li>
            ))}
          </MoreItems>
        )}
      </section>

      {record?.any && (
        <section aria-labelledby="after" className="mt-8">
          <h2 id="after" className="t-h2">What did this shape lead to?</h2>
          <p className="mb-4 mt-1 max-w-3xl text-sm t-mid">
            {!record.shape ? "It turned up too rarely in the past year to say anything useful."
              : Math.abs(record.shape.up - record.any.up) < 5 ? `Not much. After a chart like this, stocks beat the market ${record.shape.up}% of the time over the next month. For any stock on any day it was ${record.any.up}%.`
              : `After a chart like this, stocks beat the market ${record.shape.up}% of the time over the next month, against ${record.any.up}% for any stock on any day.`}
          </p>
          <RecordTable kind="Chart" share="Beat the market" unit="Cases" any={record.any} anyLabel="Any stock, any day" rows={[{ id: "shape", label: "Looked like your drawing", record: record.shape }]} />
          <p className="mt-2 max-w-3xl t-caption">Charts at least 90% alike over the past year, each followed for 21 sessions, less the return of the Nifty 500. One year is a short test and shapes repeat by chance. The match is the correlation between your line and the price, both cut to 32 points.</p>
        </section>
      )}
    </div>
  );
}

/** The drawing box. One height is kept for each column the pointer passes, and gaps are joined up. */
function Pad({ line, onDraw }: { line: number[]; onDraw: (line: number[]) => void }) {
  const svg = useRef<SVGSVGElement>(null);
  const marks = useRef<(number | null)[] | null>(null);
  const before = useRef<{ col: number; v: number } | null>(null);
  const [drawing, setDrawing] = useState<string | null>(null);

  const mark = (e: React.PointerEvent) => {
    const box = svg.current!.getBoundingClientRect();
    const col = Math.max(0, Math.min(COLS - 1, Math.round((((e.clientX - box.left) / box.width) * W - EDGE) / (W - EDGE * 2) * (COLS - 1))));
    const v = Math.max(0, Math.min(1, (H - EDGE - ((e.clientY - box.top) / box.height) * H) / (H - EDGE * 2)));
    const last = before.current, m = marks.current!;
    if (last && Math.abs(col - last.col) > 1) for (let c = Math.min(col, last.col) + 1; c < Math.max(col, last.col); c++) m[c] = last.v + ((v - last.v) * (c - last.col)) / (col - last.col);
    m[col] = v;
    before.current = { col, v };
    setDrawing(m.flatMap((x, i) => (x === null ? [] : [`${px(i, COLS).toFixed(1)},${py(x).toFixed(1)}`])).join(" "));
  };
  const finish = () => {
    const m = marks.current;
    marks.current = null; before.current = null;
    setDrawing(null);
    const drawn = m?.filter((v): v is number => v !== null) ?? [];
    // A tap or a level line has no shape to look for.
    if (drawn.length >= 8 && unit(drawn) && Math.max(...drawn) - Math.min(...drawn) > 0.05) onDraw(resample(drawn, 48));
  };
  return (
    <div className="card relative overflow-hidden">
      <svg ref={svg} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Drawing box. The shapes beside it can be chosen with the keyboard." className="block w-full cursor-crosshair touch-none select-none"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); marks.current = Array(COLS).fill(null); before.current = null; mark(e); }}
        onPointerMove={(e) => { if (marks.current) mark(e); }} onPointerUp={finish} onPointerCancel={finish}>
        {[0.25, 0.5, 0.75].map((v) => <line key={v} x1={0} x2={W} y1={py(v)} y2={py(v)} className="stroke-hairline" strokeDasharray="3 5" />)}
        {[1, 2, 3].map((i) => <line key={i} x1={(W / 4) * i} x2={(W / 4) * i} y1={0} y2={H} className="stroke-hairline" strokeDasharray="3 5" />)}
        {drawing !== null ? <polyline points={drawing} fill="none" strokeWidth={4} strokeLinejoin="round" strokeLinecap="round" className="stroke-mark" />
          : <path d={path(line)} fill="none" strokeWidth={4} strokeLinejoin="round" strokeLinecap="round" className="stroke-mark" />}
      </svg>
      <button type="button" onClick={() => onDraw(PRESETS[0].line)} className="absolute bottom-2 right-2 inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium t-mid hover:text-fg"><Eraser className="h-3.5 w-3.5" />Start again</button>
    </div>
  );
}

/** The stock in ink over the drawing in marigold, both fitted to the same box. */
function Overlay({ line, drawn }: { line: number[]; drawn: number[] }) {
  const fit = (l: number[]) => { const lo = Math.min(...l), hi = Math.max(...l); return l.map((v) => (v - lo) / (hi - lo || 1)); };
  return (
    <svg viewBox="0 0 200 80" aria-hidden className="my-2 w-full">
      <path d={path(fit(resample(drawn)), 200, 80, 5)} fill="none" strokeWidth={5} strokeLinejoin="round" strokeLinecap="round" className="stroke-mark/40" />
      <path d={path(fit(line), 200, 80, 5)} fill="none" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" className="stroke-brand" />
    </svg>
  );
}
