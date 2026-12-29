"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ComposedChart, LineChart, Area, Line, Bar, XAxis, YAxis, Tooltip,
  ResponsiveContainer, ReferenceLine, ReferenceDot,
} from "recharts";
import { cn, formatINR, formatPct } from "@/lib/utils";
import { startOfIstDay } from "@/lib/constants";
import { useTick } from "@/lib/live";
import { CHART_COLORS } from "@/lib/chart-theme";
import { useChartTheme } from "@/lib/hooks/useChartTheme";
import { computeSMA, computeRsiSeries } from "@/lib/technicals";

const RANGES = [
  { key: "1d",  label: "1D" },
  { key: "5d",  label: "5D" },
  { key: "1mo", label: "1M" },
  { key: "3mo", label: "3M" },
  { key: "6mo", label: "6M" },
  { key: "1y",  label: "1Y" },
  { key: "5y",  label: "5Y" },
] as const;

type Range = typeof RANGES[number]["key"];
type Point = { t: number; p: number; v?: number };

export type ChartMarker = {
  t: number;
  label: string;
  kind: "dividend" | "split" | "call";
};

type Toggles = {
  ma20: boolean;
  ma50: boolean;
  ma200: boolean;
  volume: boolean;
  rsi: boolean;
};

const DEFAULT_TOGGLES: Toggles = {
  // The same two averages that decide the "Price trend" shown below the chart.
  ma20: false, ma50: true, ma200: true, volume: false, rsi: false,
};

const TOGGLE_STORAGE_KEY = "stockaar:chart-toggles:v2";

