"use client";

import { useEffect, useState } from "react";
import { CHART_COLORS } from "@/lib/chart-theme";

export type ChartColors = Record<keyof typeof CHART_COLORS, string>;

const colors: ChartColors = CHART_COLORS;

// Constants, not per-render objects: Recharts re-mounts tooltips when a prop's identity changes.
// Neutral colours are CSS variables, so they follow the theme without a re-render.
const tooltipStyle = {
  background: colors.card,
  border: `1px solid ${colors.border}`,
  borderRadius: 6,
  color: colors.fg,
  fontSize: 13,
  padding: "8px 10px",
} as const;
const itemStyle = { color: colors.fg, fontSize: 13 } as const;
const labelStyle = { color: colors.axis, fontSize: 12 } as const;

export function useChartTheme() {
  const [isLight, setIsLight] = useState(true);
  useEffect(() => {
    const target = document.documentElement;
    const read = () => setIsLight(target.dataset.theme !== "dark");
    read();
    const obs = new MutationObserver(read);
    obs.observe(target, { attributes: true, attributeFilter: ["data-theme"] });
    return () => obs.disconnect();
  }, []);
  return { colors, isLight, tooltipStyle, itemStyle, labelStyle, cursorFill: "rgb(var(--fg) / 0.06)" };
}
