// The readings behind the market pages, each worked out once per day's file.
import { moodHistory, moodRecord, rotation, rotationRecord, valuation, valuationRecord, type IndexFile, type IndexGroup, type Valuation } from "./index-days";
import { oncePer } from "./market-days";

export const moodView = oncePer((file: IndexFile) => {
  const history = moodHistory(file);
  return { history, now: history.at(-1)?.mood ?? null, monthAgo: history.at(-5)?.mood.score ?? null, yearAgo: history.at(-53)?.mood.score ?? null, record: moodRecord(file, history) };
});

const GROUPS: IndexGroup[] = ["Sectors", "Themes"];
export const rotationView = oncePer((file: IndexFile) => ({
  spots: Object.fromEntries(GROUPS.map((g) => [g, rotation(file, g)])) as Record<"Sectors" | "Themes", ReturnType<typeof rotation>>,
  record: rotationRecord(file),
  weeks: Array.from({ length: 9 }, (_, i) => file.days[file.days.length - 1 - (8 - i) * 5]).filter(Boolean),
}));

/** The broad indices whose price is worth watching over time. */
export const VALUED = ["nifty-50", "nifty-next-50", "nifty-500", "nifty-midcap-150", "nifty-smallcap-250"];
export const valuationView = oncePer((file: IndexFile) => {
  const many = (g: IndexGroup) => Object.entries(file.rows).flatMap(([slug, r]) => (r.g === g ? [valuation(file, slug)] : [])).filter((v): v is Valuation => v !== null).sort((a, b) => a.place - b.place);
  return { broad: VALUED.map((s) => valuation(file, s)).filter((v): v is Valuation => v !== null), sectors: many("Sectors"), record: valuationRecord(file, VALUED) };
});

export const dateOf = (day: string) => new Date(day).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
export const monthOf = (day: string) => new Date(day).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
