// The mutual fund files that ship with the app, from AMFI:
//   npm run funds            today's list, returns, costs and any missing prices
//   npm run funds -- --all   prices again from January 2013, about twenty minutes
// lib/funds-seed.json          every live scheme, its returns, size, risk and cost
// lib/fund-prices-seed.json    month-end prices since 2013, weekly for the last year
// The site refreshes both by itself every day (scripts/publish-snapshots.mts).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { packFile, readSeed, refreshFunds } from "../lib/funds/refresh";
import type { FundFile, PriceFile } from "../lib/funds/types";

const LIB = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "lib"), all = process.argv.includes("--all");
const FUNDS = path.join(LIB, "funds-seed.json"), PRICES = path.join(LIB, "fund-prices-seed.json");
const held = <T,>(file: string) => (fs.existsSync(file) ? readSeed<T>(JSON.parse(fs.readFileSync(file, "utf8"))) : null);
const cache = process.env.FUND_CACHE;
const { funds, prices, left, added } = await refreshFunds({ funds: held<FundFile>(FUNDS), prices: all ? null : held<PriceFile>(PRICES), since: "2013-01", say: console.log, cache });
for (const [file, value] of [[FUNDS, funds], [PRICES, prices]] as const) { fs.writeFileSync(file, packFile(value)); console.log(`${path.basename(file)}: ${Math.round(fs.statSync(file).size / 1024)} KB, ${Math.round(gzipSync(JSON.stringify(value)).length / 1024)} KB packed`); }
console.log(`${funds.funds.length} funds for ${funds.day}, ${prices.days.length} days of prices, ${added} added`);
console.log(`left out: ${left.length}`); for (const l of left.slice(0, 40)) console.log(`  ${l.name}: ${l.why}`);
