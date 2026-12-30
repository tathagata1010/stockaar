// Picks the topic of a news video from the day's headlines and collects the figures for it. If
// the first choice has a gap (no year of prices, a share split) the next one is tried.
//   short: what moved on the market today; a theme only when nothing did.
//   talk:  whatever is talked about most, gold and the dollar included, and the year when it ends.
// No topic comes twice in a week, and the two videos of a day are never about the same thing.
import { getFundamentals } from "@/lib/fundamentals";
import { getAllIndices, getFreshIndices } from "@/lib/market";
import { NSE_SYMBOLS } from "@/lib/nse-symbols";
import { getQuotes } from "@/lib/upstox";
import { siteUrl } from "@/lib/seo";
import { companyTopics, isTalkedAbout, liveHeadlines, marketTopic, newsworthy, rankTopics, topicScore, turnOf, type Topic } from "./buzz";
import { sumUpNews } from "./explain";
import { confirmedMoves, gatherInputs, recentlySplit } from "./gather";
import { daysOf, readYearPage, themeDays, themePlan, themeTopic, THEMES, yearDue, yearMoves, yearPlan } from "./hot";
import { ipoPage, listingPlan, listingTopic, newcomers, newListings, ROUNDUP, ROUNDUP_EVERY, roundupPlan, roundupTopic } from "./ipo";
import { calledName, companyPlan, hooksFor, marketPlan, planProblems, yearOf, type NewsSlot, type ShortPlan } from "./short";
import { choose, leanOf, learn, type Learned, type Sent } from "./results";

export type Today = { plan: ShortPlan; notes: string[]; modelCalls: number };

const yearOfCloses = async (yahooSymbol: string): Promise<number[]> => (await daysOf(yahooSymbol)).map((d) => d.p);

/** The Nifty's year, once the site's own page on it says the same figure. `asked`: for a draft, whatever the page says. */
async function planYear(date: string, year: number, asked: boolean, skip: (why: string) => void): Promise<ShortPlan | null> {
  const [days, html] = await Promise.all([
    daysOf("^NSEI", "15y"),
    fetch(`${siteUrl()}/${year}`, { signal: AbortSignal.timeout(60_000) }).then((r) => (r.ok ? r.text() : "")).catch(() => ""),
  ]);
  const moves = yearMoves(days);
  const counts = readYearPage(html);
  const plan = yearPlan(date, year, moves, counts);
  if (!plan) { skip("the year broke no run worth telling"); return null; }
  const ours = Math.abs(moves.find((m) => m.year === year)!.pct).toFixed(1);
  if (!asked && counts.nifty !== ours) { skip(`our page on it says ${counts.nifty ?? "nothing yet"}, the index says ${ours}`); return null; }
  return plan;
}

