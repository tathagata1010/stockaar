// Sends the two Hindi samples, once, by the founder's yes of 2 January 2027. The Short goes to
// every network; the two-minute video to YouTube, with the page's link at the top of its text.
//   --post sends; without it the texts are only shown. --only short|long
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { config } from "dotenv";
config({ path: "E:/mvp-try/.env.local", quiet: true });
const { default: sharp } = await import("sharp");
const { toPost, postProblems, LIMITS } = await import("../../lib/marketing/channels");
const { DISCLAIMER_HI } = await import("../../lib/marketing/hindi");
const { displayLink, utmLink } = await import("../../lib/marketing/links");
const { configured } = await import("../../lib/marketing/posters");
const { publishPost } = await import("../../lib/marketing/publish");
const { emptyMemory } = await import("../../lib/marketing/store");
const { DISCLAIMER } = await import("../../lib/marketing/text");
const { AUTO_CHANNELS } = await import("../../lib/marketing/types");
type Story = import("../../lib/marketing/types").Story;

const args = process.argv.slice(2), send = args.includes("--post"), which = args.includes("--only") ? args[args.indexOf("--only") + 1] : "both";
const date = "2027-01-02", kept = "E:/stockaar-marketing/hindi-samples";
// Its own record of what went out. The daily engine's memory lives with GitHub's runs and is not touched from here.
const record = `${kept}/sent.json`, load = () => (fs.existsSync(record) ? { ...emptyMemory(), ...JSON.parse(fs.readFileSync(record, "utf8")) } : emptyMemory());
const page = "/stock/CUPID";
const words = ["Cupid share news in Hindi", "cupid share kyu gira", "cupid share news today in hindi", "cupid share", "cupid share latest news", "cupid share news", "why cupid share is falling", "cupid share price", "cupid share latest news today in hindi", "share market news hindi", "F&O kya hota hai"];
const base = {
  slot: "short" as const, date, path: page, lang: "hi" as const, words,
  cta: "Cupid का पूरा पेज, मुफ़्त और बिना लॉगिन:",
  method: [`${DISCLAIMER_HI} दाम NSE के बंद भाव हैं, 1 जनवरी 2027 तक। आवाज़ कंप्यूटर से बनी है।`],
  tags: ["CupidShare", "ShareMarketHindi", "StockMarketIndia", "ShareMarket", "FnO"],
  traits: { lang: "hi", topic: "company", voice: "Siddhant" },
};
const points = [
  "30 दिसंबर को 23% गिरा, 31 दिसंबर को 32% और। दो दिन में ₹1 लाख के बचे ₹52 हज़ार।",
  "कंपनी ने कोई एक वजह नहीं बताई। लोग तीन गिना रहे हैं: F&O शुरू होने से गिरने पर दाँव, बहुत ऊँचा दाम, और उधार के पैसों की बिकवाली।",
  "₹1 के सालाना मुनाफ़े के लिए लोग ₹168 दे रहे हैं। ऐसी दूसरी कंपनियों में ₹34।",
];
const short: Story = {
  ...base, id: "short", headline: "Cupid का शेयर दो दिन में लगभग आधा! क्यों गिरा?", hook: "Cupid का शेयर दो दिन में लगभग आधा! क्यों गिरा?", points,
  card: { kicker: "", title: "Cupid का शेयर दो दिन में लगभग आधा" }, alt: "Cupid का शेयर 29 से 31 दिसंबर के बीच 48% गिरा।", covers: { short: "CUPID" },
};
const long: Story = {
  ...base, id: "long" as Story["id"], headline: "Cupid का शेयर क्यों गिरा? दो दिन में ₹1 लाख के बचे ₹52 हज़ार", hook: "Cupid share kyu gira? दो दिन में ₹1 लाख के बचे ₹52 हज़ार", points,
  card: { kicker: "", title: "Cupid का शेयर क्यों गिरा?" }, alt: short.alt,
};
const posts = { short: toPost(short), long: toPost(long) };
const ig = posts.short.channels.instagram;
ig.text = ig.text.replace("Link in bio, then", "लिंक बायो में है, फिर");
// Chapters start where the lines of the finished video start.
const link = utmLink(page, "youtube", "long_20270102", "long");
posts.long.channels.youtube = {
  link, title: posts.long.channels.youtube.title,
  text: `${base.cta}\n${link}\n\nCupid का शेयर 30 और 31 दिसंबर को लगभग आधा रह गया। आख़िर हुआ क्या, लोग कौन सी तीन वजहें गिना रहे हैं, और किसी भी शेयर में कौन सी तीन चीज़ें देखी जा सकती हैं? सब दो मिनट में।\n\n0:00 दो दिन, ₹1 लाख के बचे ₹52 हज़ार\n0:10 साल भर में चार गुना, फिर गिरावट\n0:25 क्या धंधा बिगड़ गया?\n0:42 तीन वजहें जो लोग गिना रहे हैं\n1:22 कब ख़रीदा, इससे कितना फ़र्क़ पड़ा\n1:32 किसी भी शेयर में तीन चीज़ें\n\nअगली कहानी कौन से शेयर की हो? नीचे लिखिए।\n\nआँकड़े कहाँ से: NSE के बंद भाव (1 जनवरी 2027 तक), कंपनी की 31 दिसंबर 2026 की प्रेस रिलीज़, और bazaardots.app/stock/CUPID. गिरावट की वजहें अख़बारों की रिपोर्टों से हैं; कंपनी ने कोई एक वजह नहीं बताई। आवाज़ कंप्यूटर से बनी है।\n\n${DISCLAIMER_HI}\n${DISCLAIMER}\n\n#CupidShare #ShareMarketHindi #StockMarketIndia`,
};
for (const [k, p] of Object.entries(posts)) {
  const bad = postProblems(p).filter((x) => k === "short" || x.startsWith("youtube"));
  console.log(`\n################ ${k}: ${bad.length ? `PROBLEMS ${bad.join("; ")}` : "no problems found"}`);
  for (const c of k === "long" ? (["youtube"] as const) : (["youtube", "instagram", "facebook", "x", "bluesky", "mastodon"] as const)) {
    const v = p.channels[c];
    console.log(`\n--- ${c} (${configured(c) === true ? "key is here" : configured(c)})${v.title ? ` TITLE [${[...v.title].length}/${LIMITS.youtubeTitle}]: ${v.title}` : ""}\n${[v.text, ...(v.thread ?? [])].join("\n  ~~~\n")}`);
  }
  if (send && bad.length) process.exit(1);
}
const memory = load();
console.log(`\nmemory: ${Object.keys(memory.posted).length} sent before; already sent from here: ${Object.keys(memory.posted).filter((k) => /^2027-01-02:(?:short|long):/.test(k)).join(", ") || "none"}`);
if (!send) process.exit(0);

