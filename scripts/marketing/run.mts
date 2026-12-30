// The marketing engine's entry point. Dry run by default: it writes the posts and
// their pictures to marketing-out/<date>/ and posts nothing.
//
//   node node_modules/tsx/dist/cli.mjs scripts/marketing/run.mts --slot morning          (dry run)
//   node node_modules/tsx/dist/cli.mjs scripts/marketing/run.mts --slot evening --post   (posts)
//
// Slots: morning (market wrap + stock of the day), midday (one feature of the site, with a
// screen recording), evening (scans, earnings calls, most-discussed stocks), weekly (the
// week in numbers), whats-new (what changed on the site), monthly (scan track record).
//        short (the day's news as a voiced vertical video, soon after the close), talk (a second
//        one in the evening, on what everybody talks about: gold, the dollar, a company, the year).
// Flags: --post, --force (ignore the trading-day check), --no-ai, --no-video, --fresh
//        (rebuild the bundle), --channels telegram,bluesky, --today YYYY-MM-DD, --out <folder>.
// --topic YESBANK (or MARKET, GOLD, SILVER, OIL, DOLLAR) makes a news video about that, if it is in
// today's news; YEAR2026 makes the one on that year.
// --plan-only writes the posts and stops, so that nothing big is installed for a day without a
// topic. It prints film=true to GITHUB_OUTPUT when there is a video to make.
// --keep-run adds to this-run/ instead of clearing it. Exit code 3: the data was not there
// yet, try again later (scripts/marketing/due.mjs does).
// Instagram needs public media addresses: set MARKETING_PAGES_DIR (a clone of the
// gh-pages branch) and MARKETING_MEDIA_BASE_URL, and the run publishes media there first.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { config } from "dotenv";
import { TRY_AGAIN } from "./due.mjs";

config({ path: ".env.local", quiet: true });

const args = process.argv.slice(2);
const flag = (name: string) => args.includes(`--${name}`);
const value = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};

// Imported after the environment is loaded, because some modules read it when they load.
const { decideSlot, SLOT_POSTS } = await import("../../lib/marketing/calendar");
const { changesFromGitLog, changesFromProgress } = await import("../../lib/marketing/changelog");
const { buildDaily, buildMonthly, buildOffering, buildShort, buildWeekly, buildWhatsNew, remember } = await import("../../lib/marketing/compose");
const { makeFeature } = await import("../../lib/marketing/demo");
const { makeFilm } = await import("../../lib/marketing/film");
const { photograph } = await import("../../lib/marketing/takes");
const { planToday } = await import("../../lib/marketing/today");
const { learn, readResults, resultsTable } = await import("../../lib/marketing/results");
const { BRAND, VOICE } = await import("../../lib/marketing/brand");
const { OFFERINGS, offeringFor } = await import("../../lib/marketing/offerings");
const { renderCard } = await import("../../lib/marketing/card");
const { gatherInputs, sessionDates } = await import("../../lib/marketing/gather");
const { displayLink } = await import("../../lib/marketing/links");
const { publishPost } = await import("../../lib/marketing/publish");
const { loadBundle, loadMemory, saveBundle, saveMemory } = await import("../../lib/marketing/store");
const { DISCLAIMER, istDate, shortDay } = await import("../../lib/marketing/text");
const { AUTO_CHANNELS, CHANNELS } = await import("../../lib/marketing/types");
const { siteUrl } = await import("../../lib/seo");
type Bundle = import("../../lib/marketing/types").Bundle;
type Slot = import("../../lib/marketing/types").Slot;
type AutoChannel = import("../../lib/marketing/types").AutoChannel;

const SLOTS: Slot[] = ["morning", "midday", "evening", "short", "talk", "weekly", "whats-new", "monthly"];
const slot = (value("slot") ?? "") as Slot;
if (!SLOTS.includes(slot)) {
  console.error(`--slot must be one of: ${SLOTS.join(", ")}`);
  process.exit(2);
}
const post = flag("post");
const ai = !flag("no-ai");
const out = path.resolve(value("out") ?? "marketing-out");
const today = value("today") ?? istDate();
const only = value("channels")?.split(",").map((s) => s.trim()).filter((c): c is AutoChannel => (AUTO_CHANNELS as readonly string[]).includes(c));
const log = (msg: string) => console.log(`[marketing] ${msg}`);
const summary: string[] = [];
/** The two news videos. */
const news = slot === "short" || slot === "talk" ? slot : null;
let tryAgain = false;
/** The day's feature, or the one asked for with --topic (an id in offerings.ts). */
const feature = OFFERINGS.find((o) => o.id === value("topic")) ?? offeringFor(today);

