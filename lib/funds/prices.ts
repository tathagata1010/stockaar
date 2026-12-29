// Month-end prices of every fund. Apart from the list, because only a fund's own page needs them.
import seed from "../fund-prices-seed.json";
import { heldFor } from "./held";
import type { PriceFile } from "./types";

export const FUND_PRICES_KEY = "fund-prices:v1";
export const getFundPrices = heldFor<PriceFile>(FUND_PRICES_KEY, seed, (p) => p.days.at(-1)!);
