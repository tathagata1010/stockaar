import { cache } from "react";
import { getIndexFile } from "./market-days";
import { seasonAt, yearDays, type YearDays } from "./new-year";

export type YearTurn = YearDays & { year: number };
/** What the turn of the year is drawn from, or null on a day that is not near it. `last` is until which day of January. */
export const getYearTurn = cache(async (last?: number): Promise<YearTurn | null> => {
  const s = seasonAt(Date.now(), last);
  if (!s) return null;
  const file = await getIndexFile().catch(() => null);
  return { year: s.year, ...yearDays(s.year, file?.days ?? [], file?.rows["nifty-50"]?.d ?? []) };
});
