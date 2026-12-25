// Outreach to finance creators. Nothing is sent unless the founder has set a row's
// status to "approved" in marketing/outreach/creators.csv.
//
//   node node_modules/tsx/dist/cli.mjs scripts/marketing/outreach.mts init      copy the starting list to creators.csv
//   node node_modules/tsx/dist/cli.mjs scripts/marketing/outreach.mts status    counts by status
//   node node_modules/tsx/dist/cli.mjs scripts/marketing/outreach.mts draft     write pitches for rows marked "new" that have a contact
//   node node_modules/tsx/dist/cli.mjs scripts/marketing/outreach.mts send      email approved rows, at most OUTREACH_DAILY_CAP a day
//   node node_modules/tsx/dist/cli.mjs scripts/marketing/outreach.mts send --dry-run
//   node node_modules/tsx/dist/cli.mjs scripts/marketing/outreach.mts stop someone@example.com
//
// creators.csv, the pitches, the do-not-contact list and the send log stay on this
// computer (they are in .gitignore): the repository is public.
import fs from "node:fs";
import path from "node:path";
import { config } from "dotenv";

config({ path: ".env.local", quiet: true });

const { runLLM } = await import("../../lib/ai/chat");
const { BRAND } = await import("../../lib/marketing/brand");
const { CONTACT_EMAIL } = await import("../../lib/constants");
const { acceptOpening, DAILY_CAP_DEFAULT, pickToSend, pitchFile, pitchFor, readCreators, readPitchFile, writeCreators } = await import("../../lib/marketing/outreach");
const { SCANS } = await import("../../lib/scans");
const { siteUrl } = await import("../../lib/seo");
type Creator = import("../../lib/marketing/outreach").Creator;

const DIR = path.resolve("marketing/outreach");
const SEED = path.join(DIR, "creators.seed.csv");
const LIST = path.join(DIR, "creators.csv");
const PITCHES = path.join(DIR, "pitches");
const DNC = path.join(DIR, "do-not-contact.txt");
const LOG = path.join(DIR, "sent-log.csv");

const [command = "status", ...rest] = process.argv.slice(2);
const dryRun = rest.includes("--dry-run");
const noAi = rest.includes("--no-ai");
const limit = Number(rest[rest.indexOf("--limit") + 1]) || 10;
const today = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);

const load = (): Creator[] => {
  if (!fs.existsSync(LIST)) {
    console.error(`No ${path.relative(process.cwd(), LIST)} yet. Run "init" first.`);
    process.exit(1);
  }
  return readCreators(fs.readFileSync(LIST, "utf8"));
};
const save = (rows: Creator[]) => fs.writeFileSync(LIST, writeCreators(rows));
const dnc = () => new Set((fs.existsSync(DNC) ? fs.readFileSync(DNC, "utf8") : "").split(/\r?\n/).map((l) => l.trim().toLowerCase()).filter((l) => l && !l.startsWith("#")));
const pitchPath = (id: string) => path.join(PITCHES, `${id}.txt`);
const link = (c: Creator) => `${siteUrl()}/?utm_source=outreach&utm_medium=email&utm_campaign=creator_${encodeURIComponent(c.id)}`;
const sender = process.env.OUTREACH_SENDER_NAME?.trim() || `${BRAND}, built by one person in India`;

async function opening(c: Creator): Promise<string | null> {
  if (noAi || !c.liked) return null;
  const raw = await runLLM("fast", [
    { role: "system", content: "You write the first line of a short, respectful email to an Indian finance creator. One sentence, under 30 words, plain English, no flattery words, no emoji, no numbers, no claims you cannot check. Only use what you are given." },
    { role: "user", content: `Creator: ${c.name} (${c.platform}). What they cover: ${c.focus}. Something of theirs the sender liked: ${c.liked}\n\nWrite the opening sentence only, mentioning that.` },
  ], { maxTokens: 300, temperature: 0.3 }).catch(() => null);
  return acceptOpening(raw, c);
}