async function finishRun(code: number): Promise<never> {
  if (process.env.GITHUB_STEP_SUMMARY && summary.length) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${summary.join("\n")}\n`);
  // Background cache refreshes started by the app's modules would keep Node alive.
  process.exit(code);
}

function weekChanges(): string[] {
  try {
    // Only changes to the site's own pages: work on these posts or the servers is not news to a visitor.
    const raw = execFileSync("git", ["log", "--since=8 days ago", "--no-merges", "--format=%s%x1f%b%x1e", "--", "app", "components"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
    // A quiet week stays quiet: the progress file would bring back older news.
    return changesFromGitLog(raw);
  } catch {
    log("git history not available, reading docs/PROGRESS.md");
  }
  try {
    return changesFromProgress(fs.readFileSync("docs/PROGRESS.md", "utf8"));
  } catch {
    return [];
  }
}

async function bundleFor(): Promise<Bundle | null> {
  const memory = await loadMemory(out);
  if (slot === "whats-new") return buildWhatsNew(weekChanges(), today, { ai });
  if (slot === "midday") return (!flag("fresh") && (await loadBundle("offering", today, out))) || buildOffering(today, feature);

  let session: string | null = null;
  let traded = true;
  if (slot === "morning" || slot === "evening" || news) {
    const sessions = await sessionDates();
    traded = sessions[0] === today;
    const decision = decideSlot(slot, today, sessions[0] ?? null, sessions[1] ?? null);
    if (!sessions.length) tryAgain = true;
    if (!decision.go && !flag("force")) {
      log(`nothing to post: ${decision.why}`);
      summary.push(`### Marketing · ${slot} · ${today}`, "", `Nothing to post: ${decision.why}.`);
      return null;
    }
    session = decision.go ? decision.session : slot === "talk" ? today : sessions[0] ?? null;
    if (session && !flag("fresh")) {
      const saved = await loadBundle(news ?? "daily", session, out);
      if (saved) {
        log(`using the posts already written for ${session}`);
        return saved;
      }
    }
    if (decision.go && decision.savedOnly && !flag("force")) {
      log(`nothing to post: the market is open again and no posts were written for ${session}`);
      summary.push(`### Marketing · ${slot} · ${today}`, "", `Nothing to post: this run started after the market opened, and no posts had been written for ${session}.`);
      return null;
    }
  }

  if (news) {
    const chosen = await planToday(session ?? today, memory, { slot: news, traded, ai, only: value("topic"), log });
    if (!chosen) {
      tryAgain = true;
      log("no topic with enough news and figures yet; nothing written");
      summary.push(`### Marketing · ${slot} · ${today}`, "", "No topic had enough news and figures, so nothing was written.");
      return null;
    }
    return buildShort(chosen);
  }

  const inputs = await gatherInputs({ warm: true, freshQuotes: slot === "morning" || slot === "evening", log });
  if (!inputs) {
    tryAgain = true;
    log("market data is not available; nothing written");
    summary.push(`### Marketing · ${slot} · ${today}`, "", "Market data was not available, so nothing was written.");
    return null;
  }
  if (session) inputs.session = session;
  fs.mkdirSync(path.join(out, inputs.session), { recursive: true });
  fs.writeFileSync(path.join(out, inputs.session, `inputs-${slot}.json`), JSON.stringify(inputs, null, 2));
  return slot === "weekly" ? buildWeekly(inputs) : slot === "monthly" ? buildMonthly(inputs) : buildDaily(inputs, memory, { ai });
}

const fence = (s: string) => `\`\`\`text\n${s}\n\`\`\``;

/** Keeps the folder small, since a GitHub Actions cache carries it from run to run. */
function prune() {
  const cutoff = istDate(Date.now() - 21 * 86_400_000);
  for (const d of fs.existsSync(out) ? fs.readdirSync(out) : []) if (/^\d{4}-\d{2}-\d{2}$/.test(d) && d < cutoff) fs.rmSync(path.join(out, d), { recursive: true, force: true });
  if (!flag("keep-run")) fs.rmSync(path.join(out, "this-run"), { recursive: true, force: true });
}