export async function planToday(session: string, memory: { shorts?: { date: string; symbol: string }[]; sent?: Sent[] }, opts: { slot?: NewsSlot; /** False on a day the market did not open: yesterday's moves are not today's news. */ traded?: boolean; ai?: boolean; only?: string; log?: (m: string) => void } = {}): Promise<Today | null> {
  const log = opts.log ?? (() => {});
  const slot = opts.slot ?? "short";
  const traded = opts.traded ?? true;
  const notes: string[] = [];
  let modelCalls = 0;
  const learned: Learned = learn(memory.sent ?? []);

  const skipped = (symbol: string) => (why: string) => { notes.push(`${symbol} skipped: ${why}`); log(`${symbol} skipped: ${why}`); };
  const lately = (memory.shorts ?? []).filter((s) => Date.parse(session) - Date.parse(s.date) <= 6 * 86_400_000);
  const recent = opts.only ? [] : lately.map((s) => s.symbol);

  // The year comes first on the few days it is due.
  const year = opts.only ? Number(/^YEAR(\d{4})$/.exec(opts.only)?.[1]) || null : slot === "talk" ? yearDue(session) : null;
  if (year && !recent.includes(`YEAR${year}`)) {
    const plan = await planYear(session, year, !!opts.only, skipped(`YEAR${year}`));
    if (plan && !planProblems(plan).length) return { plan: { ...plan, slot }, notes, modelCalls };
  }

  const headlines = await liveHeadlines().catch(() => []);
  if (headlines.length < 30) {
    log(`only ${headlines.length} headlines could be read`);
    return null;
  }
  const listed = new Map(NSE_SYMBOLS.map((e) => [e.symbol, e]));
  const named = traded ? companyTopics(headlines, () => null).filter((t) => t.outlets.length >= 2 && listed.has(t.symbol)) : [];
  const [quotes, indices, themes, issues] = await Promise.all([
    getQuotes(named.map((t) => ({ symbol: t.symbol, exchange: listed.get(t.symbol)!.exchange }))).catch(() => []),
    // Asked for afresh: the stored copy can be from before the closing trades were counted. A closing
    // figure states its own move; before that only the feed's own word for it counts.
    getFreshIndices().then((all) => (all.length ? all : getAllIndices())).then(async (all) => { const n = all.find((i) => i.yahooSymbol === "^NSEI"); return n?.closed ? [n] : n ? confirmedMoves([n]) : []; }).catch(() => []),
    themeDays().catch(() => new Map<string, never>()),
    newListings(log).catch((e) => { log(`new listings left out: ${(e as Error).message}`); return null; }),
  ]);
  // Companies on their first day. A draft may ask for one that listed on another day.
  const arrived = issues && (traded || opts.only) ? await newcomers(issues, session, opts.only).catch(() => []) : [];
  const quote = new Map(quotes.map((q) => [q.symbol, q]));
  // Until the closing trades are counted the points are not the day's points.
  const nifty = traded && indices[0]?.closed ? indices[0] : undefined;
  if (traded && !nifty) notes.push("the market itself left out: its closing figure is not in yet");
  const turn = nifty ? turnOf(nifty) : null;
  const lean = { company: leanOf("topic", "company", learned), market: leanOf("topic", "market", learned), theme: leanOf("topic", "theme", learned), ipo: leanOf("topic", "ipo", learned) };
  const rank = (topics: Topic[]) => rankTopics(topics, { recent, lean });
  // The market may come back the next day, but not twice in one.
  const marketDone = !opts.only && lately.some((s) => s.symbol === "MARKET" && s.date === session);
  const moved = rank([
    ...named.map((t): Topic => ({ ...t, dayPct: quote.get(t.symbol)?.changePct ?? null })).filter((t) => t.dayPct !== null),
    ...arrived.map((n) => listingTopic(n, headlines)),
    ...(nifty && !marketDone ? [{ ...marketTopic(headlines, nifty.changePct), turnedFrom: turn?.pct }] : []),
  ]);
  // When the market is the day's story, it is worth waiting for its closing figure, though not all evening.
  if (slot === "short" && traded && !nifty && indices[0] && !opts.only && Date.now() < Date.parse(`${session}T18:30:00+05:30`)) {
    const market = topicScore({ ...marketTopic(headlines, indices[0].changePct), turnedFrom: turnOf(indices[0])?.pct });
    if (market > (moved[0]?.score ?? 0)) {
      log("the market is today's story, but its closing figure is not in yet");
      return null;
    }
  }
  const roundupDone = !opts.only && (memory.shorts ?? []).some((s) => s.symbol === ROUNDUP && Date.parse(session) - Date.parse(s.date) <= ROUNDUP_EVERY * 86_400_000);
  const popular = rank([
    ...THEMES.flatMap((t) => { const days = themes.get(t.id); return days ? [themeTopic(t, headlines, days)] : []; }),
    ...(slot === "talk" && issues && !roundupDone ? [roundupTopic(headlines)] : []),
  ]);
  const ranked = slot === "talk" ? [...moved, ...popular].sort((a, b) => b.score - a.score) : [...moved, ...popular];
  if (opts.only) ranked.splice(0, ranked.length, ...ranked.filter((t) => t.symbol === opts.only));
  log(`${headlines.length} headlines today; most talked about: ${ranked.slice(0, 5).map((t) => `${t.symbol} ${t.score.toFixed(1)}`).join(", ") || "nothing with a real move"}`);
  notes.push(`topics considered: ${ranked.slice(0, 5).map((t) => `${t.symbol} (${t.outlets.length} papers, ${t.dayPct?.toFixed(1)}%)`).join(", ")}`);

  for (const topic of ranked.slice(0, 5)) {
    const theme = THEMES.find((t) => t.id === topic.symbol && topic.kind === "theme");
    const newcomer = topic.kind === "ipo" ? arrived.find((n) => n.symbol === topic.symbol) : undefined;
    const about = theme ? theme.about : newcomer ? `${newcomer.name}, on its first day on the stock market,` : topic.symbol === ROUNDUP ? "new listings" : topic.kind === "market" ? "the Indian stock market" : calledName(topic.symbol, listed.get(topic.symbol)!.name).replace(/,$/, "");
    const skip = skipped(topic.symbol);
    if (topic.kind === "company" && (Math.abs(topic.dayPct ?? 0) > 25 || (await recentlySplit([topic.symbol])).size)) { skip("a share split or bonus makes the move unreliable"); continue; }

    const said = topic.kind === "ipo" ? await ipoPage() : null;
    if (topic.kind === "ipo" && !said) { skip("our page on IPOs could not be read"); continue; }

    const days = theme ? themes.get(theme.id)! : [];
    // A theme's figure is about the year; the news is about the day.
    const today = theme ? days[days.length - 1].p - days[days.length - 2].p : topic.dayPct ?? 0;
    // What gold did to the market is not what moved gold. On a day without trading there is no move for the papers to explain.
    const news: Awaited<ReturnType<typeof sumUpNews>> = traded && topic.symbol !== ROUNDUP ? await sumUpNews(about, today >= 0 ? "up" : "down", newsworthy(theme ? topic.headlines.filter((h) => !/sensex|nifty/i.test(h.title)) : topic.headlines), { ai: opts.ai }) : { text: null, called: false };
    if (news.called) modelCalls++;
    if (news.why) notes.push(`${topic.symbol} news line left out: ${news.why}`);

    let plan: ShortPlan | null;
    if (theme) plan = themePlan(theme, session, days, topic, news);
    else if (topic.kind === "ipo") plan = newcomer ? listingPlan(newcomer, said!, topic, news) : roundupPlan(session, issues!, said!);
    else if (topic.kind === "market") {
      const [inputs, closes] = await Promise.all([gatherInputs({ warm: true, freshQuotes: true, log }), yearOfCloses("^NSEI")]);
      if (!inputs || !nifty) { skip("market figures missing"); continue; }
      const year = yearOf({ closes, price: nifty.lastPrice });
      const hook = turn ? "contrast" : choose("hook", hooksFor(nifty.changePct, year?.pct ?? null, !!news.cause), learned, session);
      plan = marketPlan({ date: session, nifty: { price: nifty.lastPrice, changePct: nifty.changePct }, closes, inputs, turn: turn?.points }, topic, news, hook);
    } else {
      const entry = listed.get(topic.symbol)!;
      const q = quote.get(topic.symbol)!;
      const [closes, f] = await Promise.all([yearOfCloses(`${entry.symbol}.${entry.exchange === "BSE" ? "BO" : "NS"}`), getFundamentals(entry.symbol, entry.exchange).catch(() => null)]);
      const facts = { symbol: entry.symbol, name: calledName(entry.symbol, entry.name), date: session, dayPct: q.changePct, price: q.lastPrice, closes, pe: typeof f?.trailingPE === "number" ? f.trailingPE : null };
      const year = yearOf(facts);
      if (!news.text && !year) { skip("neither news nor a year of prices to show"); continue; }
      // Hardly moved, but the papers are full of it: then the news is the story.
      const talk = Math.abs(q.changePct) < 2 && isTalkedAbout(topic);
      if (talk && !news.text) { skip("much talked about, but nothing certain to say on why"); continue; }
      plan = companyPlan(facts, topic, news, talk ? "talk" : choose("hook", hooksFor(q.changePct, year?.pct ?? null, !!news.cause), learned, session));
    }
    if (!plan) { skip(topic.kind === "ipo" ? "too few new listings to say anything" : "nothing remarkable in its price"); continue; }
    const bad = planProblems(plan);
    if (bad.length) { skip(bad.join("; ")); continue; }
    return { plan: { ...plan, slot }, notes, modelCalls };
  }
  return null;
}
