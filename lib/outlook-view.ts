// How management's own words are summed up. The rule is fixed and shown on the page,
// so nobody has to wonder why a company is called "upbeat". Safe to use in the browser.

export type OutlookItem = { metric: string; direction: string; value_text?: string | null; timeframe?: string | null; quote: string };
export type OutlookView = "upbeat" | "positive" | "mixed" | "careful";

export type Outlook = {
  view: OutlookView;
  /** When the newest filing was made, and where to read it. */
  at: string;
  url: string | null;
  kind: "call" | "presentation" | "filing";
  ups: number;
  downs: number;
  items: OutlookItem[];
  /** Expectations raised or cut since the call before, when we read both. */
  raised?: number;
  cut?: number;
};

export const OUTLOOKS: { value: OutlookView; label: string; means: string }[] = [
  { value: "upbeat", label: "Upbeat", means: "Three or more expectations with a figure, and none pointing down" },
  { value: "positive", label: "Positive", means: "Expects growth, with fewer figures, or with one caution against four or more positives" },
  { value: "mixed", label: "Mixed", means: "More positives than cautions, or no change expected" },
  { value: "careful", label: "Careful", means: "At least as many cautions as positives" },
];

export function viewOf(items: OutlookItem[]): OutlookView | null {
  if (!items.length) return null;
  const ups = items.filter((i) => i.direction === "up").length;
  const downs = items.filter((i) => i.direction === "down").length;
  const figures = items.filter((i) => i.direction === "up" && i.value_text).length;
  if (downs > 0 && downs >= ups) return "careful";
  if (!downs && figures >= 3) return "upbeat";
  if (ups && (!downs || (downs === 1 && ups >= 4))) return "positive";
  return "mixed";
}

const TOPIC: Record<string, string> = { revenue: "Sales", ebitda: "Operating profit", margin: "Margins", volume: "Volumes", capex: "New capacity", orders: "Orders", other: "Business" };
export const topicOf = (metric: string) => TOPIC[metric] ?? "Business";
