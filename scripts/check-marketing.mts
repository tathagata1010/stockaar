// Run: npx tsx scripts/check-marketing.mts
// The marketing engine without any network: posts are written from fixed inputs,
// checked against every channel's limits and the advice rules, and nothing is posted.
import assert from "node:assert/strict";
import fs from "node:fs";
import { decideSlot } from "../lib/marketing/calendar";
import { BELLS, bellAt, ring } from "../lib/marketing/bell";
import { dueSlots, record } from "./marketing/due.mjs";
import { tradedDays, withMoves, wordsFor } from "../lib/marketing/gather";
import { isCurrent } from "../lib/marketing/store";
import { changesFromGitLog, changesFromProgress } from "../lib/marketing/changelog";
import { LIMITS, postProblems, writeChannel } from "../lib/marketing/channels";
import { buildDaily, buildMonthly, buildWeekly, buildWhatsNew, remember } from "../lib/marketing/compose";
import { figuresFrom, staysOnBusiness } from "../lib/marketing/explain";
import type { MarketingInputs } from "../lib/marketing/inputs";
import { displayLink, utmLink } from "../lib/marketing/links";
import { OPT_OUT, blockedReason, parseCsv, pickToSend, pitchFor, readCreators, readPitchFile, writeCreators, type Creator } from "../lib/marketing/outreach";
import { pickAccount, postViaBuffer, type BufferAccount } from "../lib/marketing/buffer";
import { blueskyRichText, configured, escapeLinkedIn, linkedInVersion, oauthHeader, type Video } from "../lib/marketing/posters";
import { OFFERINGS, offeringFor, offeringStory } from "../lib/marketing/offerings";
import { buildOffering } from "../lib/marketing/compose";
import { CARD_FORMATS } from "../lib/marketing/card";
import { BANNERS } from "../lib/marketing/banner";
import { shortTitle, storyProblems, videoTags, videoTitle } from "../lib/marketing/channels";
import { addDays } from "../lib/marketing/text";
import { emptyMemory } from "../lib/marketing/store";
import { businessLines, callsStory, pickStock, scansStory } from "../lib/marketing/stories";
import { DISCLAIMER, graphemes, isClean, moved, previousWeekday, problems, signed, xLength } from "../lib/marketing/text";
import { CHANNELS } from "../lib/marketing/types";
import { aboutSister, companyTopics, isTalkedAbout, marketTopic, newsworthy, rankTopics, topicScore, turnOf, ownPart } from "../lib/marketing/buzz";
import { toPost } from "../lib/marketing/channels";
import { copies, givesReason, inPlainWords, looksAhead, namesFrom, onlyRestates, tellsMove, turnsAround } from "../lib/marketing/explain";
import { THEMES, brokeRun, inRupees, readYearPage, statOf, themePlan, themeTopic, yearBack, yearDue, yearMoves, yearPlan, type Day } from "../lib/marketing/hot";
import { choose, leanOf, learn, readResults, type Sent } from "../lib/marketing/results";
import { BRAND, wordmark } from "../lib/marketing/brand";
import { fit } from "../lib/marketing/film";
import { compose, effects, seedOf } from "../lib/marketing/sound";
import type { Takes } from "../lib/marketing/takes";
import { layOut, parseSay, plainSay, type Shot } from "../lib/marketing/timeline";
import type { Issue, IssueFile } from "../lib/ipos";
import { aboutNewcomer, firstDay, listingPlan, listingTopic, mayList, readIpoPage, roundupPlan, roundupTopic, type Newcomer } from "../lib/marketing/ipo";
import { HOOKS, companyPlan, hooksFor, marketPlan, planProblems, shareTag, shortStory, thin, typedName } from "../lib/marketing/short";
import { aloud, inWords, speak, spokenWords, timeWords } from "../lib/marketing/voice";
import { SCANS } from "../lib/scans";

// --- text and the guard
assert.equal(xLength("https://bazaardots.app/scans?utm_source=x&utm_medium=social"), 23);
assert.equal(xLength("₹5"), 3, "the rupee sign counts as two on X");
assert.equal(xLength("“quote” — done"), 14);
assert.equal(graphemes("नमस्ते"), 3);
assert.equal(previousWeekday("2026-12-21"), "2026-12-18", "Monday's previous weekday is Friday");
assert.equal(previousWeekday("2026-12-22"), "2026-12-21");
for (const bad of ["You should buy this", "Sell before results", "a sure-shot multibagger", "price target of 900", "India's best screener", "real-time prices", "SEBI registered research", "This stock will rise"]) {
  assert(!isClean(bad), `the guard missed: ${bad}`);
}
assert(isClean("We sell more cement in the east", { quote: true }), "a company may talk about selling its products");
assert(!isClean("We sell more cement in the east"), "but we never write 'sell' ourselves");
assert(!isClean("Buy the stock before results", { quote: true }));
assert(isClean("The Nifty 50 fell 0.5% to 25,440 on Tuesday."));
for (const s of SCANS) assert.deepEqual(problems(`${s.name}: ${s.finds}`, { quote: true }), [], `scan ${s.id} trips the guard`);

// --- the slot calendar
assert.deepEqual(decideSlot("morning", "2026-12-22", "2026-12-21"), { go: true, session: "2026-12-21" });
assert.deepEqual(decideSlot("morning", "2026-12-21", "2026-12-18"), { go: true, session: "2026-12-18" }, "Monday morning wraps Friday");
assert.equal(decideSlot("morning", "2026-12-22", "2026-12-18").go, false, "after a Monday holiday, Friday was wrapped on Monday");
assert.equal(decideSlot("morning", "2026-12-22", "2026-12-22").go, false, "too late: the market is open");
assert.deepEqual(decideSlot("evening", "2026-12-22", "2026-12-22"), { go: true, session: "2026-12-22" });
assert.equal(decideSlot("evening", "2026-12-25", "2026-12-24").go, false, "no evening post on a holiday");
assert.equal(decideSlot("morning", "2026-12-22", null).go, false);
assert.deepEqual(decideSlot("morning", "2026-12-22", "2026-12-22", "2026-12-21"), { go: true, session: "2026-12-21", savedOnly: true }, "started late: yesterday's saved wrap may still go");
assert.equal(decideSlot("morning", "2026-12-22", "2026-12-22", "2026-12-18").go, false, "started late after a holiday: Friday was wrapped already");

// --- trading days: a blank in Yahoo's daily chart is a holiday only if the hourly chart is blank too
const bars = (rows: [string, number | null][]) => ({ timestamp: rows.map(([d]) => Date.parse(`${d}:00+05:30`) / 1000), indicators: { quote: [{ close: rows.map(([, c]) => c) }] } });
assert.deepEqual(tradedDays([bars([["2026-12-21T09:15", 1], ["2026-12-22T09:15", null], ["2026-12-23T09:15", 3]]), bars([["2026-12-21T09:15", 1], ["2026-12-22T09:15", 2], ["2026-12-22T10:15", 2], ["2026-12-23T09:15", 3]])]), ["2026-12-23", "2026-12-22", "2026-12-21"], "a gap in the data");
assert.deepEqual(tradedDays([bars([["2026-01-14T09:15", 1], ["2026-01-15T09:15", null], ["2026-01-16T09:15", 3]]), bars([["2026-01-14T09:15", 1], ["2026-01-16T09:15", 3]])]), ["2026-01-16", "2026-01-14"], "a real holiday");
assert.deepEqual(tradedDays([null, null]), [], "nothing came back");

// --- index moves: only those the quote feed confirms, since the chart's previous close can skip a blank day
assert.deepEqual(withMoves([{ yahooSymbol: "^NSEI", changePct: -0.79 }, { yahooSymbol: "^BSESN", changePct: -1 }], [{ symbol: "^NSEI", regularMarketChangePercent: 0.239 }, { symbol: "^BSESN" }]), [{ yahooSymbol: "^NSEI", changePct: 0.239 }]);

assert.deepEqual([signed(-0.02), signed(0.02), signed(-0.06), moved(-0.02), moved(0.24)], ["0.0%", "0.0%", "−0.1%", "moved 0.0%", "rose 0.2%"], "a move that rounds to nothing is neither up nor down");