/** Copies media into the gh-pages clone, pushes it as a single commit, and waits until each file is served. */
async function publishMedia(date: string, files: string[]): Promise<Map<string, string>> {
  const urls = new Map<string, string>();
  const pages = process.env.MARKETING_PAGES_DIR;
  const base = process.env.MARKETING_MEDIA_BASE_URL?.replace(/\/+$/, "");
  if (!pages || !base || !files.length) return urls;
  const git = (...a: string[]) => execFileSync("git", ["-C", pages, ...a], { stdio: ["ignore", "pipe", "pipe"] }).toString().trim();
  try {
    const mediaDir = path.join(pages, "media");
    // Keep two weeks of media: older posts no longer need their files.
    const cutoff = istDate(Date.now() - 14 * 86_400_000);
    for (const d of fs.existsSync(mediaDir) ? fs.readdirSync(mediaDir) : []) if (d < cutoff) fs.rmSync(path.join(mediaDir, d), { recursive: true, force: true });
    fs.mkdirSync(path.join(mediaDir, date), { recursive: true });
    fs.writeFileSync(path.join(pages, ".nojekyll"), "");
    for (const f of files) fs.copyFileSync(f, path.join(mediaDir, date, path.basename(f)));
    git("add", "-A");
    let hasCommit = true;
    try { git("rev-parse", "HEAD"); } catch { hasCommit = false; }
    // One commit, replaced each time, so the branch never grows with old videos.
    git("commit", "-q", ...(hasCommit ? ["--amend"] : []), "-m", `Marketing media for ${date}`);
    git("push", "-q", "-f", "origin", "HEAD:gh-pages");
    for (const f of files) urls.set(path.basename(f), `${base}/${date}/${path.basename(f)}`);
    // GitHub Pages takes a minute or two to serve new files.
    for (let i = 0; i < 36; i++) {
      const codes = await Promise.all([...urls.values()].map((u) => fetch(u, { method: "HEAD" }).then((r) => r.status).catch(() => 0)));
      if (codes.every((c) => c === 200)) return urls;
      await new Promise((r) => setTimeout(r, 10_000));
    }
    log("media is not being served yet; Instagram will be skipped for this run");
    return new Map();
  } catch (e) {
    log(`media not published: ${(e as Error).message.split("\n")[0]}`);
    return new Map();
  }
}

/** JPEG copy of a card, or null when sharp (installed with Next.js) is missing. */
async function toJpeg(png: Buffer): Promise<Buffer | null> {
  try {
    const { default: sharp } = await import("sharp");
    return await sharp(png).flatten({ background: "#ffffff" }).jpeg({ quality: 90, mozjpeg: true }).toBuffer();
  } catch {
    return null;
  }
}

/** Every post leads to the site, so nothing goes out while the site does not answer. */
async function siteTrouble(): Promise<string | null> {
  let why = "";
  for (let i = 0; i < 3; i++) {
    try {
      const res = await fetch(siteUrl(), { signal: AbortSignal.timeout(20_000) });
      if (res.ok) return null;
      why = `it answered ${res.status}`;
    } catch (e) {
      why = (e as Error).message;
    }
    await new Promise((r) => setTimeout(r, 5000));
  }
  return why;
}

