"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine,
} from "recharts";
import { cn, formatPct } from "@/lib/utils";
import { CHART_COLORS } from "@/lib/chart-theme";
import { useChartTheme } from "@/lib/hooks/useChartTheme";

const RANGES = [
  { key: "1d",  label: "1D" },
  { key: "5d",  label: "5D" },
  { key: "1mo", label: "1M" },
  { key: "3mo", label: "3M" },
  { key: "6mo", label: "6M" },
  { key: "1y",  label: "1Y" },
  { key: "5y",  label: "5Y" },
] as const;

type Point = { t: number; p: number };

/** An index's chart. `live` adds the two short ranges, which need prices from during the day. */
export function PriceChart({ historyPath, live = true }: { historyPath: string; live?: boolean }) {
  const [range, setRange] = useState<typeof RANGES[number]["key"]>("1y");
  const [points, setPoints] = useState<Point[]>([]);
  const [prevClose, setPrevClose] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true);
    setError(null);
    fetch(`${historyPath}?range=${range}`, { signal: ctrl.signal })
      .then((r) => r.json())
      .then((d) => {
        if (d.error) { setError(d.error); setPoints([]); return; }
        setPoints(d.data.points);
        setPrevClose(d.data.previousClose);
      })
      .catch((e) => { if (e.name !== "AbortError") setError(e.message); })
      .finally(() => setLoading(false));
    return () => ctrl.abort();
  }, [range, historyPath]);

  const { changePct, up } = useMemo(() => {
    if (points.length < 2) return { changePct: 0, up: true };
    const open = range === "1d" ? (prevClose ?? points[0].p) : points[0].p;
    const last = points[points.length - 1].p;
    const change = last - open;
    return { changePct: open ? (change / open) * 100 : 0, up: change >= 0 };
  }, [points, prevClose, range]);

  const stroke = up ? CHART_COLORS.accent : CHART_COLORS.danger;
  const { colors, tooltipStyle, itemStyle, labelStyle } = useChartTheme();

  return (
    <div className="card p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="seg max-sm:w-full max-sm:[&>button]:min-w-0 max-sm:[&>button]:flex-1 max-sm:[&>button]:justify-center max-sm:[&>button]:!px-0" role="group" aria-label="Period">
          {RANGES.filter((r) => live || (r.key !== "1d" && r.key !== "5d")).map((r) => <button key={r.key} type="button" aria-pressed={range === r.key} onClick={() => setRange(r.key)}>{r.label}</button>)}
        </div>
        {points.length > 1 && <p className="text-sm t-muted">{range === "1d" ? "Today" : "Over this period"} <span className={cn("ml-1 font-semibold tabular-nums", up ? "text-accent" : "text-danger")}>{formatPct(changePct)}</span></p>}
      </div>

      <div className="lines-in mt-4 h-56 w-full sm:h-72">
        {loading ? (
          <div className="flex h-full items-center justify-center text-sm text-muted">Loading…</div>
        ) : error ? (
          <div className="flex h-full items-center justify-center text-sm text-danger">{error}</div>
        ) : points.length < 2 ? (
          <div className="flex h-full items-center justify-center text-sm text-muted">No data for this range.</div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={points} margin={{ top: 10, right: 8, left: 8, bottom: 0 }}>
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
                domain={["auto", "auto"]}
                stroke={colors.axis}
                fontSize={11}
                tickLine={false}
                axisLine={false}
                width={56}
                tickFormatter={(v: number) => v.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
                orientation="right"
              />
              <Tooltip
                contentStyle={tooltipStyle}
                itemStyle={itemStyle}
                labelStyle={labelStyle}
                formatter={(v: number) => [v.toLocaleString("en-IN", { maximumFractionDigits: 2 }), "Level"]}
                labelFormatter={(t: number | string) => new Date(t as number).toLocaleString("en-IN", range === "1d" || range === "5d" ? { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" } : { day: "numeric", month: "long", year: "numeric" })}
              />
              {prevClose && range === "1d" && (
                <ReferenceLine y={prevClose} stroke={colors.axis} strokeDasharray="3 3" />
              )}
              <Area
                type="linear"
                dataKey="p"
                stroke={stroke}
                strokeWidth={2}
                fill={stroke}
                fillOpacity={0.08}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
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