// --- what is due: late and dropped starts must not lose or repeat a post
const ist = (s: string) => Date.parse(`${s}:00+05:30`);
const unsent = { slots: {} };
assert.deepEqual(dueSlots(ist("2026-12-23T07:20"), unsent, "post"), [], "nothing before its hour");
assert.deepEqual(dueSlots(ist("2026-12-23T07:41"), unsent, "post"), ["morning"]);
assert.deepEqual(dueSlots(ist("2026-12-23T16:00"), unsent, "post"), ["midday"], "too late for the morning wrap, too early for the evening");
assert.deepEqual(dueSlots(ist("2026-12-23T16:31"), unsent, "post"), ["midday", "short"], "the news goes out once the closing prices are settled");
assert.deepEqual(dueSlots(ist("2026-12-26T12:11"), unsent, "post"), ["midday", "weekly"], "Saturday");
assert.deepEqual(dueSlots(ist("2026-12-27T19:31"), record(ist("2026-12-27T12:00"), unsent, "post", "midday", 0), "post"), ["talk", "whats-new"], "people talk about gold on a Sunday too");
assert.deepEqual(dueSlots(ist("2026-12-27T12:11"), unsent, "post"), ["midday", "whats-new"], "Sunday");
assert.deepEqual(dueSlots(ist("2027-01-01T12:11"), unsent, "post"), ["morning", "midday", "monthly"], "the 1st");
// The site's bell: on the minute, at the times we want, and Vercel calls at every one of them.
{
  const day = (date: string, code: (slot: string, time: string) => number = () => 0) => {
    let state: ReturnType<typeof record> = unsent;
    const out: string[] = [];
    for (let now = ist(`${date}T07:30`); now <= ist(`${date}T21:15`); now += 900_000) {
      const bell = bellAt(now + 40_000);
      if (bell) for (const slot of dueSlots(now, state, "post")) { const c = code(slot, bell); state = record(now, state, "post", slot, c); if (!c) out.push(`${slot} ${bell}`); }
    }
    return out;
  };
  assert.deepEqual(day("2026-12-30"), ["morning 07:45", "midday 13:00", "short 16:30", "evening 17:00", "talk 19:30"]);
  assert.deepEqual(day("2027-01-02"), ["weekly 10:00", "midday 13:00", "talk 19:30"], "Saturday");
  assert.deepEqual(day("2027-01-03"), ["whats-new 10:45", "midday 13:00", "talk 19:30"], "Sunday");
  assert.deepEqual(day("2027-01-01"), ["morning 07:45", "monthly 10:00", "midday 13:00", "short 16:30", "evening 17:00", "talk 19:30"], "the 1st");
  assert.deepEqual(day("2026-12-30", (slot, time) => (slot === "short" && time < "17:30" ? 3 : 0)), ["morning 07:45", "midday 13:00", "evening 17:00", "short 18:00", "talk 19:30"], "closing prices came late");
  assert.equal(bellAt(ist("2026-12-30T07:59")), "07:45", "a late call still counts");
  assert.equal(bellAt(ist("2026-12-30T08:00")), null);
  const { crons } = JSON.parse(fs.readFileSync("vercel.json", "utf8")) as { crons: { path: string; schedule: string }[] };
  const [minutes, hours, ...days] = crons.find((c) => c.path === "/api/cron/start-posts")!.schedule.split(" ");
  const [from, to] = hours.split("-").map(Number);
  assert.deepEqual(days, ["*", "*", "*"]);
  for (const b of BELLS) { const t = new Date(ist(`2026-12-30T${b}`)); assert(minutes.split(",").includes(String(t.getUTCMinutes())) && t.getUTCHours() >= from && t.getUTCHours() <= to, `nobody calls at ${b}`); }
  // What GitHub is asked, and what happens when it refuses or is away.
  const real = globalThis.fetch;
  const asked: { url: string; init: RequestInit }[] = [];
  const answers = (...list: (number | Error)[]) => { asked.length = 0; globalThis.fetch = (async (url: string, init: RequestInit) => { asked.push({ url, init }); const a = list[asked.length - 1]; if (typeof a !== "number") throw a; return new Response(null, { status: a }); }) as typeof fetch; };
  answers(204);
  assert.deepEqual(await ring("me/site", "k", 0), { ok: true });
  assert.equal(asked[0].url, "https://api.github.com/repos/me/site/actions/workflows/marketing.yml/dispatches");
  assert.deepEqual(JSON.parse(asked[0].init.body as string), { ref: "main", inputs: { slot: "due", post: "true" } });
  answers(502, new TypeError("away"), 204);
  assert.deepEqual([await ring("me/site", "k", 0), asked.length], [{ ok: true }, 3]);
  answers(401);
  assert.deepEqual([await ring("me/site", "secret-key", 0), asked.length], [{ ok: false, why: "GitHub answered 401" }, 1], "a refused key is not tried again, and never shown");
  globalThis.fetch = real;
}
// GitHub's real start times for this repository on 23 December 2026, when a 07:47 timer fired at 14:21.
let st: ReturnType<typeof record> = unsent;
const sent: string[] = [];
for (const t of ["01:47", "04:28", "04:47", "11:22", "11:44", "13:26", "14:31", "16:53", "17:14", "17:21", "19:06", "19:29", "20:20"]) {
  const now = ist(`2026-12-23T${t}`);
  for (const slot of dueSlots(now, st, "post")) {
    sent.push(`${slot} ${t}`);
    st = record(now, st, "post", slot, 0);
  }
}
assert.deepEqual(sent, ["morning 11:22", "midday 13:26", "short 16:53", "evening 16:53", "talk 19:06"], "each post once, none lost");
let bad: ReturnType<typeof record> = unsent;
let tries = 0;
for (let i = 0; i < 10; i++) if (dueSlots(ist("2026-12-23T17:00") + i * 1_800_000, bad, "post").includes("evening")) { tries++; bad = record(ist("2026-12-23T17:00") + i * 1_800_000, bad, "post", "evening", 1); }
assert.equal(tries, 4, "a failing post is tried four times, then left alone");
assert(dueSlots(ist("2026-12-23T17:30"), record(ist("2026-12-23T17:00"), unsent, "dry", "evening", 0), "post").includes("evening"), "a dry run does not use up the real post");
assert.equal(Object.keys(record(ist("2026-12-23T17:00"), { slots: { "post:2026-11-01:evening": { tries: 1, done: true, at: "" } } }, "post", "evening", 0).slots).length, 1, "old days are forgotten");

// --- links
const tagged = utmLink("/stock/M&M", "telegram", "stock_20261221", "stock");
assert(tagged.startsWith("https://") && tagged.includes("utm_source=telegram") && tagged.includes("utm_medium=messaging") && tagged.includes("utm_campaign=stock_20261221"));
assert.equal(displayLink("https://bazaardots.app/concalls?change=cut&utm_source=x&utm_medium=social"), "bazaardots.app/concalls?change=cut");

// --- fixed inputs
const rec = (beat: number, median = 0.4) => ({ beat, median, n: 1500, low: -8, high: 9 });
const scan = (id: string, count: number, fresh: number | null, beat: number | null) => {
  const s = SCANS.find((x) => x.id === id)!;
  return { id, name: s.name, group: s.group, finds: s.finds, rule: s.rule, count, fresh, names: [{ symbol: "TITAN", name: "Titan Company" }], record: beat === null ? null : rec(beat) };
};
const stock = (symbol: string, name: string, dayPct: number, extra: Partial<MarketingInputs["stocks"][number]> = {}) => ({
  symbol, name, sector: "Consumer", industry: "Jewellery", about: `${name} makes and sells jewellery and watches across India.`,
  price: 4662.6, dayPct, r1y: 21.3, mcap: 4.14e12, pe: 58.8, sectorPe: 41.2, roe: 45.3, debtToEquity: 0.4, strength: 77,
  scans: ["Steady uptrend", "Strength leaders"], cautions: [], call: null, ...extra,
});
const inputs: MarketingInputs = {
  builtAt: Date.parse("2026-12-21T11:10:00Z"),
  session: "2026-12-21",
  previousSession: "2026-12-18",
  dataAsOf: "2026-12-21",
  covered: 750,
  nifty: { r1w: -1.2, r1m: 0.8, r1y: 6.1 },
  indices: [
    { name: "Nifty 50", slug: "nifty-50", price: 25440.15, changePct: 0.62 },
    { name: "Sensex", slug: "sensex", price: 83250.1, changePct: 0.55 },
    { name: "Bank Nifty", slug: "bank-nifty", price: 56120.4, changePct: -0.21 },
  ],
  breadth: { up: 480, down: 250, flat: 18, highs: 31, lows: 9 },
  sectors: [{ name: "Metals", changePct: 2.1, n: 22 }, { name: "Pharma", changePct: 0.4, n: 40 }, { name: "Banks", changePct: -0.6, n: 37 }],
  movers: {
    up: [{ symbol: "HINDALCO", name: "Hindalco Industries", sector: "Metals", changePct: 5.2, price: 712, mcap: 1.6e12 }],
    down: [{ symbol: "INDUSINDBK", name: "IndusInd Bank", sector: "Banks", changePct: -3.1, price: 980, mcap: 7.6e11 }],
  },
  scans: [scan("fresh-52-week-highs", 41, 12, 56), scan("six-month-breakouts", 18, 9, 54), scan("steady-uptrend", 158, 21, 52), scan("volume-surge", 30, 25, 47), scan("pullback-in-uptrend", 91, 33, 46)],
  anyRecord: rec(49),
  recordFrom: "2025-11-20",
  recordTo: "2026-11-20",
  calls: [
    { symbol: "ABFRL", name: "Aditya Birla Fashion and Retail", sector: "Consumer", at: "2026-12-19T09:00:00+00:00", kind: "call", headline: ["Q2 revenue up 2%"],
      raised: [], cut: [{ text: "TMRW double-digit growth near-term, faster by FY28", words: "At this point of time, it will be probably only double-digit growth.", before: "20% plus revenue growth rate, for the year" }] },
    { symbol: "SAMHI", name: "Samhi Hotels", sector: "Consumer", at: "2026-12-18T09:00:00+00:00", kind: "call", headline: ["RevPAR up"],
      raised: [{ text: "Cumulative cash target lifted", words: "What is your price target for the share, analysts asked, and we said we do not give one.", before: null }], cut: [] },
    { symbol: "OLDCO", name: "Old Company", sector: "Metals", at: "2026-12-10T09:00:00+00:00", kind: "call", headline: ["Flat quarter"], raised: [{ text: "Volume growth raised to 8%", words: null, before: null }], cut: [] },
  ],
  stocks: [stock("TITAN", "Titan Company", 3.4), stock("TRENT", "Trent", -4.2, { call: { at: "2026-12-19T09:00:00+00:00", kind: "call", headline: ["Store additions on track"] } })],
  week: { asOf: "2026-12-19", nifty: -1.2, rose: 38, above200: { now: 52, before: 55 }, up: [{ symbol: "HINDALCO", name: "Hindalco Industries", r: 8.1 }], down: [{ symbol: "INDUSINDBK", name: "IndusInd Bank", r: -6.3 }], sectors: [{ name: "Metals", r: 3.2 }, { name: "Pharma", r: 0.4 }, { name: "IT", r: -1.1 }, { name: "Banks", r: -2.4 }] },
  buzz: [
    { symbol: "TCS", name: "Tata Consultancy Services", posts: 14, headlines: 6, dayPct: 1.2 },
    { symbol: "ITC", name: "ITC", posts: 9, headlines: 3, dayPct: -0.4 },
    { symbol: "HDFCBANK", name: "HDFC Bank", posts: 7, headlines: 5, dayPct: null },
  ],
};

