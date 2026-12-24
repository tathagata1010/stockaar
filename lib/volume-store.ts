import { cache } from "react";
import type { IndexFile } from "./index-days";
import { getIndexFile, getStockDays } from "./market-days";
import type { StockDays } from "./stock-days";
import { volumeView } from "./volume-view";

let held: { stocks: StockDays; index: IndexFile; view: ReturnType<typeof volumeView> } | null = null;
/** Reading a year of every stock takes about a second, so it is done once per day's file. */
export const getVolumeView = cache(async () => {
  const [stocks, index] = await Promise.all([getStockDays(), getIndexFile()]);
  if (held?.stocks !== stocks || held.index !== index) held = { stocks, index, view: volumeView(stocks, index) };
  return held.view;
});
