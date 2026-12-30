// Writes one Story out for each network, inside the length each one allows. The
// disclaimer goes on every version; for Bluesky's threads it opens and closes the thread
// (and the picture on the first post carries it too).
import { BRAND } from "./brand";
import { campaignFor, displayLink, utmLink } from "./links";
import { DISCLAIMER, clip, graphemes, mastodonLength, problems, shortDay, tag, xLength } from "./text";
import { CHANNELS, type Channel, type ChannelPost, type Post, type Story } from "./types";

/**
 * A title that never stops mid-sentence: the name and the whole headline when they fit,
 * else the name and the headline's first sentences that fit, else the name alone.
 */
export function shortTitle(name: string, headline: string, max: number): string {
  const full = name === headline ? headline : `${name}: ${headline}`;
  if ([...full].length <= max) return full;
  const sentences = headline.match(/[^.?!]+[.?!]+/g) ?? [];
  let best = "";
  for (let i = 1; i <= sentences.length; i++) {
    const t = `${name}: ${sentences.slice(0, i).join("").trim()}`;
    if ([...t].length <= max) best = t;
    else break;
  }
  return best || ([...name].length <= max ? name : clip(name, max));
}

/** A video's title: what happened, then the words people type for it, with the day if it is news. */
export function videoTitle(title: string, words: string[] | undefined, date: string, max: number): string {
  const find = words?.[0];
  if (!find || title.toLowerCase().includes(find.toLowerCase())) return title;
  const day = shortDay(date).split(" ").slice(1, 3).join(" ");
  const tails = /\b(?:news|today)\b/i.test(find) ? [`${find}, ${day}`, find] : [find];
  return tails.map((t) => `${title} | ${t}`).find((t) => [...t].length <= max) ?? title;
}