// --- the daily bundle
const memory = emptyMemory();
const daily = await buildDaily(inputs, memory, { ai: false });
assert.deepEqual(daily.posts.map((p) => p.id), ["wrap", "stock", "scans", "calls", "buzz"], `notes: ${daily.notes.join("; ")}`);
assert.equal(daily.modelCalls, 0, "--no-ai makes no model calls");
for (const p of daily.posts) {
  assert.deepEqual(postProblems(p), [], `${p.id}: ${postProblems(p).join("; ")}`);
  for (const c of CHANNELS) {
    const v = p.channels[c];
    const all = [v.text, ...(v.thread ?? [])];
    assert(all.join("\n").includes(DISCLAIMER), `${p.id}/${c} has no disclaimer`);
    if (v.thread) {
      assert(all[0].includes(DISCLAIMER) && all[all.length - 1].includes(DISCLAIMER), `${p.id}/${c}: the thread opens and closes with the disclaimer`);
      assert(all.every((t) => (c === "x" ? xLength(t) <= LIMITS.x : true)));
    }
  }
  assert(p.channels.reddit.text.includes(`Disclosure: I build ${BRAND}`), "Reddit posts disclose who wrote them");
  assert(p.channels.linkedin.text.includes("How this is worked out"), "LinkedIn carries the method");
  assert(!p.channels.instagram.text.includes("utm_"), "Instagram captions do not carry tracking links");
  assert(p.alt.length > 20 && p.card.title.length > 3);
}
const wrap = daily.posts[0];
assert(wrap.headline.startsWith("The Nifty 50 rose 0.6% to 25,440 on Monday."), wrap.headline);
assert(wrap.headline.includes("64% of the 748 stocks we cover rose"), wrap.headline);
assert.equal(wrap.card.title, "64% of stocks rose");

// The stock of the day skips companies featured recently, and says which call kind it is.
assert.equal(pickStock(inputs, memory)?.symbol, "TITAN");
assert.equal(pickStock(inputs, { ...memory, featuredStocks: ["TITAN"] })?.symbol, "TRENT");
assert(!daily.posts[1].headline.includes("1152"), "no absurd figures");

// A scan record is never shown without the "any stock" figure, and caution scans are left out.
assert.equal(scansStory({ ...inputs, anyRecord: null }), null);
const scans = daily.posts[2];
assert(scans.points.slice(1).every((p) => p.includes("any stock, 49%")), "every scan line has the baseline");
assert(scans.points[0].includes("4 busiest") && scans.channels.x.text.includes(scans.points[0]), "X carries the answer to the question it asks");
assert(scans.card.note?.includes("Any stock: 49%"));

// Calls: a quote that mentions a share price target is never posted, and calls already posted are skipped.
const calls = daily.posts[3];
assert(calls.points.some((p) => p.startsWith("Aditya Birla Fashion and Retail cut a goal of its own")));
assert(calls.points.every((p) => !/price target/i.test(p)), "the price-target quote was left out");
assert(calls.points.some((p) => p.startsWith("Samhi Hotels raised a goal of its own: Cumulative cash target lifted.")), "falls back to the summary line");
assert.equal(calls.headline, "3 company calls read in the past two weeks: 2 companies raised goals of their own and 1 company cut a goal of its own.");
// We never claim that nobody cut a goal, and a day without a change has no post.
const onlyRaised = callsStory({ ...inputs, calls: [inputs.calls[1], { ...inputs.calls[2], raised: [], kind: "presentation" as const }] }, memory)!;
assert.equal(onlyRaised.headline, "2 company calls and presentations read in the past two weeks: 1 company raised a goal of its own.");
assert.equal(callsStory({ ...inputs, calls: [{ ...inputs.calls[2], raised: [] }] }, memory), null);
// The quote is the sentence with the goal's figure, not the one before it about last year's.
assert.equal(wordsFor("Cumulative cash FY26–FY30 ₹3,500 Cr", ["We had given you INR2,800 crores between FY26 and FY30.", "That number is going to INR3,500 crores."]), "That number is going to INR3,500 crores.");
assert.equal(wordsFor("Margin 25% by FY30", ["Now it looks like 2030."]), null);
assert.equal(wordsFor("Faster store openings", ["We will open stores faster."]), "We will open stores faster.");
assert.equal(calls.path, "/concalls?change=cut");
const after = remember(remember(memory, calls), daily.posts[1]);
assert.deepEqual(Object.keys(after.featuredCalls).sort(), ["ABFRL", "OLDCO", "SAMHI"]);
assert.deepEqual(after.featuredStocks, ["TITAN"]);
assert.equal(callsStory(inputs, after), null, "nothing new to post the next day");

// --- weekly, monthly, what's new
const weekly = buildWeekly(inputs);
assert.equal(weekly.posts.length, 1);
assert(weekly.posts[0].headline.startsWith("The Nifty fell 1.2% this week"));
const monthly = buildMonthly(inputs);
assert.equal(monthly.posts.length, 1);
assert(monthly.posts[0].points[0].includes("49%"), "the bar comes first");
assert.equal(buildMonthly({ ...inputs, anyRecord: null }).posts.length, 0);

const log = [
  "feat: earnings call summaries\x1f- Three lines per call, each opening to the sentence it came\n  from on the company's transcript\n- Refactor lib/guidance/concall.ts\nCo-Authored-By: someone\x1e",
  "chore: bump deps\x1f\x1e",
  "test: more checks\x1f\x1e",
  "fix: map colours on small screens\x1f\x1e",
  "fix: marketing posts claim only what the sources say\x1f- The news line explains jargon\x1e",
  "feat: post to X through Buffer\x1f- Marketing posts carry a picture\x1e",
].join("\n");
const changes = changesFromGitLog(log);
assert.deepEqual(changes, ["Three lines per call, each opening to the sentence it came from on the company's transcript", "Map colours on small screens"]);
assert.deepEqual(changesFromProgress("## Week 1\n- [x] old\n## Week 9\n- [x] Weekly page\n- [ ] not done\n- [x] Fix lib/x.ts typo"), ["Weekly page"]);
for (const o of OFFERINGS) {
  const at = o.tour.find((s) => s.do === "goto");
  assert(at?.do === "goto" && at.path.startsWith(o.path.split("?")[0]), `${o.id}: the clip starts on the page its post links to`);
  assert(!/[\u0900-\u097F]/.test(JSON.stringify(offeringStory(o, "2026-12-25").card)), `${o.id}: the picture tool breaks Hindi letters`);
}
const news = await buildWhatsNew(changes, "2026-12-20", { ai: false });
assert.equal(news.posts.length, 1);
assert.equal((await buildWhatsNew([], "2026-12-20", { ai: false })).posts.length, 0, "no post in a quiet week");

// --- the explainer's figure check
assert(figuresFrom("P/E 58.8 against 41.2 for the sector", "P/E: 58.8; typical for its sector: 41.2."));
assert(!figuresFrom("Profit grew 30% last year", "P/E: 58.8."), "a figure not in the facts sinks the answer");
assert(figuresFrom("Market value ₹4,14,000 crore", "Market value: ₹414000 crore."));
assert(staysOnBusiness("Belrise Industries makes parts for cars and motorcycles."));
assert(!staysOnBusiness("Investors may be looking at it because of its strong growth and recent acquisition."), "no guesses about why people might buy a share");
assert.deepEqual(businessLines({ ...inputs.stocks[0], about: null }), [], "nothing for a model to make up a business from");

// --- posters, without sending anything
const rt = blueskyRichText(`₹5 move. See ${tagged} #NSE`, tagged);
assert(rt.text.includes("bazaardots.app/stock/M&M") && !rt.text.includes("utm_"));
const linkFacet = rt.facets[0];
assert.equal(Buffer.from(rt.text).subarray(linkFacet.index.byteStart, linkFacet.index.byteEnd).toString(), "bazaardots.app/stock/M&M");
const tagFacet = rt.facets[1];
assert.equal(Buffer.from(rt.text).subarray(tagFacet.index.byteStart, tagFacet.index.byteEnd).toString(), "#NSE");
const keys = { key: "k", secret: "s", token: "t", tokenSecret: "ts" };
const h1 = oauthHeader("POST", "https://api.x.com/2/tweets", keys, "nonce", "1700000000");
assert(h1.startsWith("OAuth ") && h1.includes('oauth_signature="') && h1.includes('oauth_signature_method="HMAC-SHA1"'));
assert.equal(h1, oauthHeader("POST", "https://api.x.com/2/tweets", keys, "nonce", "1700000000"));
assert.notEqual(h1, oauthHeader("POST", "https://api.x.com/2/tweets", { ...keys, secret: "other" }, "nonce", "1700000000"));
for (const k of ["BUFFER_API_KEY", "TELEGRAM_BOT_TOKEN", "DISCORD_WEBHOOK_URL", "BLUESKY_APP_PASSWORD", "MASTODON_ACCESS_TOKEN", "X_API_KEY", "X_POSTING"]) delete process.env[k];
for (const c of ["telegram", "discord", "bluesky", "mastodon", "x"] as const) assert.equal(typeof configured(c), "string", `${c} counts as set up without keys`);
Object.assign(process.env, { X_API_KEY: "a", X_API_SECRET: "b", X_ACCESS_TOKEN: "c", X_ACCESS_SECRET: "d" });
assert.match(String(configured("x")), /X_POSTING/, "X stays off until X_POSTING=on, because it charges per post");
for (const k of ["X_API_KEY", "X_API_SECRET", "X_ACCESS_TOKEN", "X_ACCESS_SECRET"]) delete process.env[k];

