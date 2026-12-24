// Series colours are mid-tones that stay readable on the light and dark themes.
// Neutrals follow the CSS tokens, so tooltips and axes match the current theme.

export const CHART_COLORS = {
  brand: "#3f6db0",
  brand2: "#c98a1b",
  accent: "#1e9a62",
  danger: "#d2454b",
  warning: "#8a6fb0",
  muted: "#8a93a3",
  d1: "rgb(var(--d-1))",
  d2: "rgb(var(--d-2))",
  d3: "rgb(var(--d-3))",
  d4: "rgb(var(--d-4))",
  fg: "rgb(var(--fg))",
  card: "rgb(var(--card))",
  border: "rgb(var(--border))",
  axis: "rgb(var(--muted))",
} as const;

// Distinct hues for stacked shareholding categories. Keep these stable —
// the legend and area colors share this map.
export const SHAREHOLDER_PALETTE = {
  Promoter: CHART_COLORS.brand,
  FII: CHART_COLORS.brand2,
  DII: CHART_COLORS.accent,
  MF: CHART_COLORS.warning,
  Insurance: "#5b9aa0",
  Retail: CHART_COLORS.muted,
  Others: "#64748b",
} as const;

export type ShareholderCategory = keyof typeof SHAREHOLDER_PALETTE;

// Shared category definitions used by both the latest-quarter tiles and the
// quarterly sparklines, so colors/labels/picks can't drift between the two.
export type ShareholdingCategory = {
  key: "promoter" | "fii" | "dii" | "retail" | "others";
  label: string;
  color: string;
  pick: (b: {
    promoter: number; fii: number; dii: number;
    retail: number; bodies: number; others: number;
  }) => number;
};

export const SHAREHOLDING_CATEGORIES: ShareholdingCategory[] = [
  { key: "promoter", label: "Promoter", color: SHAREHOLDER_PALETTE.Promoter, pick: (b) => b.promoter },
  { key: "fii",      label: "FII",      color: SHAREHOLDER_PALETTE.FII,      pick: (b) => b.fii },
  { key: "dii",      label: "DII",      color: SHAREHOLDER_PALETTE.DII,      pick: (b) => b.dii },
  { key: "retail",   label: "Retail",   color: SHAREHOLDER_PALETTE.Retail,   pick: (b) => b.retail },
  { key: "others",   label: "Others",   color: SHAREHOLDER_PALETTE.Others,   pick: (b) => b.bodies + b.others },
];