switch (command) {
  case "init": {
    if (fs.existsSync(LIST)) console.log(`${path.relative(process.cwd(), LIST)} already exists; left as it is.`);
    else {
      fs.copyFileSync(SEED, LIST);
      console.log(`Created ${path.relative(process.cwd(), LIST)}. Review every row: delete the ones that do not fit, add the business email each creator publishes, and say where you found it in contact_source.`);
    }
    if (!fs.existsSync(DNC)) fs.writeFileSync(DNC, "# One email address or row id per line. Checked before every send.\n");
    break;
  }
  case "status": {
    const rows = load();
    const counts = rows.reduce<Record<string, number>>((m, r) => ({ ...m, [r.status || "empty"]: (m[r.status || "empty"] ?? 0) + 1 }), {});
    console.log(counts);
    break;
  }
  case "draft": {
    const rows = load();
    fs.mkdirSync(PITCHES, { recursive: true });
    let done = 0;
    for (const c of rows) {
      if (c.status !== "new" || !c.contact || done >= limit) continue;
      const first = await opening(c);
      fs.writeFileSync(pitchPath(c.id), pitchFile(pitchFor(c, { link: link(c), scans: SCANS.length, sender, opening: first })));
      c.status = "drafted";
      done++;
      console.log(`drafted ${c.id}${first ? " (opening line written for them)" : ""}`);
      // Groq's free tier allows about 8,000 tokens a minute per model.
      if (first !== null && !noAi) await new Promise((r) => setTimeout(r, 8000));
    }
    save(rows);
    console.log(`${done} pitch(es) in ${path.relative(process.cwd(), PITCHES)}. Read and edit each one, then set its row's status to "approved".`);
    break;
  }
  case "send": {
    const rows = load();
    const log = fs.existsSync(LOG) ? fs.readFileSync(LOG, "utf8") : "date,id,contact,result\n";
    const sentToday = log.split("\n").filter((l) => l.startsWith(`${today},`) && l.endsWith(",sent")).length;
    const cap = Number(process.env.OUTREACH_DAILY_CAP) || DAILY_CAP_DEFAULT;
    const { send, held } = pickToSend(rows, dnc(), { cap, sentToday, hasPitch: (id) => fs.existsSync(pitchPath(id)) });
    for (const h of held) console.log(`held ${h.id}: ${h.why}`);
    const key = process.env.RESEND_API_KEY;
    const from = process.env.EMAIL_FROM;
    if (!dryRun && (!key || !from)) {
      console.error("RESEND_API_KEY and EMAIL_FROM are needed. Resend only sends to other people from a domain you have verified.");
      process.exit(1);
    }
    let out = log;
    for (const c of send) {
      const pitch = readPitchFile(fs.readFileSync(pitchPath(c.id), "utf8"));
      if (!pitch) {
        console.log(`held ${c.id}: the pitch file must start with "Subject: ..." and a blank line`);
        continue;
      }
      if (dryRun) {
        console.log(`would send to ${c.id} <${c.contact}>: ${pitch.subject}`);
        continue;
      }
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from,
          to: c.contact,
          reply_to: CONTACT_EMAIL,
          subject: pitch.subject,
          text: pitch.body,
          headers: { "List-Unsubscribe": `<mailto:${CONTACT_EMAIL}?subject=unsubscribe>` },
        }),
      });
      const ok = res.ok;
      console.log(`${ok ? "sent" : "failed"} ${c.id}${ok ? "" : `: ${res.status} ${(await res.text().catch(() => "")).slice(0, 160)}`}`);
      out += `${today},${c.id},${c.contact},${ok ? "sent" : "failed"}\n`;
      if (ok) {
        c.status = "sent";
        c.last_contacted = today;
      }
    }
    if (!dryRun) {
      fs.writeFileSync(LOG, out);
      save(rows);
    }
    console.log(`${dryRun ? "dry run: " : ""}${send.length} of at most ${Math.min(cap, 20) - sentToday} today.`);
    break;
  }
  case "stop": {
    const who = (rest[0] ?? "").trim().toLowerCase();
    if (!who) {
      console.error("Give the email address or row id.");
      process.exit(2);
    }
    fs.appendFileSync(DNC, `${who}\n`);
    const rows = load();
    for (const r of rows) if (r.contact.toLowerCase() === who || r.id.toLowerCase() === who) r.status = "declined";
    save(rows);
    console.log(`${who} will not be contacted again.`);
    break;
  }
  default:
    console.error("Commands: init, status, draft, send [--dry-run], stop <email>");
    process.exit(2);
}
process.exit(0);
