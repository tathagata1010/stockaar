// Puts Siddhant's recordings into public/voice before the site is built (docs/VOICE.md). They live
// on this repository's "voice" branch, so the app's own history stays small. Fetched in one go and
// served by Vercel's CDN like any picture, so nothing outside the site is asked while someone listens.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const { VERCEL, VERCEL_GIT_REPO_OWNER: owner = "tathagata1010", VERCEL_GIT_REPO_SLUG: repo = "stockaar", VOICE_URL } = process.env;
const url = VOICE_URL ?? `https://codeload.github.com/${owner}/${repo}/tar.gz/refs/heads/voice`, home = "public/voice", pack = "voice.tar.gz";
const count = () => (fs.existsSync(path.join(home, "list.json")) ? Object.keys(JSON.parse(fs.readFileSync(path.join(home, "list.json"), "utf8"))).length : 0);

let last;
for (let k = 0; k < 4; k++) {
  if (k) await new Promise((go) => setTimeout(go, 3_000 * k));
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(90_000) });
    if (r.status === 404) { console.log("No recordings yet: the stories are told without a voice."); process.exit(0); }
    if (!r.ok) throw new Error(`GitHub answered ${r.status}`);
    const fresh = `${home}-new`;
    fs.rmSync(fresh, { recursive: true, force: true }); fs.mkdirSync(fresh, { recursive: true });
    fs.writeFileSync(path.join(fresh, pack), Buffer.from(await r.arrayBuffer()));
    execFileSync("tar", ["-xzf", pack, "--strip-components=1"], { cwd: fresh });
    for (const f of fs.readdirSync(fresh)) if (!/^(list\.json|[a-z0-9]+\.mp3)$/.test(f)) fs.rmSync(path.join(fresh, f), { recursive: true, force: true });
    if (!fs.existsSync(path.join(fresh, "list.json"))) throw new Error("the recordings came without their list");
    fs.rmSync(home, { recursive: true, force: true }); fs.renameSync(fresh, home);
    console.log(`Siddhant: ${count()} sentences ready.`);
    process.exit(0);
  } catch (e) { last = e; }
}
fs.rmSync(`${home}-new`, { recursive: true, force: true });
console.error(`Siddhant's recordings could not be fetched: ${last?.message ?? last}`);
// A new version that has lost its voice should not replace one that has it. On a computer the last copy will do.
process.exit(VERCEL ? 1 : 0);
