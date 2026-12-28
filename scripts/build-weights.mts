// How much of the Nifty 50 sits in each of our sectors, written to lib/nifty-weights-seed.json.
// NSE publishes weights by its own sectors only, so each company's weight is worked out the way
// the index does it: market value, less what promoters hold. Checked against NSE's fact sheet
// for banks and other lenders together, IT and cars, which mean the same in both.
// Run after an index change: node --env-file=.env.local node_modules/tsx/dist/cli.mjs scripts/build-weights.mts
import { writeFileSync } from "node:fs";
import { membersOf } from "../lib/index-members";
import { NSE_SYMBOLS } from "../lib/nse-symbols";
import owners from "../lib/owners-seed.json";
import { getUniverse } from "../lib/universe";

const rows = new Map((await getUniverse()).map((r) => [r.entry.symbol, r])), sector = new Map(NSE_SYMBOLS.map((s) => [s.symbol, s.sector as string]));
const held = owners as unknown as Record<string, { promoters?: [number, number | null]; holders?: { kind: string; pct: number }[] }>;
/** Where NSE's own total is missing, the promoters named in the filing added up. */
const promotersOf = (s: string) => held[s]?.promoters?.[0] ?? held[s]?.holders?.filter((h) => h.kind === "promoter").reduce((n, h) => n + h.pct, 0);
const free = membersOf("nifty-50").map((s) => ({ s, sector: sector.get(s) ?? "Other", mc: rows.get(s)?.fundamentals?.marketCap ?? 0, promoters: promotersOf(s) }));
const lost = free.filter((f) => !f.mc || f.promoters === undefined);
console.log("no value or no owners:", lost.map((f) => f.s).join(" ") || "none");
if (lost.some((f) => !f.mc)) throw new Error("A company has no market value, so the weights would be wrong.");
const worth = (f: (typeof free)[number]) => f.mc * (1 - (f.promoters ?? 0) / 100), all = free.reduce((n, f) => n + worth(f), 0);
const by: Record<string, number> = {};
for (const f of free) by[f.sector] = (by[f.sector] ?? 0) + (worth(f) / all) * 100;
const out = Object.fromEntries(Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, +v.toFixed(1)]));
console.log(out);
console.log("largest:", [...free].sort((a, b) => worth(b) - worth(a)).slice(0, 10).map((f) => `${f.s} ${((worth(f) / all) * 100).toFixed(2)}`).join(", "));
console.log("lenders and insurers", ((by.Banks ?? 0) + (by.NBFC ?? 0) + (by.Insurance ?? 0)).toFixed(1), "IT", by.IT?.toFixed(1), "Auto", by.Auto?.toFixed(1));
if (process.argv.includes("--write")) writeFileSync("lib/nifty-weights-seed.json", `${JSON.stringify({ at: new Date().toISOString().slice(0, 10), sectors: out })}\n`);
process.exit(0);
