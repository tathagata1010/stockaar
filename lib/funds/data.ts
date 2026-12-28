// The list of funds, read once per server. The job on GitHub publishes a new one after AMFI
// does (scripts/publish-snapshots.mts); the one that ships with the app stands in until then.
import seed from "../funds-seed.json";
import { oncePer } from "@/lib/market-days";
import { heldFor } from "./held";
import type { FundFile } from "./types";
import { bookOf } from "./view";

export const FUNDS_KEY = "funds:v1";
export const getFundFile = heldFor<FundFile>(FUNDS_KEY, seed, (f) => f.day);
const book = oncePer(bookOf);
export const getFundBook = async () => book(await getFundFile());
