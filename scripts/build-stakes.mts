// A year of notices by promoters and large holders, from NSE. Twelve requests, one a month.
// The app adds new notices by itself every few hours; run this when the seed gets old:
//   npm run stakes
import fs from "node:fs";
for (const line of fs.readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
}
const { joinStakes, parseStakes, stakesUrl, STAKES_PAGE } = await import("../lib/stake-changes");
const { NotRead, nseFetcher, nseQueue } = await import("./nse-queue.mts");
type RawNote = import("../lib/stake-changes").RawNote;
type StakesFile = import("../lib/stake-changes").StakesFile;

const OUT = "lib/stake-changes-seed.json";
// Built from nothing every time, so a rule that changed applies to old notices too.
let all: StakesFile = {};
const count = (f: StakesFile) => Object.values(f).reduce((n, l) => n + l.length, 0);
const queue = nseQueue({ gapMs: 2500 });
await queue.rested();
const get = await nseFetcher(queue, STAKES_PAGE);
const DAY = 86_400_000, now = Date.now();
let rows = 0, missed = 0;
for (let i = 0; i < 12 && !queue.stopped; i++) {
  try {
    const reply = JSON.parse((await get(stakesUrl(now - (i + 1) * 31 * DAY, now - i * 31 * DAY))) ?? "[]");
    const list = (Array.isArray(reply) ? reply : reply.data ?? []) as RawNote[];
    rows += list.length;
    all = joinStakes(all, parseStakes(list), now);
  } catch (e) {
    if (!(e instanceof NotRead || e instanceof SyntaxError)) throw e;
    console.log(`month ${i + 1}: ${(e as Error).message.slice(0, 120)}`);
    missed++;
  }
}
if (!missed) fs.writeFileSync(OUT, `{\n${Object.keys(all).sort().map((k) => `${JSON.stringify(k)}:${JSON.stringify(all[k])}`).join(",\n")}\n}\n`);
console.log(`${missed ? `${missed} months did not load, nothing written` : "finished"}: ${rows} notices read, ${count(all)} kept for ${Object.keys(all).length} companies`);
process.exit(missed ? 3 : 0);
