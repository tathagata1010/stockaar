// Test only: films made from saved pictures of the pages. Posts nothing, needs no keys.
import fs from "node:fs";
const { OFFERINGS } = await import("../lib/marketing/offerings");
const { makeFilm } = await import("../lib/marketing/film");
const { shortDay } = await import("../lib/marketing/text");
const date = "2026-12-26", site = "stockaar.vercel.app", out = "lab-out";
const [id, voice] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const o = OFFERINGS.find((x) => x.id === id)!;
const takes = JSON.parse(fs.readFileSync(`.lab/takes/${id}.json`, "utf8"));
const t0 = Date.now();
const r = await makeFilm({ shots: o.film(takes.facts), takes, voice, date, site, outDir: out, name: `${id}-${voice}`, log: console.log, fine: (s) => (["phone", "cards", "versus"].includes(s) ? `Screens of ${shortDay(date)}, ${site}` : "") });
for (const s of r.stills) fs.rmSync(s);
console.log(id, voice, `${r.seconds}s`, "voice:", r.voice, "made in", Math.round((Date.now() - t0) / 1000), "s", r.notes.join(" | "));
if (!r.mp4 || !r.voice) process.exit(1);
