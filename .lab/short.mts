// Test only: the news video with made-up figures, to hear names and short forms.
import fs from "node:fs";
const { makeFilm } = await import("../lib/marketing/film");
const [kind, voice] = process.argv.slice(2);
const j = JSON.parse(fs.readFileSync(`.lab/shorts/${kind}.json`, "utf8"));
const r = await makeFilm({ ...j, voice, site: "stockaar.vercel.app", outDir: "lab-out", name: `${kind}-TEST-${voice}`, log: console.log, fine: () => "LAYOUT TEST, made-up figures" });
for (const s of r.stills) fs.rmSync(s);
console.log(kind, `${r.seconds}s`, "voice:", r.voice, "made in", r.notes.join(" | "));