export function PriceChartAdvanced({
  symbol,
  exchange,
  markers: markersProp,
  events,
}: {
  symbol: string;
  exchange: "NSE" | "BSE";
  markers?: ChartMarker[];
  /** Marks added to the dividends and splits this component looks up itself. */
  events?: ChartMarker[];
}) {
  const [range, setRange] = useState<Range>("1y");
  const [past, setPoints] = useState<Point[]>([]), tick = useTick(exchange === "NSE" ? symbol : "");
  // The line ends at the price in the head of the page, so the two always agree.
  const points = useMemo(() => {
    const end = past.at(-1), now = Date.now();
    if (!tick || !end || end.p === tick[0]) return past;
    return startOfIstDay(end.t) === startOfIstDay(now) ? [...past.slice(0, -1), { ...end, p: tick[0] }] : [...past, { t: now, p: tick[0] }];
  }, [past, tick]);
  const [prevClose, setPrevClose] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toggles, setToggles] = useState<Toggles>(DEFAULT_TOGGLES);
  const [fetchedMarkers, setFetchedMarkers] = useState<ChartMarker[] | null>(null);
  const markers = useMemo(() => [...(markersProp ?? fetchedMarkers ?? []), ...(events ?? [])], [markersProp, fetchedMarkers, events]);

  useEffect(() => {
    if (markersProp) return;
    const ctrl = new AbortController();
    fetch(`/api/stocks/${symbol}/corporate-actions?exchange=${exchange}`, { signal: ctrl.signal })
      .then((r) => r.json())
      .then((d) => {
        const actions = d?.data;
        if (!actions) return;
        const out: ChartMarker[] = [];
        for (const div of actions.dividends ?? []) {
          out.push({ t: div.date, kind: "dividend", label: `Dividend ₹${Number(div.amount).toFixed(2)}` });
        }
        for (const sp of actions.splits ?? []) {
          out.push({ t: sp.date, kind: "split", label: `Split ${sp.numerator}:${sp.denominator}` });
        }
        setFetchedMarkers(out);
      })
      .catch(() => {});
    return () => ctrl.abort();
  }, [symbol, exchange, markersProp]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(TOGGLE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<Toggles>;
        setToggles({ ...DEFAULT_TOGGLES, ...parsed });
      }
    } catch {}
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(TOGGLE_STORAGE_KEY, JSON.stringify(toggles));
    } catch {}
  }, [toggles]);

  useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true);
    setError(null);
    const url = `/api/stocks/${symbol}/history?range=${range}&exchange=${exchange}`;
    fetch(url, { signal: ctrl.signal })
      .then((r) => r.json())
      .then((d) => {
        if (d.error) { setError(d.error); setPoints([]); return; }
        setPoints(d.data.points);
        setPrevClose(d.data.previousClose);
      })
      .catch((e) => { if (e.name !== "AbortError") setError(e.message); })
      .finally(() => setLoading(false));
    return () => ctrl.abort();
  }, [symbol, exchange, range]);

  const enriched = useMemo(() => {
    if (points.length === 0) return [];
    const closes = points.map((p) => p.p);
    const ma20 = computeSMA(closes, 20);
    const ma50 = computeSMA(closes, 50);
    const ma200 = computeSMA(closes, 200);
    const rsi = computeRsiSeries(closes, 14);
    return points.map((p, i) => ({
      t: p.t,
      p: p.p,
      v: p.v ?? 0,
      ma20: ma20[i],
      ma50: ma50[i],
      ma200: ma200[i],
      rsi: rsi[i],
    }));
  }, [points]);

  const { open, last, change, changePct, up } = useMemo(() => {
    if (points.length < 2) return { open: 0, last: 0, change: 0, changePct: 0, up: true };
    const o = range === "1d" ? (prevClose ?? points[0].p) : points[0].p;
    const l = points[points.length - 1].p;
    const c = l - o;
    return { open: o, last: l, change: c, changePct: o ? (c / o) * 100 : 0, up: c >= 0 };
  }, [points, prevClose, range]);

  const stroke = up ? CHART_COLORS.accent : CHART_COLORS.danger;
  const { colors, tooltipStyle, itemStyle, labelStyle } = useChartTheme();

  const showMA200 = points.length >= 200;
  const ma200Disabled = !showMA200;
  const hasVolume = points.some((p) => p.v && p.v > 0);

  const inRangeMarkers = useMemo(() => {
    if (!markers || !markers.length || !points.length) return [];
    const min = points[0].t;
    const max = points[points.length - 1].t;
    return markers.filter((m) => m.t >= min && m.t <= max);
  }, [markers, points]);

  return (
    <div className="card p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="t-h3">Price</h2>
          {points.length > 1 && (
            <p className="mt-0.5 text-sm">
              <span className={cn("font-medium tabular-nums", up ? "text-accent" : "text-danger")}>{formatPct(changePct)}</span>{" "}
              <span className="t-mid">{range === "1d" ? "today" : `since ${new Date(points[0].t).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}`}</span>
            </p>
          )}
        </div>
        <div className="max-w-full max-sm:w-full">
          <div role="group" aria-label="Period" className="seg max-sm:w-full max-sm:[&>button]:min-w-0 max-sm:[&>button]:flex-1 max-sm:[&>button]:justify-center max-sm:[&>button]:!px-0">
            {RANGES.map((r) => <button key={r.key} type="button" aria-pressed={range === r.key} onClick={() => setRange(r.key)}>{r.label}</button>)}
          </div>
        </div>
      </div>

      <div className={cn("lines-in mt-3 w-full", toggles.rsi ? "h-56 sm:h-64" : "h-64 sm:h-80")}>
        {loading ? (
          <div className="flex h-full items-center justify-center text-sm text-muted">Loading…</div>
        ) : error ? (
          <div className="flex h-full items-center justify-center text-sm text-danger">{error}</div>
        ) : points.length < 2 ? (
          <div className="flex h-full items-center justify-center text-sm text-muted">No data for this range.</div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={enriched} margin={{ top: 10, right: 8, left: 8, bottom: 0 }}>
              <XAxis
                dataKey="t"
                type="number"
                domain={["dataMin", "dataMax"]}
                tickFormatter={(t: number) => formatTick(t, range)}
                stroke={colors.axis}
                fontSize={11}
                tickLine={false}
                axisLine={false}
                minTickGap={40}
              />
              <YAxis
                yAxisId="price"
                domain={["auto", "auto"]}
                stroke={colors.axis}
                fontSize={11}
                tickLine={false}
                axisLine={false}
                width={50}
                tickFormatter={(v: number) => v.toFixed(0)}
                orientation="right"
              />
              {toggles.volume && hasVolume && (
                <YAxis
                  yAxisId="volume"
                  hide
                  domain={[0, (dataMax: number) => dataMax * 4]}
                />
              )}
              <Tooltip
                contentStyle={tooltipStyle}
                itemStyle={itemStyle}
                labelStyle={labelStyle}
                formatter={(value: number | string, name: string) => {
                  if (name === "Volume") return [formatVolume(Number(value)), name];
                  if (typeof value === "number") return [formatINR(value), name];
                  return [value, name];
                }}
                labelFormatter={(t: number | string) => new Date(t as number).toLocaleString("en-IN")}
              />
              {prevClose && range === "1d" && (
                <ReferenceLine yAxisId="price" y={prevClose} stroke={colors.axis} strokeDasharray="3 3" />
              )}
              {toggles.volume && hasVolume && (
                <Bar
                  yAxisId="volume"
                  dataKey="v"
                  fill={colors.muted}
                  fillOpacity={0.2}
                  name="Volume"
                  isAnimationActive={false}
                />
              )}
              <Area
                yAxisId="price"
                type="linear"
                dataKey="p"
                stroke={stroke}
                strokeWidth={2}
                fill={stroke}
                fillOpacity={0.08}
                name="Price"
                isAnimationActive={false}
              />
              {toggles.ma20 && (
                <Line yAxisId="price" type="linear" dataKey="ma20" stroke={colors.brand2} strokeWidth={1.25} dot={false} name="20-day average" isAnimationActive={false} connectNulls />
              )}
              {toggles.ma50 && (
                <Line yAxisId="price" type="linear" dataKey="ma50" stroke={colors.brand} strokeWidth={1.25} dot={false} name="50-day average" isAnimationActive={false} connectNulls />
              )}
              {toggles.ma200 && !ma200Disabled && (
                <Line yAxisId="price" type="linear" dataKey="ma200" stroke={colors.warning} strokeWidth={1.5} dot={false} name="200-day average" isAnimationActive={false} connectNulls />
              )}
              <ReferenceDot yAxisId="price" x={points[points.length - 1].t} y={last} ifOverflow="extendDomain" shape={(p: { cx?: number; cy?: number }) => <Tip cx={p.cx ?? 0} cy={p.cy ?? 0} price={last} live={!!tick} colour={stroke} />} />
              {inRangeMarkers.map((m, i) => (
                <ReferenceDot
                  key={`${m.kind}-${m.t}-${i}`}
                  yAxisId="price"
                  x={m.t}
                  y={priceAt(enriched, m.t)}
                  r={8}
                  shape={(p: { cx?: number; cy?: number }) => <Badge cx={p.cx ?? 0} cy={p.cy ?? 0} marker={m} />}
                  ifOverflow="extendDomain"
                />
              ))}
            </ComposedChart>
          </ResponsiveContainer>
        )}
      </div>

      <div className="mt-3 sm:flex sm:flex-wrap sm:items-center sm:gap-1.5">
        <div role="group" aria-label="Lines on the chart" className="rail">
        <ToggleChip label="20-day average" active={toggles.ma20} onClick={() => setToggles((t) => ({ ...t, ma20: !t.ma20 }))} color={colors.brand2} />
        <ToggleChip label="50-day average" active={toggles.ma50} onClick={() => setToggles((t) => ({ ...t, ma50: !t.ma50 }))} color={colors.brand} />
        <ToggleChip label="200-day average" active={toggles.ma200 && !ma200Disabled} disabled={ma200Disabled} onClick={() => setToggles((t) => ({ ...t, ma200: !t.ma200 }))} color={colors.warning} />
        <ToggleChip label="Volume" active={toggles.volume && hasVolume} disabled={!hasVolume} onClick={() => setToggles((t) => ({ ...t, volume: !t.volume }))} />
        <ToggleChip label="RSI" active={toggles.rsi} onClick={() => setToggles((t) => ({ ...t, rsi: !t.rsi }))} />
        </div>
        {inRangeMarkers.length > 0 && (
          <span className="flex gap-3 text-xs t-muted max-sm:mt-2.5 sm:ml-auto">
            {(Object.keys(MARK) as ChartMarker["kind"][]).filter((k) => inRangeMarkers.some((m) => m.kind === k)).map((k) => <span key={k} className="flex items-center gap-1"><span aria-hidden className="flex h-4 w-4 items-center justify-center rounded-full border border-border-strong text-[9px] font-semibold text-fg">{MARK[k].letter}</span>{MARK[k].name}</span>)}
          </span>
        )}
      </div>

      {toggles.rsi && enriched.length > 14 && (
        <div className="mt-2 h-20 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={enriched} margin={{ top: 4, right: 8, left: 8, bottom: 0 }}>
              <XAxis dataKey="t" type="number" domain={["dataMin", "dataMax"]} hide />
              <YAxis domain={[0, 100]} stroke={colors.axis} fontSize={10} tickLine={false} axisLine={false} width={28} orientation="right" ticks={[30, 50, 70]} />
              <Tooltip
                contentStyle={tooltipStyle}
                itemStyle={itemStyle}
                labelStyle={labelStyle}
                formatter={(v: number) => [typeof v === "number" ? v.toFixed(1) : v, "RSI"]}
                labelFormatter={(t: number | string) => new Date(t as number).toLocaleDateString("en-IN")}
              />
              <ReferenceLine y={70} stroke={colors.danger} strokeOpacity={0.4} strokeDasharray="3 3" />
              <ReferenceLine y={30} stroke={colors.accent} strokeOpacity={0.4} strokeDasharray="3 3" />
              <Line type="linear" dataKey="rsi" stroke={colors.brand} strokeWidth={1.5} dot={false} isAnimationActive={false} connectNulls />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

const MARK: Record<ChartMarker["kind"], { letter: string; name: string }> = { call: { letter: "C", name: "Call with investors" }, dividend: { letter: "D", name: "Dividend" }, split: { letter: "S", name: "Split" } };

/** Where the price stands now, at the end of its line. It beats once when a new price arrives. */
function Tip({ cx, cy, price, live, colour }: { cx: number; cy: number; price: number; live: boolean; colour: string }) {
  return (
    <g fill={colour}>
      {live && <circle key={price} cx={cx} cy={cy} r={4} className="tip-beat" />}
      <circle cx={cx} cy={cy} r={4} stroke="rgb(var(--card))" strokeWidth={1.5} className="dot-in" />
    </g>
  );
}

/** A lettered dot just above the line, so the price under it stays readable. */
function Badge({ cx, cy, marker }: { cx: number; cy: number; marker: ChartMarker }) {
  const y = Math.max(10, cy - 18);
  return (
    <g>
      <title>{`${marker.label}, ${new Date(marker.t).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}`}</title>
      <line x1={cx} x2={cx} y1={y + 8} y2={cy} stroke="rgb(var(--border-strong))" />
      <circle cx={cx} cy={y} r={8} fill="rgb(var(--card))" stroke="rgb(var(--border-strong))" />
      <text x={cx} y={y + 3} textAnchor="middle" fontSize={9} fontWeight={600} fill="rgb(var(--fg))">{MARK[marker.kind].letter}</text>
    </g>
  );
}

function ToggleChip({ label, active, onClick, color, disabled }: { label: string; active: boolean; onClick: () => void; color?: string; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-pressed={active}
      className={cn("flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 text-xs font-medium sm:min-h-7", active ? "border-border-strong bg-card text-fg" : "border-transparent t-muted hover:text-fg", disabled && "cursor-not-allowed opacity-40")}>
      {color && <span aria-hidden className={cn("h-0.5 w-3 rounded", !active && "opacity-40")} style={{ background: color }} />}
      {label}
    </button>
  );
}

function formatTick(t: number, range: string) {
  const d = new Date(t);
  if (range === "1d" || range === "5d") {
    return d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false });
  }
  if (range === "1mo" || range === "3mo") {
    return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
  }
  return d.toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
}

function formatVolume(v: number): string {
  if (!v) return "—";
  if (v >= 1e7) return `${(v / 1e7).toFixed(2)} Cr`;
  if (v >= 1e5) return `${(v / 1e5).toFixed(2)} L`;
  if (v >= 1e3) return `${(v / 1e3).toFixed(1)} K`;
  return v.toFixed(0);
}

function priceAt(rows: { t: number; p: number }[], target: number): number {
  let best = rows[0];
  let bestDiff = Math.abs(rows[0].t - target);
  for (let i = 1; i < rows.length; i++) {
    const d = Math.abs(rows[i].t - target);
    if (d < bestDiff) { bestDiff = d; best = rows[i]; }
  }
  return best.p;
}