async function main() {
  prune();
  if (post) {
    const trouble = await siteTrouble();
    if (trouble) {
      log(`nothing posted: ${siteUrl()} is not working (${trouble})`);
      summary.push(`### Marketing · ${slot} · ${today}`, "", `Nothing posted: ${siteUrl()} is not working (${trouble}). Every post links to it, so this waits until it is back.`);
      return finishRun(TRY_AGAIN);
    }
  }
  // How earlier posts did, before today's choices are made. Reading only; a network that will not say is skipped.
  let memory = await loadMemory(out);
  if (memory.sent.length) {
    const read = await readResults(memory.sent).catch((e: Error) => ({ sent: memory.sent, notes: [e.message] }));
    if (read.sent.some((s, i) => s !== memory.sent[i])) await saveMemory((memory = { ...memory, sent: read.sent }), out);
    read.notes.forEach((n) => log(n));
    summary.push(...resultsTable(learn(memory.sent)));
  }
  const bundle = await bundleFor();
  if (!bundle) return finishRun(tryAgain ? TRY_AGAIN : 0);
  await saveBundle(bundle, out, !value("topic"));
  if (flag("plan-only")) {
    if (process.env.GITHUB_OUTPUT && bundle.posts.some((p) => SLOT_POSTS[slot].includes(p.id))) fs.appendFileSync(process.env.GITHUB_OUTPUT, "film=true\n");
    log(`planned: ${bundle.posts.map((p) => p.card.title).join("; ") || "nothing"}`);
    return finishRun(0);
  }

  const posts = bundle.posts.filter((p) => SLOT_POSTS[slot].includes(p.id));
  const dir = path.join(out, bundle.date);
  const site = displayLink(siteUrl());
  fs.mkdirSync(path.join(dir, "cards"), { recursive: true });
  const cards = new Map<string, Buffer>();
  for (const p of posts) {
    for (const format of ["landscape", "square", "story"] as const) {
      try {
        const png = await renderCard(p.card, format, site);
        fs.writeFileSync(path.join(dir, "cards", `${p.id}-${format}.png`), png);
        if (format === "landscape") cards.set(p.id, png);
        // Instagram's posting API takes JPEG pictures only.
        if (format === "square") {
          const jpg = await toJpeg(png);
          if (jpg) fs.writeFileSync(path.join(dir, "cards", `${p.id}-square.jpg`), jpg);
          else bundle.notes.push(`no JPEG for Instagram (${p.id}): the sharp image library is not installed`);
        }
      } catch (e) {
        bundle.notes.push(`picture for ${p.id} (${format}) not drawn: ${(e as Error).message}`);
      }
    }
  }

  // The videos: midday shows one feature of the live site, short and talk are the news. All speak.
  // A video nobody speaks in is kept for reading a draft, but it is never posted.
  const videos = new Map<string, { file: string; mime: "video/mp4" | "video/webm"; cover?: number }>();
  const film = async (p: (typeof posts)[number], name: string, make: () => Promise<import("../../lib/marketing/film").Film>) => {
    const file = path.join(dir, `${name}.mp4`);
    let cover: number | undefined;
    if (flag("fresh") || !fs.existsSync(file)) {
      const f = await make();
      cover = f.cover;
      bundle.notes.push(...f.notes);
      log(`made a ${f.seconds}-second video, ${f.voice ? `${VOICE} speaks` : "no voice"}${f.mp4 ? "" : " (stills only)"}`);
      if (!f.voice) {
        bundle.notes.push("the video has no voice, so it is not posted");
        // Under another name, so a later run that posts does not pick it up.
        const silent = path.join(dir, `${name}-silent.mp4`);
        if (f.mp4) fs.renameSync(f.mp4, silent);
        if (f.mp4 && !post) videos.set(p.id, { file: silent, mime: "video/mp4" });
        return;
      }
    }
    if (fs.existsSync(file)) videos.set(p.id, { file, mime: "video/mp4", cover });
  };
  if (slot === "midday" && !flag("no-video")) {
    for (const p of posts) {
      p.traits = { ...p.traits, voice: VOICE };
      try {
        await film(p, `feature-${feature.id}`, () => makeFeature(feature, { baseUrl: siteUrl(), site, date: bundle.date, outDir: dir, log }));
      } catch (e) {
        bundle.notes.push(`no video today: ${(e as Error).message}`);
      }
    }
  }
  if (news && posts.length && !flag("no-video")) {
    if (!bundle.film) throw new Error("the saved posts have no video plan");
    const { plan } = bundle.film;
    const [p] = posts;
    p.traits = { ...p.traits, voice: VOICE };
    await film(p, news, async () => {
      const takes = await photograph(plan.tour, { baseUrl: siteUrl() });
      return makeFilm({
        shots: plan.shots, takes, date: plan.date, site, outDir: dir, name: news, log,
        fine: (show) => (show === "phone" ? `Screens of ${site}` : plan.fine ?? `Prices of ${shortDay(plan.date)}, from the exchange`),
      });
    });
    // A news video is all there is to these posts: without one there is nothing to send.
    if (post && !videos.size) throw new Error("the video was not made");
  }

  // The file a person reads: every post, for every channel, ready to copy.
  const md: string[] = [
    `# ${BRAND} posts · ${slot} · ${shortDay(bundle.date)}`,
    "",
    `Written ${new Date(bundle.builtAt).toISOString()} · model calls: ${bundle.modelCalls} · ${post ? "posting" : "dry run, nothing posted"}`,
    ...(bundle.notes.length ? ["", "Notes:", ...bundle.notes.map((n) => `- ${n}`)] : []),
  ];
  if (!posts.length) md.push("", "No posts for this slot today.");
  for (const p of posts) {
    md.push("", `## ${p.id}: ${p.card.title}`, "", `Page: ${siteUrl()}${p.path}`, `Pictures: cards/${p.id}-landscape.png (posts), cards/${p.id}-square.png (Instagram feed), cards/${p.id}-story.png (stories)`, `Picture description: ${p.alt}`);
    const v = videos.get(p.id);
    if (v) md.push(`Video: ${path.basename(v.file)} (YouTube Shorts, Instagram Reels, Telegram)`);
    for (const c of CHANNELS) {
      const v = p.channels[c];
      md.push("", `### ${c}${(AUTO_CHANNELS as readonly string[]).includes(c) ? "" : " (copy by hand)"}`, "");
      if (v.title) md.push(`Title: ${v.title}`, "");
      if (v.thread?.length) [v.text, ...v.thread].forEach((t, i, all) => md.push(fence(`${i + 1}/${all.length}\n${t}`)));
      else md.push(fence(v.text));
    }
  }
  const file = path.join(dir, `${slot}.md`);
  fs.writeFileSync(file, `${md.join("\n")}\n`);
  // A copy of just this run's posts and pictures, for the workflow to attach.
  const run = path.join(out, "this-run");
  fs.mkdirSync(path.join(run, "cards"), { recursive: true });
  fs.copyFileSync(file, path.join(run, `${slot}.md`));
  for (const p of posts) for (const f of [`${p.id}-landscape.png`, `${p.id}-square.png`, `${p.id}-story.png`]) if (fs.existsSync(path.join(dir, "cards", f))) fs.copyFileSync(path.join(dir, "cards", f), path.join(run, "cards", f));
  for (const v of videos.values()) fs.copyFileSync(v.file, path.join(run, path.basename(v.file)));
  log(`wrote ${posts.length} post(s) to ${path.relative(process.cwd(), file)}`);
  summary.push(...md);

  if (!post) return finishRun(0);

  // Instagram downloads media from a public address, so publish it first when that is set up.
  const publicUrls = await publishMedia(bundle.date, posts.flatMap((p) => {
    const files = [path.join(dir, "cards", `${p.id}-square.jpg`)];
    const v = videos.get(p.id);
    if (v?.mime === "video/mp4") files.push(v.file);
    return files.filter((f) => fs.existsSync(f));
  }));

  memory = await loadMemory(out);
  let failed = 0;
  const rows: string[] = ["", "### Posting results", "", "| Post | Channel | Result |", "| --- | --- | --- |"];
  for (const p of posts) {
    const v = videos.get(p.id) ?? null;
    const r = await publishPost(p, {
      landscape: cards.get(p.id) ?? null,
      video: v,
      publicImageUrl: publicUrls.get(`${p.id}-square.jpg`) ?? null,
      publicVideoUrl: v ? publicUrls.get(path.basename(v.file)) ?? null : null,
    }, memory, { only, save: (m) => saveMemory(m, out) });
    memory = r.memory;
    for (const x of r.results) {
      if (!x.ok && !x.skipped) failed++;
      const what = x.skipped ? `skipped: ${x.skipped}` : x.ok ? `posted ${x.url ?? ""}` : `failed: ${x.error}`;
      rows.push(`| ${p.id} | ${x.channel} | ${what.replace(/\|/g, "/")} |`);
      log(`${p.id} → ${x.channel}: ${what}`);
    }
    // Copied by hand or not, today's stock and calls count as used.
    memory = remember(memory, p);
  }
  await saveMemory(memory, out);
  summary.push(...rows);
  return finishRun(failed ? 1 : 0);
}

// Request timeouts (AbortSignal.timeout) do not keep Node running: with a hung connection and
// nothing else left to do, it would quit halfway and report success. This timer keeps it alive
// until finishRun ends it, or ends it after a time no healthy run needs. What was already
// posted is in memory, so trying again later does not repeat it.
const started = Date.now();
setInterval(() => {
  // A minute of speech takes the voice about nine to make.
  if (Date.now() - started < 28 * 60_000) return;
  log("gave up after 28 minutes; it will be tried again");
  summary.push("", "This run took too long and was stopped. It will be tried again.");
  void finishRun(TRY_AGAIN);
}, 5_000);

main().catch((e) => {
  console.error("[marketing] failed:", (e as Error).stack ?? e);
  summary.push("", `Run failed: ${(e as Error).message}`);
  return finishRun(1);
});
