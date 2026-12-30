// What Siddhant still has to record: every sentence the site can say, less the ones he has said.
//   npx tsx scripts/voice/plan.mts <list.json he has, or -> <folder for the lists> [most parts] [minutes each] [only sentences starting with]
// Reads the same public data as the pages (SNAPSHOT_URL), needs no keys. The sentences that most
// stories use, and the names of the largest companies, come first, so a run that is cut short has
// done the most useful part.
import fs from "node:fs";
import path from "node:path";
import { QUESTIONS } from "../../lib/at-a-glance";
import { NSE_SYMBOLS } from "../../lib/nse-symbols";
import { clipId, introOf, library, script, takes, YEAR_INTRO } from "../../lib/spoken";
import type { Scene } from "../../lib/story";
import { factsOf } from "../../lib/story-data";
import { chaptersOf, tell } from "../../lib/story-pick";
import { workOf } from "../../lib/work-names";
import { getFutures } from "../../lib/futures-days";
import { getIndexFile, getStockDays } from "../../lib/market-days";
import { closing, yearDays } from "../../lib/new-year";
import { yearFilm } from "../../lib/year-film";
import { sounds } from "./sounds";

const [have = "-", out = "voice-out", parts = "60", minutes = "60", only = ""] = process.argv.slice(2);
/** Seconds of work for a second of speech on GitHub's machine, second takes included. */
const SLOW = 14;

const known: Record<string, number> = have !== "-" && fs.existsSync(have) ? JSON.parse(fs.readFileSync(have, "utf8")) : {};
const uses = new Map<string, number>(), add = (line: string, n: number) => uses.set(line, (uses.get(line) ?? 0) + n);
const caps = new Map<string, number>();
for (const { symbol, name } of NSE_SYMBOLS) {
  const f = await factsOf(symbol, true).catch(() => null);
  if (!f) continue;
  caps.set(name, f.row?.fundamentals?.marketCap ?? 0);
  introOf(name, workOf(symbol)).split("\n").slice(1).forEach((l) => add(l, 1));
  for (const scene of tell(f.facts)) script(scene).forEach((l) => add(l, 1));
  // A picture that was left out today may be in tomorrow's story.
  for (const c of chaptersOf(f.facts)) script(c.scene).forEach((l) => add(l, 0.1));
}
if (uses.size < 1000) throw new Error(`only ${uses.size} sentences: the stories could not be read`);
[...caps].sort((a, b) => b[1] - a[1]).forEach(([name], i) => add(introOf(name), Math.max(0.5, 40 - i / 10)));
// The year page (app/(app)/2026).
const film = await Promise.all([getStockDays(), getIndexFile(), getFutures()]).then((all) => yearFilm(2026, ...all)).catch(() => null);
if (film) { add(YEAR_INTRO(film.year), 50); [...film.scenes, closing({ year: film.year, ...yearDays(film.year, [], []) })].forEach((s: Scene) => script(s).forEach((l) => add(l, 50))); }
library(QUESTIONS).forEach((l) => add(l, 0.2));

const missing = [...uses].filter(([l]) => !known[clipId(l)] && l.startsWith(only)).sort((a, b) => b[1] - a[1]).map(([line]) => ({ id: clipId(line), line, ...sounds(line), name: /^This is the story of /.test(line) || undefined }));
const ids = new Set(missing.map((m) => m.id));
if (ids.size !== missing.length) throw new Error("two sentences share a name");
const seconds = takes(missing.map((m) => m.line)) / 1000, count = missing.length ? Math.min(Number(parts), Math.max(1, Math.ceil((seconds * SLOW) / 60 / Number(minutes)))) : 0;
fs.mkdirSync(out, { recursive: true });
for (let k = 0; k < count; k++) fs.writeFileSync(path.join(out, `part-${k}.json`), JSON.stringify(missing.filter((_, i) => i % count === k)));
const line = `${uses.size} sentences in all, ${missing.length} to record: about ${Math.round(seconds / 60)} minutes of speech in ${count} parts`;
console.log(line);
if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `parts=${JSON.stringify([...Array(count).keys()])}\n`);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${line}\n`);
process.exit(0);