const home = await fetch(`https://bazaardots.app${page}`, { signal: AbortSignal.timeout(30_000) });
if (!home.ok) throw new Error(`our page answered ${home.status}; nothing is sent`);
const still = (file: string, w: number, h: number) => sharp(file).resize(w, h, { fit: "cover" }).png({ compressionLevel: 9 }).toBuffer();
const save = async (m: typeof memory) => fs.writeFileSync(record, JSON.stringify(m, null, 2));
const tell = (r: { channel: string; ok: boolean; url?: string; skipped?: string; error?: string }[]) => r.forEach((x) => console.log(`${x.channel}: ${x.skipped ? `skipped: ${x.skipped}` : x.ok ? `posted ${x.url ?? ""}` : `FAILED ${x.error}`}`));
if (which !== "short") {
  const r = await publishPost(posts.long, { landscape: null, video: { file: `${kept}/cupid-2-minutes-hindi.mp4`, mime: "video/mp4" } }, load(), { only: ["youtube"], save });
  tell(r.results.map((x) => ({ ...x, url: x.url?.replace("/shorts/", "/watch?v=") })));
}
if (which !== "long") {
  const file = `${kept}/cupid-short-hindi.mp4`;
  // Instagram fetches the video from our own public folder.
  const name = "cupid-short-hindi.mp4", pages = process.env.PAGES_DIR!, url = `${process.env.MARKETING_MEDIA_BASE_URL!.replace(/\/+$/, "")}/${date}/${name}`;
  if (!fs.existsSync(path.join(pages, "media", date, name))) throw new Error("the video is not in the public folder yet");
  if ((await fetch(url, { method: "HEAD" })).status !== 200) throw new Error("the public copy is not served yet");
  const r = await publishPost(posts.short, { landscape: await still(process.env.STILL!, 1200, 630), video: { file, mime: "video/mp4", cover: 3400 }, publicVideoUrl: url }, load(), { only: [...AUTO_CHANNELS].filter((c) => ["youtube", "instagram", "facebook", "x", "bluesky", "mastodon"].includes(c)), save });
  tell(r.results);
}
void execFileSync; void displayLink;
process.exit(0);
