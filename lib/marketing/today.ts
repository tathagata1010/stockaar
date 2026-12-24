// Picks today's video topic from the news and collects the figures for it. If the first
// choice has a gap (no year of prices, a share split) the next one is tried.
import { getFundamentals } from "@/lib/fundamentals";
import { getAllIndices } from "@/lib/market";
import { NSE_SYMBOLS } from "@/lib/nse-symbols";
import { getQuotes } from "@/lib/upstox";
import { yahooFetch } from "@/lib/yahoo/client";
import { companyTopics, liveHeadlines, marketTopic, newsworthy, rankTopics, type Topic } from "./buzz";
import { sumUpNews } from "./explain";
import { confirmedMoves, gatherInputs, recentlySplit, type NiftyChart } from "./gather";
import { calledName, companyPlan, hooksFor, marketPlan, planProblems, yearOf, type ShortPlan } from "./short";
import { choose, leanOf, learn, OPTIONS, type Learned, type Sent } from "./results";

export type Today = { plan: ShortPlan; voice: string; notes: string[]; modelCalls: number };

async function yearOfCloses(yahooSymbol: string): Promise<number[]> {
  const res = await yahooFetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooSymbol)}?interval=1d&range=1y`, { withAuth: false }).catch(() => null);
  const chart = res?.ok ? (((await res.json().catch(() => null))?.chart?.result?.[0] ?? null) as NiftyChart | null) : null;
  return (chart?.indicators?.quote?.[0]?.close ?? []).filter((c): c is number => typeof c === "number");
}

export async function planToday(session: string, memory: { shorts?: { date: string; symbol: string }[]; sent?: Sent[] }, opts: { ai?: boolean; only?: string; log?: (m: string) => void } = {}): Promise<Today | null> {
  const log = opts.log ?? (() => {});
  const notes: string[] = [];
  let modelCalls = 0;
  const learned: Learned = learn(memory.sent ?? []);

  const headlines = await liveHeadlines().catch(() => []);
  if (headlines.length < 30) {
    log(`only ${headlines.length} headlines could be read`);
    return null;
  }
  const listed = new Map(NSE_SYMBOLS.map((e) => [e.symbol, e]));
  const named = companyTopics(headlines, () => null).filter((t) => t.outlets.length >= 2 && listed.has(t.symbol));
  const [quotes, indices] = await Promise.all([
    getQuotes(named.map((t) => ({ symbol: t.symbol, exchange: listed.get(t.symbol)!.exchange }))).catch(() => []),
    getAllIndices().then(confirmedMoves).catch(() => []),
  ]);
  const quote = new Map(quotes.map((q) => [q.symbol, q]));
  const nifty = indices.find((i) => i.yahooSymbol === "^NSEI");
  const recent = (memory.shorts ?? []).filter((s) => Date.parse(session) - Date.parse(s.date) <= 6 * 86_400_000 && s.date !== session).map((s) => s.symbol);
  const ranked = rankTopics([...named.map((t): Topic => ({ ...t, dayPct: quote.get(t.symbol)?.changePct ?? null })), marketTopic(headlines, nifty?.changePct ?? null)], {
    recent, lean: { company: leanOf("topic", "company", learned), market: leanOf("topic", "market", learned) },
  });
  if (opts.only) ranked.splice(0, ranked.length, ...ranked.filter((t) => t.symbol === opts.only));
  log(`${headlines.length} headlines today; most talked about: ${ranked.slice(0, 5).map((t) => `${t.symbol} ${t.score.toFixed(1)}`).join(", ") || "nothing with a real move"}`);
  notes.push(`topics considered: ${ranked.slice(0, 5).map((t) => `${t.symbol} (${t.outlets.length} papers, ${t.dayPct?.toFixed(1)}%)`).join(", ")}`);
  const voice = choose("voice", OPTIONS.voice, learned, session);

  for (const topic of ranked.slice(0, 5)) {
    const about = topic.kind === "market" ? "the Indian stock market" : calledName(topic.symbol, listed.get(topic.symbol)!.name).replace(/,$/, "");
    const skip = (why: string) => notes.push(`${topic.symbol} skipped: ${why}`);
    if (topic.kind === "company" && (Math.abs(topic.dayPct ?? 0) > 25 || (await recentlySplit([topic.symbol])).size)) { skip("a share split or bonus makes the move unreliable"); continue; }

    const news = await sumUpNews(about, (topic.dayPct ?? 0) >= 0 ? "up" : "down", newsworthy(topic.headlines), { ai: opts.ai });
    if (news.called) modelCalls++;
    if (news.why) notes.push(`${topic.symbol} news line left out: ${news.why}`);

    let plan: ShortPlan;
    if (topic.kind === "market") {
      const [inputs, closes] = await Promise.all([gatherInputs({ warm: true, freshQuotes: true, log }), yearOfCloses("^NSEI")]);
      if (!inputs || !nifty) { skip("market figures missing"); continue; }
      const year = yearOf({ closes, price: nifty.lastPrice });
      const hook = choose("hook", hooksFor(nifty.changePct, year?.pct ?? null, !!news.cause), learned, session);
      plan = marketPlan({ date: session, nifty: { price: nifty.lastPrice, changePct: nifty.changePct }, closes, inputs }, topic, news, hook);
    } else {
      const entry = listed.get(topic.symbol)!;
      const q = quote.get(topic.symbol)!;
      const [closes, f] = await Promise.all([yearOfCloses(`${entry.symbol}.${entry.exchange === "BSE" ? "BO" : "NS"}`), getFundamentals(entry.symbol, entry.exchange).catch(() => null)]);
      const facts = { symbol: entry.symbol, name: calledName(entry.symbol, entry.name), date: session, dayPct: q.changePct, price: q.lastPrice, closes, pe: typeof f?.trailingPE === "number" ? f.trailingPE : null };
      const year = yearOf(facts);
      if (!news.text && !year) { skip("neither news nor a year of prices to show"); continue; }
      plan = companyPlan(facts, topic, news, choose("hook", hooksFor(q.changePct, year?.pct ?? null, !!news.cause), learned, session));
    }
    const bad = planProblems(plan);
    if (bad.length) { skip(bad.join("; ")); continue; }
    return { plan, voice, notes, modelCalls };
  }
  return null;
}