/** YouTube's own search words. It takes 500 characters in all, and counts two more for each phrase with a space. */
export function videoTags(s: Pick<Story, "words" | "tags">, max = 450): string[] {
  const out: string[] = [];
  let used = 0;
  for (const t of new Set([...(s.words ?? []), ...s.tags].map((x) => x.replace(/[<>,"]/g, "").trim()).filter(Boolean))) {
    used += [...t].length + 3;
    if (used > max) break;
    out.push(t);
  }
  return out;
}

export const LIMITS = { x: 280, bluesky: 300, mastodon: 500, telegram: 4096, telegramCaption: 1024, discord: 2000, linkedin: 3000, facebook: 5000, reddit: 40_000, redditTitle: 300, instagram: 2200, whatsapp: 1500, youtubeTitle: 100, youtube: 5000 } as const;

type Measure = (s: string) => number;

/** Shortens text until it measures within the limit. */
function fit(text: string, max: number, measure: Measure): string {
  if (measure(text) <= max) return text;
  let n = [...text].length;
  let out = text;
  while (n > 10 && measure(out) > max) {
    n -= Math.max(1, Math.ceil((measure(out) - max) / 2));
    out = clip(text, n);
  }
  return out;
}

/** First post, the points packed into replies, and a closing post with the link. */
function thread(s: Story, link: string, max: number, measure: Measure, tags: string): string[] {
  const opening = `${s.headline}\n\n${DISCLAIMER}`;
  const first = measure(opening) <= max ? opening : fit(s.headline, max, measure);
  const middle: string[] = [];
  let cur = "";
  for (const raw of s.points) {
    const p = fit(raw, max, measure);
    const joined = cur ? `${cur}\n\n${p}` : p;
    if (measure(joined) <= max) cur = joined;
    else {
      if (cur) middle.push(cur);
      cur = p;
    }
  }
  if (cur) middle.push(cur);
  const closingFull = `${s.cta} ${link}\n\n${DISCLAIMER}${tags ? `\n\n${tags}` : ""}`;
  const closing = measure(closingFull) <= max ? closingFull : `${fit(s.cta, max - measure(` ${link}\n\n${DISCLAIMER}`), measure)} ${link}\n\n${DISCLAIMER}`;
  return [first, ...middle, closing];
}

const hashtags = (tags: string[], n: number) => [...new Set(tags.map(tag).filter(Boolean))].slice(0, n).map((t) => `#${t}`).join(" ");

/** Bluesky shows a short form of the link and keeps the full one behind it. */
const blueskyMeasure = (link: string): Measure => (s) => graphemes(s.split(link).join(displayLink(link)));

function linesWithin(head: string, points: string[], tail: string, max: number, measure: Measure, bullet = ""): string {
  const ps = [...points];
  for (;;) {
    const body = ps.length ? `\n\n${ps.map((p) => `${bullet}${p}`).join("\n\n")}` : "";
    const text = `${head}${body}\n\n${tail}`;
    if (measure(text) <= max || !ps.length) return measure(text) <= max ? text : fit(text, max, measure);
    ps.pop();
  }
}

export function writeChannel(s: Story, channel: Channel): ChannelPost {
  const campaign = campaignFor(s.id, s.date);
  const link = utmLink(s.path, channel, campaign, s.id);
  const plain = [...s.points];
  const count: Measure = (t) => [...t].length;
  // The "what's new" post ends with a note from the founder, not a method.
  const isMethod = s.id !== "whats-new";

  switch (channel) {
    case "x": {
      // One post, not a thread: Buffer's free plan is not made for threads, and X's own API
      // charges for every reply. The picture carries the details.
      const write = (tail: string) => linesWithin(fit(s.headline, LIMITS.x - xLength(`\n\n${tail}`), xLength), plain, tail, LIMITS.x, xLength);
      const bare = write(`${link}\n\n${DISCLAIMER}`);
      // Two hashtags let people who follow a topic find the post, unless they would push out the whole message.
      const tagged = write(`${link}\n\n${DISCLAIMER}\n\n${hashtags(s.tags, 2)}`);
      const says = (t: string) => t.includes(s.headline) && (!plain.length || !bare.includes(plain[0]) || t.includes(plain[0]));
      return { text: s.tags.length && says(tagged) ? tagged : bare, link };
    }
    case "bluesky": {
      const [text, ...rest] = thread(s, link, LIMITS.bluesky, blueskyMeasure(link), hashtags(s.tags, 2));
      return { text, thread: rest, link };
    }
    case "mastodon":
      return { text: linesWithin(s.headline, plain, `${s.cta} ${link}\n\n${DISCLAIMER}\n\n${hashtags(s.tags, 3)}`, LIMITS.mastodon, mastodonLength), link };
    case "linkedin":
      return { text: linesWithin(s.headline, plain, `${isMethod ? "How this is worked out: " : ""}${s.method.join(" ")}\n\n${s.cta} ${link}\n\n${DISCLAIMER}\n\n${hashtags(s.tags, 3)}`, LIMITS.linkedin, count), link };
    case "facebook":
      return { text: linesWithin(s.headline, plain, `${s.cta} ${link}\n\n${DISCLAIMER}\n\n${hashtags(s.tags, 3)}`, LIMITS.facebook, count), link };
    case "telegram":
      return { text: linesWithin(s.headline, plain, `${s.cta}\n${link}\n\n${DISCLAIMER}`, LIMITS.telegram, count, "• "), link };
    case "discord":
      // The angle brackets stop Discord adding its own preview under our picture.
      return { text: linesWithin(`**${s.headline}**`, plain, `${s.cta} <${link}>\n\n${DISCLAIMER}`, LIMITS.discord, count, "• "), link };
    case "reddit": {
      const body = [
        ...plain.map((p) => `- ${p}`),
        "",
        ...(isMethod ? ["**How this is worked out**", ""] : []),
        ...s.method.flatMap((m) => [m, ""]),
        `${s.cta} [${displayLink(link)}](${link})`,
        "",
        `Disclosure: I build ${BRAND}, a free research site, and this post links to it. Nothing here is a recommendation.`,
        "",
        `*${DISCLAIMER}*`,
      ].join("\n");
      return { title: clip(s.headline, LIMITS.redditTitle), text: body, link };
    }
    case "instagram":
      // Instagram does not link captions, so point at the profile link and name the page. It takes
      // five hashtags at most, so the topic's own come first.
      return { text: linesWithin(s.headline, plain, `Link in bio, then ${displayLink(link)}\n\n${DISCLAIMER}\n\n${hashtags([...s.tags, "ShareMarket", "StockMarketIndia", "StockMarket", "Nifty50", "Investing"], 5)}`, LIMITS.instagram, count), link };
    case "whatsapp":
      return { text: linesWithin(`*${s.headline}*`, plain.slice(0, 3), `${s.cta} ${link}\n\n_${DISCLAIMER}_`, LIMITS.whatsapp, count), link };
    case "youtube": {
      // The title is what search reads first; #Shorts goes last in the description, as the first three hashtags show over the title.
      const title = videoTitle(s.hook && [...s.hook].length <= LIMITS.youtubeTitle ? s.hook : shortTitle(s.card.title, s.headline, LIMITS.youtubeTitle), s.words, s.date, LIMITS.youtubeTitle);
      const text = linesWithin(s.headline, plain, `${s.cta} ${link}\n\n${s.method.join(" ")}\n\n${DISCLAIMER}\n\n${hashtags([...s.tags.slice(0, 5), "Shorts"], 6)}`, LIMITS.youtube, count);
      // YouTube refuses angle brackets, which a company's own words may hold ("<5% of sales").
      const allowed = (t: string) => t.replace(/</g, "‹").replace(/>/g, "›");
      return { title: allowed(title), text: allowed(text), link };
    }
  }
}

export function toPost(s: Story): Post {
  return { ...s, channels: Object.fromEntries(CHANNELS.map((c) => [c, writeChannel(s, c)])) as Record<Channel, ChannelPost> };
}

/** Our own words are held to the full rules; points may quote a company and get the quote rules. */
export function storyProblems(s: Story): string[] {
  return [
    ...[s.headline, s.hook ?? "", s.cta, ...s.method, s.card.title, s.card.note ?? ""].flatMap((t) => problems(t)),
    ...s.points.flatMap((p) => problems(p, { quote: true })),
    ...(s.card.facts ?? []).flatMap((f) => problems(`${f.label} ${f.value}`)),
    ...(s.card.table?.rows ?? []).flatMap((r) => r.cells.flatMap((c) => problems(c, { quote: true }))),
  ];
}

/** What every published version must satisfy. Used by the check script and before posting. */
export function postProblems(p: Post): string[] {
  const out: string[] = [];
  for (const c of CHANNELS) {
    const v = p.channels[c];
    const all = [v.text, ...(v.thread ?? [])];
    const whole = all.join("\n");
    if (!whole.includes(DISCLAIMER)) out.push(`${c}: no disclaimer`);
    if (!whole.includes("utm_source=") && c !== "instagram") out.push(`${c}: no tagged link`);
    const over = (n: number, max: number, what: string) => n > max && out.push(`${c}: ${what} is ${n} over ${max}`);
    if (c === "x") all.forEach((t, i) => over(xLength(t), LIMITS.x, `post ${i + 1}`));
    if (c === "bluesky") all.forEach((t, i) => over(blueskyMeasure(v.link)(t), LIMITS.bluesky, `post ${i + 1}`));
    if (c === "mastodon") over(mastodonLength(v.text), LIMITS.mastodon, "post");
    if (c === "linkedin") over([...v.text].length, LIMITS.linkedin, "post");
    if (c === "facebook") over([...v.text].length, LIMITS.facebook, "post");
    if (c === "telegram") over([...v.text].length, LIMITS.telegram, "message");
    if (c === "discord") over([...v.text].length, LIMITS.discord, "message");
    if (c === "instagram") over([...v.text].length, LIMITS.instagram, "caption");
    if (c === "whatsapp") over([...v.text].length, LIMITS.whatsapp, "message");
    if (c === "reddit") over([...(v.title ?? "")].length, LIMITS.redditTitle, "title");
    // Titles pass the same rules as the text (no advice words, no promises).
    if (v.title) out.push(...problems(v.title).map((m) => `${c}: title: ${m}`));
    if (c === "youtube") {
      over([...(v.title ?? "")].length, LIMITS.youtubeTitle, "title");
      over([...v.text].length, LIMITS.youtube, "description");
      // YouTube refuses angle brackets in titles and descriptions.
      if (/[<>]/.test(`${v.title}${v.text}`)) out.push("youtube: angle brackets are not allowed");
    }
  }
  return out;
}
