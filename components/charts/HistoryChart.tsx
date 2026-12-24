"use client";

import { Area, AreaChart, CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useChartTheme } from "@/lib/hooks/useChartTheme";

type Series = { key: string; label: string; tone: "brand" | "brand2" | "accent" | "danger" | "muted" | "d1" | "d2" | "d3" | "d4" };
type Point = { t: number } & Record<string, number>;

const month = (t: number) => new Date(t).toLocaleDateString("en-IN", { month: "short", year: "2-digit", timeZone: "Asia/Kolkata" });
const day = (t: number) => new Date(t).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });

/** One small chart in the market-health set. Same axes and spacing on all of them, so they can be read across. */
export function HistoryChart({ points, series, unit = "", middle, filled = false, domain }: { points: Point[]; series: Series[]; unit?: string; middle?: number; filled?: boolean; domain?: [number, number] }) {
  const { colors, tooltipStyle, itemStyle, labelStyle } = useChartTheme();
  const shared = [
    <CartesianGrid key="g" vertical={false} stroke={colors.border} />,
    <XAxis key="x" dataKey="t" type="number" scale="time" domain={["dataMin", "dataMax"]} tickFormatter={month} minTickGap={48} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: colors.axis }} />,
    <YAxis key="y" orientation="right" width={48} domain={domain ?? (unit === "%" ? [0, 100] : ["auto", "auto"])} tickFormatter={(v: number) => `${v.toLocaleString("en-IN")}${unit}`} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: colors.axis }} />,
    <Tooltip key="t" labelFormatter={(t) => day(Number(t))} formatter={(v: number, name) => [`${v.toLocaleString("en-IN", { maximumFractionDigits: 1 })}${unit}`, name]} contentStyle={tooltipStyle} itemStyle={itemStyle} labelStyle={labelStyle} />,
    ...(middle === undefined ? [] : [<ReferenceLine key="m" y={middle} stroke={colors.axis} strokeDasharray="3 3" />]),
  ];
  const margin = { top: 6, right: 0, bottom: 0, left: 4 };
  return (
    <div className="lines-in h-52">
      <ResponsiveContainer>
        {filled ? (
          <AreaChart data={points} margin={margin}>
            {shared}
            {series.map((s) => <Area key={s.key} dataKey={s.key} name={s.label} stroke={colors[s.tone]} fill={colors[s.tone]} fillOpacity={0.12} strokeWidth={2} dot={false} isAnimationActive={false} />)}
          </AreaChart>
        ) : (
          <LineChart data={points} margin={margin}>
            {shared}
            {series.map((s) => <Line key={s.key} dataKey={s.key} name={s.label} stroke={colors[s.tone]} strokeWidth={2} dot={false} isAnimationActive={false} />)}
          </LineChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}