// --- channel limits on a deliberately long story
const long = { ...daily.posts[2], points: Array.from({ length: 12 }, (_, i) => `Point ${i + 1}: ${"a long line of words ".repeat(14)}`) };
for (const c of CHANNELS) {
  const v = writeChannel(long, c);
  assert.deepEqual(postProblems({ ...long, channels: { ...daily.posts[2].channels, [c]: v } }).filter((x) => x.startsWith(`${c}:`)), [], `${c} overflows`);
}

// --- the card follows the site's flat style
const card = ["card", "art", "banner"].map((n) => fs.readFileSync(`lib/marketing/${n}.tsx`, "utf8")).join("\n");
assert(!/linear-gradient|radial-gradient|boxShadow|textShadow|backdropFilter|filter:\s*["'`]|blur\(/.test(card), "cards are flat: no gradients, glow or shine");
assert.equal(card.match(/MARK\b/g)?.length, 2, "marigold is defined once and used once, in the dot of the name");
// The old name was once split across tags in a picture, where a search for it finds nothing.
for (const n of fs.readdirSync("lib/marketing")) assert(!/\bstockaar\b|\bstoc</i.test(fs.readFileSync(`lib/marketing/${n}`, "utf8")), `${n} still has the old name`);

// --- outreach
const csv = 'id,name,status,contact,contact_source,notes\n"a","Name, with comma",approved,a@example.com,About page,"line one\nline ""two"""\n';
const parsed = parseCsv(csv);
assert.equal(parsed.length, 2);
assert.equal(parsed[1][1], "Name, with comma");
assert.equal(parsed[1][5], 'line one\nline "two"');
const base = readCreators(csv)[0];
assert.equal(readCreators(writeCreators([base]))[0].notes, base.notes, "CSV round trip");
const row = (over: Partial<Creator>): Creator => ({ ...base, id: "x", status: "approved", contact: "x@example.com", contact_source: "YouTube About page", last_contacted: "", ...over });
const none = new Set<string>();
assert.equal(blockedReason(row({}), none), null);
assert.match(blockedReason(row({ status: "drafted" }), none)!, /approved/);
assert.match(blockedReason(row({ contact_source: "" }), none)!, /contact_source/);
assert.match(blockedReason(row({ contact: "@handle" }), none)!, /email/);
assert.match(blockedReason(row({ last_contacted: "2026-12-01" }), none)!, /no follow-ups/);
assert.match(blockedReason(row({}), new Set(["x@example.com"]))!, /do-not-contact/);
const many = Array.from({ length: 9 }, (_, i) => row({ id: `c${i}`, contact: `c${i}@example.com` }));
const pick = pickToSend(many, none, { cap: 5, sentToday: 2, hasPitch: () => true });
assert.equal(pick.send.length, 3, "the daily cap counts what already went out today");
const crowd = Array.from({ length: 30 }, (_, i) => row({ id: `d${i}`, contact: `d${i}@example.com` }));
assert.equal(pickToSend(crowd, none, { cap: 500, sentToday: 0, hasPitch: () => true }).send.length, 20, "the cap can never pass 20");
assert.equal(pickToSend([row({ id: "a" }), row({ id: "b" })], none, { cap: 5, sentToday: 0, hasPitch: () => true }).send.length, 1, "one email per address");
const pitch = pitchFor(row({ name: "CA Rachana Ranade", kind: "person", platform: "YouTube", focus: "stock market basics" }), { link: "https://bazaardots.app/?utm_source=outreach", scans: SCANS.length, sender: "Stockaar" });
assert(pitch.body.startsWith("Hi Rachana,") && pitch.body.includes("watching your YouTube videos about stock market basics"), pitch.body.slice(0, 120));
assert(pitch.body.includes(OPT_OUT) && pitch.body.includes("not investment advice") && isClean(pitch.body) && isClean(pitch.subject));
assert(readPitchFile("Subject: Hello\n\nBody without the line")!.body.includes(OPT_OUT), "an edited pitch keeps the opt-out line");
assert.equal(readPitchFile("no subject line"), null);
// The starting list in the repository holds no contact details: the founder adds them from each creator's own published page.
const seed = readCreators(fs.readFileSync("marketing/outreach/creators.seed.csv", "utf8"));
assert(seed.length >= 5);
assert(seed.every((c) => !c.contact && !c.contact_source && !c.last_contacted && ["new", "skip"].includes(c.status)), "the seed list must not carry contact details");
const ignored = fs.readFileSync(".gitignore", "utf8");
for (const f of ["marketing/outreach/creators.csv", "marketing/outreach/pitches/", "marketing-out/"]) assert(ignored.includes(f), `${f} must stay out of git`);

// --- what investors are discussing: counts only, with the warning that talk is not a signal
const buzz = daily.posts[4];
assert(buzz.points[0].startsWith("Tata Consultancy Services (TCS): 14 forum posts and 6 headlines."), buzz.points[0]);
assert(buzz.points.at(-1)!.includes("says nothing about whether a company is a good investment"));

// --- one feature a day: every feature comes round, and each passes the rules on every channel
assert.equal(new Set(OFFERINGS.map((o) => o.id)).size, OFFERINGS.length);
const seen = new Set<string>();
for (let i = 0; i < OFFERINGS.length; i++) {
  const date = addDays("2026-12-01", i);
  seen.add(offeringFor(date).id);
  const b = buildOffering(date);
  assert.equal(b.posts.length, 1, `${date}: ${b.notes.join("; ")}`);
  const p = b.posts[0];
  assert.deepEqual(storyProblems(p), []);
  assert.deepEqual(postProblems(p), [], `${p.id}: ${postProblems(p).join("; ")}`);
  assert([...p.channels.youtube.title!].length <= 100 && p.channels.youtube.text.endsWith("#Shorts"), p.channels.youtube.title);
  assert(p.words!.length >= 3 && p.channels.youtube.title!.toLowerCase().includes(p.words![0].toLowerCase()), `the title says what people type: ${p.channels.youtube.title}`);
  assert.equal(new Set(p.tags.map((t) => t.toLowerCase())).size, 5, `${p.id}: five hashtags of its own`);
  assert.equal(p.channels.instagram.text.match(/#\w+/g)!.length, 5, "Instagram gets five, no more");
  assert(!p.channels.youtube.title!.includes("…"), `title stops mid-sentence: ${p.channels.youtube.title}`);
  assert(p.channels.youtube.text.includes(DISCLAIMER));
}
assert.equal(seen.size, OFFERINGS.length, "every feature is posted once per cycle");

// --- titles and search words
assert.equal(videoTitle("Cupid share price falls 23% today", ["Cupid share news"], "2026-12-30", 100), "Cupid share price falls 23% today | Cupid share news, 30 Dec");
assert.equal(videoTitle("Cupid share price falls 23% today", ["Cupid share news"], "2026-12-30", 52), "Cupid share price falls 23% today | Cupid share news", "the day goes first when room is short");
assert.equal(videoTitle("Cupid share price falls 23% today", ["Cupid share news"], "2026-12-30", 40), "Cupid share price falls 23% today");
assert.equal(videoTitle("Stock market today: Nifty falls 95 points", ["Stock market today"], "2026-12-30", 100), "Stock market today: Nifty falls 95 points", "nothing is said twice");
assert.equal(typedName("SBIN", "State Bank of India"), "SBI");
assert.equal(shareTag("LT", "Larsen & Toubro Limited"), "LTShare");
assert.equal(shareTag("CUPID", "Cupid Ltd"), "CupidShare", "#Cupid alone is somebody else");
assert(videoTags({ words: Array.from({ length: 80 }, (_, i) => `a search phrase ${i}`), tags: [] }).join(",").length < 500, "YouTube takes 500 characters");
assert.equal(shortTitle("Step-up SIP calculator", "What does a monthly SIP that rises every year add up to? Change the numbers and see.", 91), "Step-up SIP calculator: What does a monthly SIP that rises every year add up to?");
assert.equal(shortTitle("Capital gains", "A very long first sentence that goes on and on well past any sensible length for a title. Short.", 40), "Capital gains");
for (const o of OFFERINGS) {
  assert.equal(o.tour[0].do, "goto", `${o.id} starts on a page`);
  for (const st of o.tour) if (st.do === "goto") assert(st.path.startsWith("/"), `${o.id} records our own site only`);
  assert(o.path.startsWith("/"));
}

// --- new networks stay off without their keys, and their request details
for (const k of ["LINKEDIN_ACCESS_TOKEN", "INSTAGRAM_ACCESS_TOKEN", "YOUTUBE_REFRESH_TOKEN", "MARKETING_MEDIA_BASE_URL"]) delete process.env[k];
for (const c of ["linkedin", "instagram", "youtube"] as const) assert.equal(typeof configured(c), "string", `${c} counts as set up without keys`);
Object.assign(process.env, { INSTAGRAM_USER_ID: "1", INSTAGRAM_ACCESS_TOKEN: "t" });
assert.match(String(configured("instagram")), /MARKETING_MEDIA_BASE_URL/, "Instagram needs public media addresses");
delete process.env.INSTAGRAM_USER_ID;
delete process.env.INSTAGRAM_ACCESS_TOKEN;
assert.equal(escapeLinkedIn("Up 2% (today) #NSE *bold* a_b"), "Up 2% \\(today\\) \\#NSE \\*bold\\* a\\_b");
assert.equal(linkedInVersion(new Date("2026-12-22T00:00:00Z")), "202609");
assert.equal(linkedInVersion(new Date("2027-02-10T00:00:00Z")), "202611");

// --- picture sizes: phone-shaped for videos and Instagram, and every banner keeps its safe area inside the picture
assert.deepEqual(CARD_FORMATS.story, { width: 1080, height: 1920 });
for (const [k, b] of Object.entries(BANNERS)) assert(b.safe.width <= b.width && b.safe.height <= b.height, k);
assert(!/linear-gradient|radial-gradient|boxShadow|textShadow/.test(fs.readFileSync("lib/marketing/banner.tsx", "utf8")), "banners are flat");

// --- a "<" in a company's own words must not cost the post its place on every network
const angled = { ...inputs, stocks: inputs.stocks.map((s) => ({ ...s, name: `${s.name} <A>` })) };
const kept = await buildDaily(angled, memory, { ai: false });
const about = kept.posts.find((p) => p.id === "stock");
assert(about, `dropped: ${kept.notes.join("; ")}`);
assert(!/[<>]/.test(about.channels.youtube.title! + about.channels.youtube.text) && about.channels.telegram.text.includes("<A>"));

// --- posts saved before a channel existed are written again, not sent half empty
assert(isCurrent(daily) && !isCurrent(null));
const { youtube: _gone, ...older } = daily.posts[0].channels;
assert(!isCurrent({ ...daily, posts: [{ ...daily.posts[0], channels: older as typeof daily.posts[0]["channels"] }] }));

// --- X is one whole post, and a saved thread from before is written again
for (const p of daily.posts) {
  const x = p.channels.x;
  assert(!x.thread && x.text.includes(DISCLAIMER) && x.text.includes("utm_source=x") && xLength(x.text) <= LIMITS.x, `${p.id}: X is one post with its link and disclaimer`);
}
assert(!isCurrent({ ...daily, version: daily.version - 1 }), "posts in an older wording are written again");

// --- Buffer: posts to the right account, once, and says why when it does not
const acc = (over: Partial<BufferAccount>): BufferAccount => ({ id: "c1", organizationId: "o1", name: "stockaar", service: "twitter", type: "profile", isDisconnected: false, isLocked: false, ...over });
assert.deepEqual(pickAccount("x", [acc({})]), { account: acc({}) });
assert.match(JSON.stringify(pickAccount("x", [])), /no X account/);
assert.match(JSON.stringify(pickAccount("x", [acc({}), acc({ id: "c2" })])), /keep only the one/);
assert.match(JSON.stringify(pickAccount("x", [acc({ isDisconnected: true })])), /connected again/);
assert.match(JSON.stringify(pickAccount("linkedin", [acc({ service: "linkedin", type: "profile" })])), /personal LinkedIn profile/, "a personal profile is never posted to");
const liPage = acc({ id: "p1", service: "linkedin", type: "page" });
assert.deepEqual(pickAccount("linkedin", [acc({ service: "linkedin", type: "profile" }), liPage]), { account: liPage });

assert.match(JSON.stringify(pickAccount("facebook", [])), /no Facebook account is connected/);
assert.match(JSON.stringify(pickAccount("facebook", [acc({ service: "facebook", type: "group" })])), /Facebook group but no Facebook page/, "only our own page is posted to");
const fbPage = acc({ id: "f1", service: "facebook", type: "page" });

const realFetch = globalThis.fetch;
type Call = { url: string; body: { query: string; variables: { input?: Record<string, unknown> } } | null };
/** A stand-in for Buffer: `create` answers a new post, `looks` answer each later look at it. */
async function withBuffer(id: string, create: () => Response, looks: (object | null)[], channel: "x" | "linkedin" | "facebook", opts: { draft?: boolean; video?: Video } = {}) {
  process.env.BUFFER_API_KEY = `secret-${id}`;
  const calls: Call[] = [];
  const data = (d: object) => Response.json({ data: d });
  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    assert.equal((init?.headers as Record<string, string>).Authorization, `Bearer secret-${id}`);
    const body = typeof init?.body === "string" ? (JSON.parse(init.body) as Call["body"]) : null;
    calls.push({ url: String(url), body });
    if (String(url).startsWith("https://uploads.buffer.com/")) return Response.json({ id: "asset1", status: "ready" }, { status: 201 });
    assert.equal(String(url), "https://api.buffer.com");
    if (body!.query.includes("organizations")) return data({ account: { organizations: [{ id: "o1" }] } });
    if (body!.query.includes("channels(")) return data({ channels: [acc({}), liPage, fbPage, acc({ id: "me", service: "linkedin", type: "profile" })] });
    if (body!.query.includes("createPost")) return create();
    const next = looks.shift();
    if (!next) throw new Error("network down");
    return data({ post: next });
  }) as typeof fetch;
  try {
    return { result: await postViaBuffer(channel, daily.posts[0], { png: Buffer.from("png") }, { ...opts, looks: [0, 0, 0] }), calls };
  } finally {
    globalThis.fetch = realFetch;
    delete process.env.BUFFER_API_KEY;
  }
}
const bufferPost = (status: string, over: object = {}) => ({ id: "post1", status, externalLink: null, error: null, ...over });
const made = (status = "sending") => () => Response.json({ data: { createPost: { post: bufferPost(status) } } });
const inputOf = (calls: Call[]) => calls.find((c) => c.body?.query.includes("createPost"))!.body!.variables.input!;

const good = await withBuffer("a", made(), [bufferPost("sending"), bufferPost("sent", { externalLink: "https://x.com/stockaar/status/1" })], "x");
assert.deepEqual(good.result, { channel: "x", ok: true, ref: "post1", url: "https://x.com/stockaar/status/1" });
assert.deepEqual(inputOf(good.calls), { channelId: "c1", text: daily.posts[0].channels.x.text, mode: "shareNow", schedulingType: "automatic", assets: [{ image: { id: "asset1", metadata: { altText: daily.posts[0].alt } } }] });
assert.equal((await withBuffer("b", made(), [bufferPost("sent")], "linkedin").then((r) => inputOf(r.calls))).channelId, "p1", "LinkedIn goes to the page");
const onFacebook = await withBuffer("fb", made(), [bufferPost("sent")], "facebook").then((r) => inputOf(r.calls));
assert(onFacebook.channelId === "f1" && (onFacebook.assets as object[]).length === 1, "Facebook goes to the page, with its picture");
assert.deepEqual(onFacebook.metadata, { facebook: { type: "post" } });
fs.mkdirSync("marketing-out", { recursive: true });
fs.writeFileSync("marketing-out/check-clip.mp4", "mp4");
const reel = await withBuffer("reel", made(), [bufferPost("sent")], "facebook", { video: { file: "marketing-out/check-clip.mp4", mime: "video/mp4" } }).then((r) => inputOf(r.calls));
fs.rmSync("marketing-out/check-clip.mp4");
assert.deepEqual([reel.metadata, reel.assets], [{ facebook: { type: "reel" } }, [{ video: { id: "asset1" } }]], "a clip goes to Facebook as a Reel");
const refused = await withBuffer("c", made(), [bufferPost("error", { error: { message: "Status is a duplicate" } })], "x");
assert(!refused.result.ok && /X refused it: Status is a duplicate/.test(refused.result.error!));
const lost = await withBuffer("d", made(), [null, null, null], "x");
assert(lost.result.ok && /still sending/.test(lost.result.url!), "a post Buffer accepted is not sent again because the look-up failed");
const full = await withBuffer("e", () => Response.json({ data: { createPost: { message: "You have reached the limit of scheduled posts" } } }), [], "x");
assert(!full.result.ok && /reached the limit/.test(full.result.error!));
const limited = await withBuffer("f", () => new Response("{}", { status: 429, headers: { "Retry-After": "600" } }), [], "x");
assert(!limited.result.ok && /request limit is reached; free again in 10 min/.test(limited.result.error!));
const leaky = await withBuffer("g", () => Response.json({ errors: [{ message: "bad key secret-g", extensions: { code: "UNAUTHORIZED" } }] }), [], "x");
assert(!leaky.result.ok && !leaky.result.error!.includes("secret-g"), "errors never hold the key");
const draft = await withBuffer("h", made("draft"), [], "x", { draft: true });
assert(draft.result.ok && inputOf(draft.calls).saveToDraft === true);
process.env.BUFFER_API_KEY = "k";
assert(configured("x") === true && configured("linkedin") === true && configured("facebook") === true, "Buffer's key covers X, LinkedIn and Facebook");
delete process.env.BUFFER_API_KEY;
assert.equal(typeof configured("facebook"), "string", "Facebook stays off without Buffer");
for (const p of daily.posts) assert(p.channels.facebook.text.includes("utm_source=facebook") && p.channels.facebook.text.includes(DISCLAIMER), `${p.id}: Facebook has its link and disclaimer`);


// --- the daily short: topic, script, voice timing, results
{
  const h = (title: string, publisher: string) => ({ title, publisher, publishedAt: 1 });
  assert(aboutSister("CYIENT", "Cyient DLM cuts FY27 revenue growth guidance to 20-25%"), "Cyient DLM is another company");
  assert(!aboutSister("CYIENT", "Cyient Q3 profit rises on new orders"));
  assert(!aboutSister("YESBANK", "Yes Bank shares jump nearly 7% as SMFG keeps door open to higher stake"));
  assert(!aboutSister("CYIENT", "Cyient and Cyient DLM both fall"), "named on its own too");
  const news = [h("Yes Bank shares jump as SMFG keeps door open to higher stake", "Mint"), h("YES Bank surges to two-month high", "CNBC-TV18"), h("Stocks to watch: Yes Bank, NHPC", "Mint"), h("Sensex falls as IT and PSU banks drag", "Mint"), h("Nifty ends lower for third day", "CNBC-TV18")];
  const topics = companyTopics(news, () => 6.6);
  assert.deepEqual(topics.map((t) => [t.symbol, t.headlines.length, t.outlets.length]), [["YESBANK", 2, 2]], "round-ups are not about a company");
  const market = (pct: number) => marketTopic(news, pct);
  assert.equal(topicScore(market(-0.3)), 0, "a flat market is no story");
  assert(topicScore(market(-1)) > 0);
  assert.equal(topicScore({ ...topics[0], outlets: ["Mint"] }), 0, "one paper is not buzz");
  assert.equal(topicScore({ ...topics[0], dayPct: 0.4 }), 0, "nor is a share that did not move");
  assert.deepEqual(rankTopics([topics[0]], { recent: ["YESBANK"] }), [], "not the same company twice in a week");
  assert(newsworthy([h("Buy Yes Bank, target price ₹30", "ET"), news[0]]).length === 1, "tips are never summed up");

  assert(tellsMove("Yes Bank shares jumped 9.5% to a two-month high"));
  assert(tellsMove("Sensex fell 786 points, dragged by IT"));
  assert(!tellsMove("SMFG keeps the door open to a higher stake"));
  assert(!tellsMove("The company cut its growth goal to 20-25%"));
  assert(namesFrom("The fall came as Mint reported", "mint said") && !namesFrom("A deal with Reliance", "a deal was signed"));
  assert.equal(inPlainWords("SMFG keeps the door open."), "The Japanese bank SMFG keeps the door open.");

  const closes = Array.from({ length: 248 }, (_, i) => 20 + 5 * Math.sin(i / 30));
  const facts = { symbol: "YESBANK", name: "Yes Bank", date: "2026-12-24", dayPct: 6.6, price: 18, closes, pe: 15.2 };
  assert.deepEqual(hooksFor(6.6, -9, false), ["number", "contrast"], "'why' only when the papers give a reason");
  assert.deepEqual(hooksFor(6.6, 20, true), ["question", "number"], "a contrast needs the year to point the other way");
  for (const hook of HOOKS) for (const text of [null, "SMFG keeps the door open to a higher stake."]) {
    const plans = [
      companyPlan(facts, topics[0], { text, cause: !!text }, hook),
      companyPlan({ ...facts, dayPct: -11.04, closes: closes.slice(0, 40), pe: null }, topics[0], { text }, hook),
      marketPlan({ date: "2026-12-24", nifty: { price: 25280.4, changePct: -0.962 }, closes, inputs: { breadth: { up: 226, down: 520, flat: 4, highs: 1, lows: 2 }, sectors: ["Media", "Banks", "Metals", "FMCG", "Realty", "IT"].map((name, i) => ({ name, changePct: 0.8 - i * 0.5, n: 9 })) } }, market(-1), { text }, hook),
    ];
    for (const p of plans) {
      assert.deepEqual(planProblems(p), []);
      assert.equal(p.shots[0].show, "title");
      assert.equal(p.shots.at(-1)!.show, "end");
      const story = shortStory(p);
      assert.deepEqual(storyProblems(story), []);
      assert.deepEqual(postProblems(toPost(story)), []);
      if (!text) assert(!/^Why/.test(p.title) && !p.words.some((w) => /^why/.test(w)), "no 'why' in the title or the search words without a reason");
      const yt = toPost(story).channels.youtube;
      assert([...yt.title!].length <= 100 && /share price|share news|stock market/i.test(yt.title!), yt.title);
      assert.equal(story.tags.length, 5);
      if (p.kind === "company" && p.facts.length > 2) assert(!story.points.some((x) => x.includes(p.stat!.value.slice(1))), `the move is said once: ${story.points[0]}`);
    }
    assert(plans[2].shots[0].say.includes("246") || hook === "question", "the Nifty's points, as the exchange gives them");
    assert(!plans[1].shots.some((s) => s.show === "line" || s.show === "coins"), "no year chart for a new listing, no P/E without one");
  }

  // Much talked about, though it hardly moved.
  const crowd = { ...topics[0], outlets: ["Mint", "ET", "BS", "CNBC-TV18"], dayPct: 0.4 };
  assert(isTalkedAbout(crowd) && topicScore(crowd) > 0, "four papers are a story by themselves");
  const talk = companyPlan({ ...facts, dayPct: 0.4 }, crowd, { text: "SMFG keeps the door open to a higher stake." }, "talk");
  assert.deepEqual([...planProblems(talk), ...storyProblems(shortStory(talk)), ...postProblems(toPost(shortStory(talk)))], []);
  assert.equal(talk.title, "Yes Bank share news today: why everybody is talking about it");

  // A day that turned: up 222 points at its best, down 95 at the end.
  const turned = turnOf({ previousClose: 25274, lastPrice: 25179, dayHigh: 25496, dayLow: 25130 })!;
  assert.equal(turned.points, 222);
  assert.equal(turnOf({ previousClose: 25274, lastPrice: 25179, dayHigh: 25290, dayLow: 25130 }), null, "never really up");
  assert.equal(turnOf({ previousClose: 25274, lastPrice: 25600, dayHigh: 25650, dayLow: 25250 }), null, "never really down");
  assert(topicScore({ ...market(-0.38), turnedFrom: turned.pct }) > 0 && topicScore(market(-0.38)) === 0, "a small fall is a story when it was a rise at noon");

  // Gold, silver, oil, the dollar.
  const back = (n: number) => new Date(Date.parse("2026-12-30") - n * 86_400_000).toISOString().slice(0, 10);
  const slope = (from: number, peak: number, to: number): Day[] => Array.from({ length: 300 }, (_, i) => ({ day: back(299 - i), p: i < 60 ? from + ((peak - from) * i) / 60 : peak + ((to - peak) * (i - 60)) / 239 }));
  const gold = THEMES.find((t) => t.id === "GOLD")!;
  const goldNews = [h("Gold falls as dollar firms", "Mint"), h("Gold slips to two-month low", "ET"), h("Why gold is losing its shine", "BS"), h("Muthoot gold loan book grows", "Mint")];
  const goldDays = slope(100, 146, 101);
  assert.deepEqual([statOf(goldDays)!.kind, Math.round(statOf(goldDays)!.pct)], ["high", -31]);
  assert.deepEqual([statOf(slope(100, 72, 107))!.kind, Math.round(statOf(slope(100, 72, 107))!.pct)], ["low", 49]);
  assert.equal(statOf(slope(100, 101, 100.5)), null, "a flat year is no story");
  assert.equal(statOf(goldDays.slice(-100)), null, "nor is half a year");
  const goldTopic = themeTopic(gold, goldNews, goldDays);
  assert.equal(goldTopic.headlines.length, 3, "a lender's gold loans are not about gold");
  assert(topicScore(goldTopic) > 0 && topicScore({ ...goldTopic, outlets: ["Mint", "ET"] }) === 0, "a theme needs three papers");
  assert.deepEqual(rankTopics([goldTopic], { recent: ["GOLD"] }), [], "not gold twice in a week");
  for (const theme of THEMES) for (const days of [goldDays, slope(100, 72, 107), slope(89.9, 96.9, 93.6)]) for (const text of [null, "The dollar got stronger."]) {
    const p = themePlan(theme, "2026-12-30", days, { ...goldTopic, symbol: theme.id }, { text, cause: !!text });
    if (!p) continue;
    assert(p.shots.some((x) => x.show === "news" && (text ? x.say === text : x.say.includes("3 headlines"))), "the reason when there is one, else how much is written");
    const story = shortStory({ ...p, slot: "talk" });
    assert.deepEqual([...planProblems(p), ...storyProblems(story), ...postProblems(toPost(story))], []);
    assert.equal(story.id, "talk", "kept apart from the day's other video");
    assert(p.shots.at(-1)!.say.includes("follow"));
  }
  assert(themePlan(gold, "2026-12-30", goldDays, goldTopic, { text: null })!.shots.some((s) => s.say.includes("₹101")), "₹100 a year ago is ₹101 now");
  assert.deepEqual(inRupees([{ day: "2026-01-01", p: 60 }, { day: "2026-01-02", p: 60 }, { day: "2026-01-05", p: 50 }], [{ day: "2026-01-02", p: 90 }, { day: "2026-01-06", p: 95 }]), [{ day: "2026-01-02", p: 5400 }, { day: "2026-01-05", p: 4500 }], "at the last rate known that day");
  assert.equal(yearBack(Array.from({ length: 400 }, (_, i) => ({ day: back(399 - i), p: 1 }))).length, 361);

  // The year that broke the run.
  const levels = [["2014-12-31", 8283], ["2015-12-31", 7946], ["2016-12-30", 8186], ["2017-12-29", 10531], ["2018-12-31", 10863], ["2019-12-31", 12168], ["2020-12-31", 13982], ["2021-12-31", 17354], ["2022-12-30", 18105], ["2023-12-29", 21731], ["2024-12-31", 23645], ["2025-12-31", 26130], ["2026-12-30", 25179]] as const;
  const moves = yearMoves(levels.map(([day, p]) => ({ day, p })));
  assert.deepEqual([brokeRun(moves, 2026)!.run, brokeRun(moves, 2026)!.last], [10, 2015]);
  assert.equal(brokeRun(moves, 2025), null, "one more good year is no surprise");
  assert.deepEqual([yearDue("2026-12-30"), yearDue("2026-12-31"), yearDue("2027-01-02"), yearDue("2027-01-09")], [null, 2026, 2026, null]);
  const counts = readYearPage("<h2>The Nifty 50 fell 3.6% in 2026 so far</h2><li>Of every 100 companies, <!-- -->59 fell</li><li>31 companies doubled, 23 halved</li>");
  assert.deepEqual(counts, { nifty: "3.6", fell: 59, doubled: 31, halved: 23 });
  for (const c of [counts, {}]) {
    const p = yearPlan("2026-12-31", 2026, moves, c)!;
    assert.deepEqual([...planProblems(p), ...storyProblems(shortStory(p)), ...postProblems(toPost(shortStory(p)))], []);
  }

  // The news line: no guesses about tomorrow, no paper's own sentence, no empty one.
  assert(looksAhead("Fed rate path to shape commodities in 2027") && looksAhead("Gold is likely to stay high") && !looksAhead("The price fell after the dollar got stronger."));
  assert(copies("Gold slips to a two-month low as dollar firms today.", ["Gold slips to a two-month low as dollar firms today"]) && !copies("Gold got cheaper because the dollar got stronger.", ["Gold slips to a two-month low as dollar firms"]));
  assert(onlyRestates("Gold fell today, as noted in the commodity market review."));
  assert(onlyRestates("The gold price fell sharply in 2026.") && !onlyRestates("The price fell after a cyber incident at its bank."));
  assert(givesReason(["Laurus Labs shares fall 9% after FDA letter"]) && !givesReason(["Jio Financial flags cyber incident at Jio Payments Bank unit"]), "an event on the same day is not a reason");
  const strikes = ["Oil slips despite fresh Houthi strikes on Saudi energy facilities"];
  assert(turnsAround("Houthi strikes on Saudi energy facilities caused crude oil prices to slip.", strikes), "a cause must not be turned around");
  assert(!turnsAround("Crude oil slipped despite Houthi strikes on Saudi energy sites.", strikes) && !turnsAround("Oil fell because a surplus of crude is building.", strikes));
  // A broker quoted at the end of a headline is not what the headline is about.
  const about = companyTopics([{ title: "Dixon Technologies' display project on track despite HKC equity exit: IIFL", publisher: "A", publishedAt: 1, url: "" }, { title: "IIFL Finance gets interim tax relief", publisher: "B", publishedAt: 1, url: "" }] as never, () => -9);
  assert.deepEqual(about.map((t) => [t.symbol, t.headlines.length]).sort(), [["DIXON", 1], ["IIFL", 1]]);
  // Two companies' stories in one headline: each clip only gets its own (30 December 2026).
  const two = "IIFL Finance gets interim tax relief; Dixon Technologies says display project on track";
  assert.equal(ownPart("IIFL", two), "IIFL Finance gets interim tax relief");
  assert.equal(ownPart("DIXON", two), "Dixon Technologies says display project on track");
  assert.equal(ownPart("IIFL", two.replace(";", ",")), "IIFL Finance gets interim tax relief");
  for (const whole of ["Infosys, TCS shares fall after weak US jobs data", "TCS wins a large order from Infosys", "IIFL Finance falls 9%; tax worries return"]) assert.equal(ownPart("INFY", whole), whole);
  assert.equal(inPlainWords("The Fed kept its rates."), "The US central bank kept its rates.");

  // Hashtags: Instagram takes five, X gets two when the message still fits.
  const goldPost = toPost(shortStory({ ...themePlan(gold, "2026-12-30", goldDays, goldTopic, { text: null })!, slot: "talk" }));
  assert.equal((goldPost.channels.instagram.text.match(/#\w+/g) ?? []).length, 5);
  assert(goldPost.channels.x.text.endsWith("#GoldPrice #Gold"));

  assert.deepEqual(spokenWords("It got a ₹1,034 crore order, up 9.5%."), ["It", "got", "a", "1034", "crore rupees", "order,", "up", "9.5 percent."]);
  assert.deepEqual(spokenWords("₹15 for every ₹1 it earned"), ["15 rupees", "for", "every", "1 rupee", "it", "earned"]);
  assert.equal(spokenWords("on Bazaardots.")[1], "Bazaar dots.");
  assert.deepEqual([101, 943000, 20000000].map(inWords), ["one hundred one", "nine lakh forty three thousand", "two crore"], "numbers the Indian way");
  assert.deepEqual(aloud("₹9,750 of tax, up 0.8%."), ["nine thousand seven hundred fifty rupees", "of", "tax,", "up", "zero point eight percent."]);
  assert.deepEqual(aloud("Free on Bazaardots!"), ["Free", "on", "Bazaar dots!"]);
  const timed = timeWords("Up 9% today.", [[0, 0.2], [0.3, 0.5], [0.5, 0.9], [1, 1.4]], 1.5);
  assert.deepEqual(timed.map((w) => [w.start, w.end]), [[0, 0.2], [0.3, 0.9], [1, 1.4]], "'9%' is two spoken words");
  const shared = timeWords("Up 9% today.", [[0.1, 1.3]], 1.5);
  assert(shared[0].start === 0.1 && Math.abs(shared[2].end - 1.3) < 1e-9 && shared[1].start === shared[0].end, "shared out when the voice joined words");
  assert.deepEqual([thin(closes, 120).length, thin(closes, 120)[0], thin(closes, 120).at(-1)], [120, closes[0], closes.at(-1)]);

  // Learning: nothing known takes turns, results lean the choice, one lucky post does not settle it.
  const turns = ["2026-12-21", "2026-12-22", "2026-12-23"].map((d) => choose("hook", HOOKS, {}, d));
  assert.equal(new Set(turns).size, 3, "each opening gets its turn");
  const sent = (n: number, hook: string, likes: number): Sent => ({ date: `2026-11-${String(n).padStart(2, "0")}`, post: "short", channel: "bluesky", ref: `at://${n}`, at: "2026-11-01T00:00:00Z", traits: { hook }, counts: { likes } });
  const many = Array.from({ length: 24 }, (_, i) => sent(i + 1, HOOKS[i % 3], i % 3 === 2 ? 9 : 1));
  assert.equal(choose("hook", HOOKS, learn(many), "2026-12-24"), "contrast", "what does better is chosen");
  assert(learn([sent(1, "number", 0), sent(2, "question", 0), sent(3, "contrast", 50)]).hook.contrast.mean < 0.5, "one lucky video counts for little");
  assert.equal(leanOf("topic", "market", {}), 1);
  const now = Date.parse("2026-12-24T12:00:00Z");
  const old = { ...sent(1, "number", 1), counts: undefined, at: "2026-12-22T12:00:00Z" };
  const today = { ...old, ref: "at://new", at: "2026-12-24T11:00:00Z" };
  const read = await readResults([old, today, { ...old, channel: "mastodon", ref: "7" }], now, { bluesky: () => async (refs) => new Map(refs.map((r) => [r, { likes: 4 }])), mastodon: () => async () => { throw new Error("503"); } });
  assert.deepEqual(read.sent.map((s) => s.counts?.likes), [4, undefined, undefined], "a day old is read, an hour old is not, and a network that fails is left alone");
  assert.deepEqual(read.notes, ["mastodon: results not read (503)"]);
}

// --- the films: scripts, timing, sound
{
  assert.deepEqual(parseSay("Try *one page!* now"), { text: "Try one page! now", words: [{ text: "Try", star: false }, { text: "one", star: true }, { text: "page!", star: true }, { text: "now", star: false }] });
  assert(wordmark("Bazaardots").includes("dot"), "the logo's o is the dot");
  const FACTS: Record<string, Record<string, string>> = {
    "hindi-search": { n: "77", all: "750", rules: "Under ₹10,000 Cr, Debt, as % of equity ≤ 50%, Profit growth ≥ 5%" }, "english-search": { n: "16", all: "750", rules: "Defence, Management outlook: positive or better" }, "hinglish-search": { n: "1", all: "750" },
    "scan-record": { a: "55", b: "49" }, concalls: { n: "660" }, "market-map": { n: "400" }, "sip-calculator": { value: "43,41,925", put: "19,06,349" }, "capital-gains": { gain: "2,00,000", tax: "9,750" },
    "connect-dots": { from: "BSE", to: "Avenue Supermarts", best: "3" }, "mutual-funds": { all: "2,118", n: "345", direct: "71", regular: "50" }, calculators: { back: "1.04", half: "More than half of it is interest" },
  };
  const wordsOf = (shots: Shot[]) => shots.reduce((n, s) => n + plainSay(s.say).split(" ").length, 0);
  // With the page's figures and without any: a page that changed must not break the film or make it claim something.
  for (const o of OFFERINGS) for (const facts of [FACTS[o.id] ?? {}, {}]) {
    const shots = o.film(facts);
    const why = `${o.id}${facts === FACTS[o.id] ? "" : " without figures"}`;
    assert.equal(shots.at(-1)!.show, "end", why);
    assert.equal(shots.filter((s) => s.show === "end").length, 1, why);
    for (const s of shots) {
      assert.deepEqual(problems(plainSay(s.say)), [], `${why}: ${s.say}`);
      assert.equal((s.say.match(/\*/g) ?? []).length % 2, 0, `${why}: a star is not closed: ${s.say}`);
      assert(!/undefined|NaN|null/.test(JSON.stringify(s)), `${why}: a figure is missing: ${JSON.stringify(s)}`);
    }
    assert(wordsOf(shots) <= 75, `${why}: ${wordsOf(shots)} words is too long to hold anyone`);
    // Every part of a page a shot points at is one the tour looks for.
    const looked = new Map(o.tour.flatMap((s) => (s.do === "take" ? [[s.as, Object.keys(s.marks ?? {})] as const] : [])));
    for (const s of shots) {
      const uses = s.show === "cards" ? s.marks.map((m) => [s.take, m]) : s.show === "phone" ? [[s.take, s.from?.mark], [s.take, s.tap?.mark], [s.then?.take ?? s.take, s.then?.view?.mark], ...(s.moves ?? []).map((m) => [s.then && s.tap && m.at > s.tap.at ? s.then.take : s.take, m.to.mark])] : [];
      for (const [take, mark] of uses) assert(looked.has(take!) && (!mark || looked.get(take!)!.includes(mark)), `${why}: ${take}/${mark} is not in the tour`);
    }
    // Every cut is on the beat, nothing overlaps, and every word is over before the cut.
    const tl = layOut(shots, speak(shots.map((s) => plainSay(s.say)), { dir: "." }), seedOf(o.id));
    assert(tl.seconds >= 11 && tl.seconds <= 32, `${why}: ${tl.seconds.toFixed(1)} s`);
    for (const [i, s] of tl.scenes.entries()) {
      const beats = (s.at / tl.beat) * 2;
      assert(Math.abs(beats - Math.round(beats)) < 1e-6, `${why}: cut ${i} is off the beat`);
      assert.equal(s.at, i ? tl.scenes[i - 1].until : 0);
      assert(s.at + (s.words.at(-1)?.end ?? 0) <= s.until, `${why}: cut ${i} falls into a word`);
      assert(i === 0 || s.look !== tl.scenes[i - 1].look, `${why}: two shots in a row look the same`);
    }
    assert(tl.cues.length > 5 && tl.cues.every((c) => c.at >= 0 && c.at < tl.seconds), why);
  }
  // A page that changed costs a close-up, not the video.
  const page = { image: "", height: 900, marks: { a: { x: 0, y: 0, w: 9, h: 9 } }, typing: {} };
  const got = fit([{ say: "x", show: "cards", take: "p", marks: ["a", "gone"] }, { say: "x", show: "cards", take: "p", marks: ["gone"] }, { say: "x", show: "phone", take: "nowhere" }, { say: "x", show: "phone", take: "p", from: { mark: "gone", zoom: 2 } }], { pages: { p: page }, facts: {}, missing: [] } as Takes);
  assert.deepEqual(got.shots.map((s) => [s.show, s.show === "cards" ? s.marks : s.show === "phone" ? s.from?.mark : null]), [["cards", ["a"]], ["phone", undefined], ["phone", undefined]]);
  assert.equal(got.notes.length, 2);
  // The music is written here: the same day gives the same tune, and it never clips or falls silent.
  const score = { seconds: 6, bpm: 112, seed: 5, drop: 2, last: 4 };
  const one = compose(score), two = compose(score);
  const loud = (x: Float32Array) => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  assert(one.l.every((v, i) => v === two.l[i]), "the same seed gives the same tune");
  assert(one.l.every(Number.isFinite) && loud(one.l) > 0.05, "there is music");
  assert(loud(effects([{ at: 0.1, sound: "pop" }, { at: 0.3, sound: "ding" }], 1).l) > 0.02, "and sounds");
}

// --- new listings: clips that only say what happened, with the figures of our own page
{
  const issue = (s: string, n: string, at: number, close: string, more: Partial<Issue> = {}): Issue => ({ s, n, b: "main", open: close, close, lo: at, hi: at, at, ...more });
  const carlsberg = issue("CARLINDIA", "Carlsberg India", 425, "2026-12-21", { asked: { all: 64.76 } });
  const file: IssueFile = { builtAt: 1, day: "2026-12-23", list: [
    carlsberg, issue("OLDIPO", "Old Issue", 100, "2026-12-08"), issue("SAMEDAY", "Closes Today", 100, "2026-12-24"), issue("TINY", "Tiny Works", 100, "2026-12-21", { b: "sme" }),
    issue("SETTLED", "Listed Before", 100, "2026-12-18", { on: "2026-12-23", first: [101, 102], now: 102 }), { ...issue("NOPRICE", "No Price Yet", 100, "2026-12-21"), at: undefined },
  ] };
  assert.deepEqual(mayList(file, "2026-12-24").map((i) => i.s), ["CARLINDIA"]);
  const days = [{ day: "2026-12-24", p: 503.8 }];
  const first = firstDay(carlsberg, "2026-12-24", [509, 505], days)!;
  assert.deepEqual(first, { symbol: "CARLINDIA", name: "Carlsberg India", day: "2026-12-24", issue: 425, path: [509, 505], first: 503.8, asked: 64.76 });
  assert.equal(firstDay(carlsberg, "2026-12-24", [], [{ day: "2026-12-20", p: 400 }, ...days]), null, "a share that traded before is not new");
  assert.equal(firstDay(carlsberg, "2026-12-28", [], days), null, "yesterday's newcomer is not today's");
  assert.equal(firstDay(carlsberg, "2026-12-24", [], []), null, "no price, no clip");
  assert.equal(firstDay({ ...carlsberg, on: "2026-12-24", first: [509, 504] }, "2026-12-24", [], [])!.first, 504, "NSE's own closing price comes first");
  assert.equal(firstDay({ ...carlsberg, s: "PRISMOYO", n: "Oravel Stays" }, "2026-12-24", [], days)!.name, "OYO");

  // Both sentences, however the page wraps them.
  const said = readIpoPage('<h2><span class="x">77<!-- --> of the last <!-- -->100<!-- --> rose on day one.</span> <span>57<!-- --> are above water now.</span></h2>')!;
  assert.deepEqual(said, { n: 100, one: 77, now: 57 });
  assert.equal(readIpoPage("<h1>Not found</h1>"), null);

  assert(aboutNewcomer("OYO", "OYO shares list at 4% premium") && aboutNewcomer("Carlsberg India", "Carlsberg shares jump on debut") && !aboutNewcomer("Hotel Polo Towers", "Hotel stocks fall as travel slows"));
  assert(!aboutNewcomer("Carlsberg India", "Carlsberg India IPO GMP today signals 20% gain"), "never the unofficial price");
  const head = (title: string, publisher = "Mint") => ({ title, publisher, publishedAt: 1, url: "" });
  const day = listingTopic(first, [head("Carlsberg India lists at 20% premium"), head("Carlsberg shares end day one higher", "ET")] as never);
  assert(topicScore(day) > 3 && topicScore({ ...day, outlets: ["Mint"] }) === 0, "two papers make a first day a story");
  const talk = roundupTopic(["A", "B", "C"].map((p) => head("IPO rush ends the year", p)) as never);
  assert(topicScore(talk) > 0 && topicScore(talk) < topicScore({ ...talk, kind: "theme", dayPct: -31 }), "the round-up gives way to a real move");

  const past = (n: number): IssueFile => ({ builtAt: 1, day: "2026-12-30", list: Array.from({ length: n }, (_, i) => issue(`X${i}`, `Example${i} Works (India)`, 100, "2026-11-20", { on: "2026-11-25", first: [100, 90 + (i % 30)], now: 60 + i, seen: "2026-12-30" })) });
  const fell: Newcomer = { ...first, symbol: "HOTELPOLO", name: "Hotel Polo Towers", issue: 268, first: 242, path: [], asked: 1.09 }, still: Newcomer = { ...first, symbol: "SDE", name: "Sagar Defence Engineering", issue: 98, first: 97.11, path: [] };
  for (const text of [null, "Its beer sales grew by a tenth last year."]) for (const p of [...[first, fell, still].map((n) => listingPlan(n, said, day, { text })), roundupPlan("2026-12-30", past(100), said)]) {
    assert(p);
    const story = shortStory(p), post = toPost(story);
    assert.deepEqual([...planProblems(p), ...storyProblems(story), ...postProblems(post)], []);
    assert(!/\b(?:apply for|subscribe to|GMP|gr[ea]y market)\b/i.test([p.title, ...p.facts].join(" ")), p.title);
    assert(/IPO/.test(post.channels.youtube.title!) && p.tags.length === 5 && post.channels.x.text.includes("/ipos"), post.channels.youtube.title);
    const looked = p.tour.flatMap((s) => (s.do === "take" ? Object.keys(s.marks ?? {}) : []));
    for (const s of p.shots) if (s.show === "phone") for (const m of s.moves ?? []) assert(!m.to.mark || looked.includes(m.to.mark), "the camera goes to something that was marked");
    const tl = layOut(p.shots, speak(p.shots.map((s) => plainSay(s.say)), { dir: "." }), 3);
    assert(tl.seconds >= 11 && tl.seconds <= 38, `${p.symbol}: ${tl.seconds.toFixed(1)} s`);
  }
  const wanted = listingPlan({ ...fell, asked: 6.52 }, said, day, { text: null }).shots.find((s) => s.show === "count" && s.after === " times");
  assert(wanted?.show === "count" && wanted.value === 6.5 && wanted.digits === 1 && wanted.say.includes("6.5 times"), "the screen shows the figure the voice says");
  assert(listingPlan(still, said, day, { text: null }).shots[0].say.includes("hardly"), "under one percent is no move");
  assert(listingPlan(fell, said, day, { text: null }).title.endsWith("down 9.7%"));
  assert.equal(roundupPlan("2026-12-30", past(20), said), null, "too few to say anything");
}

console.log("marketing checks passed");
