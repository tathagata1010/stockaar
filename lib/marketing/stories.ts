// What each post says, worked out from MarketingInputs with plain templates. No
// network and no model: the one model-written paragraph (the stock explainer) is
// passed in, already checked. Every line here is a number the linked page shows.
import type { CallSummary, MarketingInputs, OutlookChange, RecordFacts, ScanSummary, StockFacts } from "./inputs";
import { clip, crore, groupNum, isClean, longDay, monthName, moved, shortDay, signed, tidyQuote, weekday } from "./text";
import type { CardSpec, Story, Tone } from "./types";

/** What the engine remembers between runs, so it does not repeat itself. */
export type MemoryForStories = {
  /** Symbols featured as stock of the day, newest last. */
  featuredStocks: string[];
  /** Calls already posted: symbol to the call's filing time. */
  featuredCalls: Record<string, string>;
};

const tone = (n: number | null | undefined): Tone => (n == null || n === 0 ? null : n > 0 ? "up" : "down");
const pctOf = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : 0);

function altOf(card: CardSpec): string {
  const facts = (card.facts ?? []).map((f) => `${f.label}: ${f.value}`).join("; ");
  const rows = (card.table?.rows ?? []).map((r) => r.cells.join(", ")).join("; ");
  return [`${card.kicker}. ${card.title}.`, facts, rows].filter(Boolean).join(" ");
}

function story(s: Omit<Story, "alt">): Story {
  return { ...s, alt: altOf(s.card) };
}

// ---------------------------------------------------------------- market wrap (morning)

export function wrapStory(inp: MarketingInputs): Story | null {
  const nifty = inp.indices.find((i) => i.slug === "nifty-50");
  const b = inp.breadth;
  if (!nifty && !b) return null;
  const day = weekday(inp.session);
  const total = b ? b.up + b.down + b.flat : 0;
  const upShare = b ? pctOf(b.up, total) : null;

  const headline = [
    nifty ? `The Nifty 50 ${moved(nifty.changePct)} to ${groupNum(nifty.price)} on ${day}.` : `Markets on ${day}.`,
    upShare !== null ? `${upShare}% of the ${groupNum(total)} stocks we cover rose.` : "",
  ].filter(Boolean).join(" ");

  const points: string[] = [];
  const others = inp.indices.filter((i) => i.slug !== "nifty-50");
  if (others.length) points.push(`${others.map((i) => `${i.name} ${signed(i.changePct)}`).join(", ")}.`);
  if (inp.sectors.length >= 2) {
    const top = inp.sectors[0];
    const low = inp.sectors[inp.sectors.length - 1];
    points.push(`Strongest sector: ${top.name} (${signed(top.changePct)} on average). Weakest: ${low.name} (${signed(low.changePct)}).`);
  }
  const list = (ms: typeof inp.movers.up) => ms.slice(0, 3).map((m) => `${m.name} ${signed(m.changePct)}`).join(", ");
  if (inp.movers.up.length) points.push(`Biggest rises among companies worth over ₹5,000 crore: ${list(inp.movers.up)}.`);
  if (inp.movers.down.length) points.push(`Biggest falls: ${list(inp.movers.down)}.`);
  if (b) points.push(`${b.highs} stocks closed at a one-year high, ${b.lows} at a one-year low.`);

  const movers = [...inp.movers.up.slice(0, 3), ...inp.movers.down.slice(0, 3)];
  const card: CardSpec = {
    kicker: `Market wrap · ${shortDay(inp.session)}`,
    title: !b || upShare === null ? `Nifty 50 ${signed(nifty!.changePct)}` : upShare >= 50 ? `${upShare}% of stocks rose` : `${pctOf(b.down, total)}% of stocks fell`,
    facts: inp.indices.map((i) => ({ label: i.name, value: signed(i.changePct, 2), tone: tone(i.changePct) })),
    table: movers.length ? {
      head: ["Biggest moves, over ₹5,000 crore", "Sector", "Day"],
      align: ["left", "left", "right"],
      rows: movers.map((m) => ({ cells: [m.name, m.sector, signed(m.changePct)], tones: [null, null, tone(m.changePct)] })),
    } : undefined,
  };

  return story({
    id: "wrap", slot: "morning", date: inp.session, path: "/map",
    headline, points,
    cta: "Every large company on one map, coloured by its move:",
    method: [
      `Closing figures for ${longDay(inp.session)}. Prices come from public exchange data and can be up to 15 minutes late.`,
      `"Stocks we cover" means the companies in the Nifty Total Market index that had a price on the day. A sector's move is the plain average of its stocks.`,
    ],
    tags: ["Nifty", "Sensex", "StockMarketIndia"],
    card,
  });
}

// ---------------------------------------------------------------- stock of the day (morning)

/** The most notable company not featured in the past twenty posts. */
export function pickStock(inp: MarketingInputs, memory: MemoryForStories): StockFacts | null {
  const recent = new Set(memory.featuredStocks.slice(-20));
  const open = inp.stocks.filter((s) => !recent.has(s.symbol) && (s.dayPct !== null || s.call));
  // A company we cannot describe makes a poor explainer, so described ones come first.
  return open.find((s) => s.about || s.call) ?? open[0] ?? null;
}

/** The figures a model may use, as lines it can quote. Also what its answer is checked against. */
export function stockFactLines(s: StockFacts, inp: MarketingInputs): string[] {
  return [
    `Company: ${s.name} (${s.symbol}), sector ${s.sector}${s.industry ? `, industry ${s.industry}` : ""}.`,
    s.about ? `Business, in the company's words: ${s.about}` : "",
    s.dayPct !== null ? `Share price move on ${weekday(inp.session)}: ${signed(s.dayPct)}.` : "",
    s.r1y !== null ? `Share price over the past year: ${signed(s.r1y)}.${inp.nifty.r1y !== null ? ` Nifty 50 over the same year: ${signed(inp.nifty.r1y)}.` : ""}` : "",
    s.mcap !== null ? `Market value: ${crore(s.mcap)}.` : "",
    s.pe !== null ? `P/E: ${s.pe.toFixed(1)}${s.sectorPe !== null ? `; typical for its sector: ${s.sectorPe.toFixed(1)}` : ""}.` : "",
    s.roe !== null ? `Return on equity: ${s.roe.toFixed(1)}%.` : "",
    s.call ? `Latest ${s.call.kind === "call" ? "earnings call" : "investor presentation"}, ${longDay(s.call.at.slice(0, 10))}: ${s.call.headline.join("; ")}.` : "",
  ].filter(Boolean);
}

/** Yahoo sometimes reports returns on equity in the thousands for companies with tiny or negative equity. */
const sane = (s: StockFacts) => ({ ...s, roe: s.roe !== null && s.roe > -100 && s.roe < 150 ? s.roe : null });
const yearMove = (n: number) => moved(n, Math.abs(n) >= 10 ? 0 : 1);

export function stockStory(inp: MarketingInputs, raw: StockFacts, intro: string | null): Story {
  const s = sane(raw);
  const day = weekday(inp.session);
  const about = s.about && isClean(s.about, { quote: true }) ? tidyQuote(s.about, 220) : null;
  const explains = intro || about ? " What the company does, in a few lines." : "";
  const headline = s.dayPct !== null && Math.abs(s.dayPct) >= 2
    ? `In focus: ${s.name} (${s.symbol}) ${moved(s.dayPct)} on ${day}.${explains}`
    : `In focus: ${s.name} (${s.symbol})${s.call ? `, after its ${s.call.kind === "call" ? "earnings call" : "investor presentation"}` : ""}.${explains}`;

  const points: string[] = [];
  if (intro) points.push(intro);
  else if (about) points.push(`What it does: ${about}`);
  if (s.r1y !== null) points.push(`Past year: the share ${yearMove(s.r1y)}${inp.nifty.r1y !== null ? `, the Nifty 50 ${yearMove(inp.nifty.r1y)}` : ""}.`);
  if (s.pe !== null) points.push(`P/E ${s.pe.toFixed(1)}${s.sectorPe !== null ? `, against ${s.sectorPe.toFixed(1)} for a typical ${s.sector} company we cover` : ""}.${s.roe !== null ? ` Return on equity ${s.roe.toFixed(1)}%.` : ""}`);
  else if (s.roe !== null) points.push(`Return on equity ${s.roe.toFixed(1)}%.`);
  if (s.call?.headline.length) points.push(`Its latest ${s.call.kind === "call" ? "earnings call" : "investor presentation"}, in short: ${s.call.headline.slice(0, 2).join("; ")}.`);
  if (s.scans.length) points.push(`It appears on ${s.scans.length} of our scans, including ${s.scans.slice(0, 2).join(" and ")}.${s.cautions.length ? ` Also on a caution list: ${s.cautions[0]}.` : ""}`);

  const rows: { cells: string[] }[] = [
    ...(s.mcap !== null ? [{ cells: ["Market value", crore(s.mcap)] }] : []),
    { cells: ["Sector", s.industry ? `${s.sector}, ${s.industry}` : s.sector] },
    ...(s.scans.length ? [{ cells: ["Scans it appears on", String(s.scans.length)] }] : []),
    ...(s.cautions.length ? [{ cells: ["Caution lists", s.cautions.slice(0, 2).join(", ")] }] : []),
    ...(s.call ? [{ cells: [s.call.kind === "call" ? "Latest earnings call" : "Latest presentation", longDay(s.call.at.slice(0, 10))] }] : []),
  ];
  const card: CardSpec = {
    kicker: `In focus · ${shortDay(inp.session)}`,
    title: s.name,
    facts: [
      ...(s.dayPct !== null ? [{ label: day, value: signed(s.dayPct), tone: tone(s.dayPct) }] : []),
      ...(s.r1y !== null ? [{ label: "Past year", value: signed(s.r1y, 0), tone: tone(s.r1y) }] : []),
      ...(s.pe !== null ? [{ label: s.sectorPe !== null ? `P/E (sector ${s.sectorPe.toFixed(0)})` : "P/E", value: s.pe.toFixed(1) }] : []),
      ...(s.roe !== null ? [{ label: "Return on equity", value: `${s.roe.toFixed(0)}%` }] : []),
    ].slice(0, 4),
    table: { head: [s.symbol, ""], align: ["left", "right"], widths: [1, 1.4], rows },
    note: about ? tidyQuote(about, 150) : undefined,
  };

  return story({
    id: "stock", slot: "morning", date: inp.session, path: `/stock/${encodeURIComponent(s.symbol)}`,
    headline, points,
    cta: "Its numbers, scans and latest call on one page:",
    method: [
      "A company is chosen for an unusual move or a recent earnings call, not because it is a good or bad investment. The same company is not featured twice within twenty posts.",
      `"Typical for its sector" is the middle P/E of the companies we cover in ${s.sector}. Figures can be up to a day old.`,
    ],
    tags: [s.symbol.replace(/[^A-Z0-9]/gi, ""), "NSE", "StockMarketIndia"],
    card,
    covers: { stock: s.symbol },
  });
}

// ---------------------------------------------------------------- scans and their record (evening)

function recordLine(s: ScanSummary, any: RecordFacts): string {
  const r = s.record!;
  return `In the past year, stocks on it beat the Nifty over the next month ${r.beat}% of the time; any stock, ${any.beat}%.`;
}

export function scansStory(inp: MarketingInputs): Story | null {
  const any = inp.anyRecord;
  // A record is never shown without the "any stock" figure beside it.
  if (!any) return null;
  const busy = inp.scans
    .filter((s) => s.record && s.count > 0 && s.group !== "Caution")
    .sort((a, b) => (b.fresh ?? 0) - (a.fresh ?? 0) || b.count - a.count)
    .slice(0, 4);
  if (!busy.length) return null;

  const points = busy.map((s, i) => {
    const size = `${s.name}: ${s.count} stock${s.count === 1 ? "" : "s"}${s.fresh !== null ? `, ${s.fresh} new this week` : ""}.`;
    const names = i === 0 && s.names.length ? ` Largest on it: ${s.names.map((n) => n.name).join(", ")}.` : "";
    return `${size}${names} ${recordLine(s, any)}`;
  });
  const better = busy.filter((s) => s.record!.beat - any.beat >= 5).length;
  points.push(better
    ? `${better} of these ${busy.length} did better than chance over the past year. The rest did no better than picking any stock, and we show that too.`
    : `None of these ${busy.length} did clearly better than picking any stock over the past year. We show that on every scan.`);

  const card: CardSpec = {
    kicker: `Stock scans · ${shortDay(inp.session)}`,
    title: "Today's busiest scans, and their record",
    table: {
      head: ["Scan", "Stocks", "New this week", "Beat Nifty*"],
      align: ["left", "right", "right", "right"],
      rows: busy.map((s) => ({ cells: [s.name, String(s.count), s.fresh === null ? "–" : String(s.fresh), `${s.record!.beat}%`] })),
    },
    note: `*How often a stock on the list beat the Nifty over the next month, past year. Any stock: ${any.beat}%.`,
  };

  return story({
    id: "scans", slot: "evening", date: inp.session, path: "/scans",
    headline: `Which stock scans were busiest on ${weekday(inp.session)}, and have they worked before?`,
    points,
    cta: "Every rule, today's lists and each record, including the scans that did not work:",
    method: [
      `Each price scan is replayed on a year of prices, a week at a time${inp.recordFrom && inp.recordTo ? ` (${longDay(inp.recordFrom)} to ${longDay(inp.recordTo)})` : ""}. "Beat the Nifty" means the stock did better than the Nifty over the next 21 sessions.`,
      "Today's list of companies is used throughout, weekly samples overlap and costs are ignored. Past results do not predict future ones.",
    ],
    tags: ["NSE", "StockScreener", "Investing"],
    card,
  });
}

// ---------------------------------------------------------------- earnings calls (evening)

/** The summary line, with the company's exact words after it when they are short enough to read in a post. */
const bare = (t: string) => t.replace(/[.\s]+$/, "");
const quoteOf = (o: OutlookChange) => (o.words && o.words.length <= 130 && isClean(o.words, { quote: true }) ? `${bare(o.text)}. In their words: “${tidyQuote(o.words, 130)}”` : `${bare(o.text)}.`);
const companies = (n: number) => `${n} compan${n === 1 ? "y" : "ies"}`;

export function newCalls(inp: MarketingInputs, memory: MemoryForStories): CallSummary[] {
  return inp.calls.filter((c) => memory.featuredCalls[c.symbol] !== c.at);
}

export function callsStory(inp: MarketingInputs, memory: MemoryForStories): Story | null {
  const fresh = newCalls(inp, memory);
  const notable = fresh
    .map((c) => ({ c, score: (c.cut.length + c.raised.length) * 2 + Math.min(c.dodged.length, 2) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || b.c.at.localeCompare(a.c.at))
    .slice(0, 4)
    .map((x) => x.c);
  if (!notable.length) return null;
  const raised = fresh.filter((c) => c.raised.length).length;
  const cut = fresh.filter((c) => c.cut.length).length;

  // Each line is tried from the richest form to the plainest; a line that breaks a rule is left out.
  const firstClean = (lines: string[]) => lines.find((l) => isClean(l, { quote: true }));
  const shown = notable.flatMap((c) => {
    const o = c.cut[0] ?? c.raised[0];
    const verb = c.cut.length ? "cut" : "raised";
    const line = o
      ? firstClean([`${c.name} ${verb} its outlook: ${quoteOf(o)}`, `${c.name} ${verb} its outlook: ${bare(o.text)}.`])
      : firstClean(c.dodged.flatMap((d) => d.question.length <= 140 ? [`${c.name} was asked: “${tidyQuote(d.question, 140)}” Management did not give a figure.`] : [`${c.name} left one question without a figure: ${bare(d.text)}.`]));
    return line ? [{ c, line }] : [];
  });
  if (!shown.length) return null;
  const points = shown.map((x) => x.line);

  const since = Object.keys(memory.featuredCalls).length ? "since our last update" : "in the past two weeks";
  const change = raised && cut ? `${companies(raised)} raised their own outlook and ${companies(cut)} cut it`
    : raised ? `${companies(raised)} raised ${raised === 1 ? "its" : "their"} own outlook and none cut it`
    : `${companies(cut)} cut ${cut === 1 ? "its" : "their"} own outlook and none raised it`;
  const headline = raised || cut
    ? `${fresh.length} earnings call${fresh.length === 1 ? "" : "s"} read ${since}: ${change}.`
    : `Questions management did not answer on the latest earnings calls.`;

  const card: CardSpec = {
    kicker: `Earnings calls · ${shortDay(inp.session)}`,
    title: raised && cut ? `${raised} raised, ${cut} cut their outlook` : raised ? `${companies(raised)} raised ${raised === 1 ? "its" : "their"} outlook` : cut ? `${companies(cut)} cut ${cut === 1 ? "its" : "their"} outlook` : "What management did not answer",
    table: {
      head: ["Company", "Change", "In short"],
      align: ["left", "left", "left"],
      widths: [1.7, 0.9, 2.6],
      rows: shown.map(({ c }) => {
        const o = c.cut[0] ?? c.raised[0];
        return { cells: [c.name, c.cut.length ? "Cut" : c.raised.length ? "Raised" : "No answer", o ? o.text : c.dodged[0]?.text ?? ""], tones: [null, c.cut.length ? "down" : c.raised.length ? "up" : null, null] };
      }),
    },
    note: "Outlook means the company's own goals for sales, margins or orders, never a share price.",
  };

  return story({
    id: "calls", slot: "evening", date: inp.session,
    path: cut ? "/concalls?change=cut" : raised ? "/concalls?change=raised" : "/concalls",
    headline, points,
    cta: "Every call in three lines, each line opening to the exact words behind it:",
    method: [
      "An AI model summarises each company's own transcript or presentation, and every line keeps the sentences it came from, so you can check it against the company's words.",
      "\"Raised\" and \"cut\" compare what management expects now with what it said on its previous call. Outlook means the company's own goals, never a view on its share price.",
    ],
    tags: ["EarningsCall", "Results", "NSE"],
    card,
    covers: { calls: Object.fromEntries(fresh.map((c) => [c.symbol, c.at])) },
  });
}

// ---------------------------------------------------------------- the week (Saturday)

export function weekStory(inp: MarketingInputs): Story | null {
  const w = inp.week;
  if (!w || w.nifty === null) return null;
  const spread = w.nifty > 0 && w.rose < 45 ? ", but most stocks fell" : w.nifty < 0 && w.rose > 55 ? ", but most stocks rose" : "";
  const headline = `The Nifty ${moved(w.nifty)} this week${spread}. ${w.rose}% of stocks went up.`;
  const points: string[] = [];
  if (w.sectors.length >= 2) points.push(`Best sector: ${w.sectors[0].name} (${signed(w.sectors[0].r)}). Weakest: ${w.sectors[w.sectors.length - 1].name} (${signed(w.sectors[w.sectors.length - 1].r)}).`);
  if (w.up.length) points.push(`Biggest risers worth over ₹5,000 crore: ${w.up.slice(0, 3).map((m) => `${m.name} ${signed(m.r)}`).join(", ")}.`);
  if (w.down.length) points.push(`Biggest fallers: ${w.down.slice(0, 3).map((m) => `${m.name} ${signed(m.r)}`).join(", ")}.`);
  points.push(`Stocks above their 200-day average: ${w.above200.now}%, against ${w.above200.before}% a week earlier.`);

  const sectors = w.sectors.length >= 4 ? [...w.sectors.slice(0, 2), ...w.sectors.slice(-2)] : w.sectors;
  return story({
    id: "week", slot: "weekly", date: w.asOf, path: "/week",
    headline, points,
    cta: "The week in one page:",
    method: [`Five sessions to ${longDay(w.asOf)}, across the companies in the Nifty Total Market index. Moves under ₹5,000 crore of market value are left out of the lists.`],
    tags: ["Nifty", "StockMarketIndia", "WeekInReview"],
    card: {
      kicker: `The week · to ${shortDay(w.asOf)}`,
      title: `Nifty ${signed(w.nifty)}, ${w.rose}% of stocks up`,
      facts: [
        { label: "Nifty 50", value: signed(w.nifty), tone: tone(w.nifty) },
        { label: "Stocks that rose", value: `${w.rose}%` },
        { label: "Above 200-day average", value: `${w.above200.now}%` },
      ],
      table: sectors.length ? { head: ["Sector", "Week"], align: ["left", "right"], rows: sectors.map((s) => ({ cells: [s.name, signed(s.r)], tones: [null, tone(s.r)] })) } : undefined,
    },
  });
}

// ---------------------------------------------------------------- scan track record (monthly)

export function trackRecordStory(inp: MarketingInputs): Story | null {
  const any = inp.anyRecord;
  const rated = inp.scans.filter((s) => s.record).sort((a, b) => b.record!.beat - a.record!.beat);
  if (!any || rated.length < 4) return null;
  const better = rated.filter((s) => s.record!.beat - any.beat >= 5);
  const worse = rated.filter((s) => s.record!.beat - any.beat <= -5);
  const line = (s: ScanSummary) => `${s.name}: ${s.record!.beat}% beat the Nifty over the next month (middle return ${signed(s.record!.median)}).`;
  const points = [
    `Any stock picked at random beat the Nifty over the next month ${any.beat}% of the time. That is the bar.`,
    `Clearly above it: ${better.length} of ${rated.length} scans. Clearly below: ${worse.length}. The rest were within five points, which we count as no difference.`,
    `Best: ${line(rated[0])}`,
    `Second: ${line(rated[1])}`,
    `Worst: ${line(rated[rated.length - 1])}`,
  ];
  const picks = [...rated.slice(0, 4), ...rated.slice(-4)].filter((s, i, a) => a.indexOf(s) === i);
  return story({
    id: "track-record", slot: "monthly", date: inp.session, path: "/scans",
    headline: `Which of our ${rated.length} price scans actually worked? We replayed each one on a year of prices, ${monthName(inp.session)} update.`,
    points,
    cta: "Every scan's record, including the ones that did not work:",
    method: [
      `Each scan was replayed a week at a time${inp.recordFrom && inp.recordTo ? ` from ${longDay(inp.recordFrom)} to ${longDay(inp.recordTo)}` : ""}, and each stock it found was followed for the next 21 sessions.`,
      "Today's list of companies is used throughout, weekly samples overlap and costs are ignored. Past results do not predict future ones.",
    ],
    tags: ["NSE", "Backtest", "Investing"],
    card: {
      kicker: `Scan track record · ${monthName(inp.session)}`,
      title: "Which scans beat a random stock?",
      table: {
        head: ["Scan", "Cases", "Beat Nifty", "Middle month"],
        align: ["left", "right", "right", "right"],
        rows: picks.map((s) => ({ cells: [s.name, groupNum(s.record!.n), `${s.record!.beat}%`, signed(s.record!.median)], tones: [null, null, tone(s.record!.beat - any.beat >= 5 ? 1 : s.record!.beat - any.beat <= -5 ? -1 : 0), tone(s.record!.median)] })),
      },
      note: `Any stock: ${any.beat}% beat the Nifty. Within five points counts as no difference.`,
    },
  });
}

// ---------------------------------------------------------------- what's new (Sunday)

export function whatsNewStory(items: string[], date: string): Story | null {
  const lines = items.map((s) => clip(s.trim(), 180)).filter((s) => s && isClean(s)).slice(0, 5);
  if (!lines.length) return null;
  return story({
    id: "whats-new", slot: "whats-new", date, path: "/",
    headline: `New on Stockaar this week: ${lines.length === 1 ? "one change" : `${lines.length} changes`}, all free and without a login.`,
    points: lines,
    cta: "Try it:",
    method: ["Stockaar is built by one person in India. Tell me what to fix next: reply here, or write to stockaarin@gmail.com."],
    tags: ["BuildInPublic", "StockMarketIndia"],
    card: {
      kicker: `What's new · week to ${shortDay(date)}`,
      title: "New this week",
      table: { head: ["What changed"], align: ["left"], rows: lines.map((l) => ({ cells: [l] })) },
    },
  });
}

// ---------------------------------------------------------------- what people are discussing (evening)

export function buzzStory(inp: MarketingInputs): Story | null {
  const top = (inp.buzz ?? []).slice(0, 5);
  if (top.length < 3) return null;
  const line = (b: (typeof top)[number]) => {
    const talk = [b.posts ? `${b.posts} forum post${b.posts === 1 ? "" : "s"}` : "", b.headlines ? `${b.headlines} headline${b.headlines === 1 ? "" : "s"}` : ""].filter(Boolean).join(" and ");
    return `${b.name} (${b.symbol}): ${talk}${b.dayPct !== null ? `. Shares ${moved(b.dayPct)} on ${weekday(inp.session)}` : ""}.`;
  };
  return story({
    id: "buzz", slot: "evening", date: inp.session, path: "/trending",
    headline: `The stocks Indian investors talked about most on ${weekday(inp.session)}, counted from public forums and market headlines.`,
    points: [...top.map(line), "Being talked about says nothing about whether a company is a good investment. Read the posts and the company's own filings."],
    cta: "See the posts and headlines behind each count:",
    method: ["Counted from public posts on r/IndianStockMarket, r/IndiaInvestments, r/DalalStreetTalks and r/StockMarketIndia, and from market headlines, over about a day. A mention is a post or headline that names the company."],
    tags: ["StockMarketIndia", "NSE", "Trending"],
    card: {
      kicker: `Most discussed · ${shortDay(inp.session)}`,
      title: "What investors talked about today",
      table: {
        head: ["Company", "Posts", "Headlines", "Day"],
        align: ["left", "right", "right", "right"],
        rows: top.map((b) => ({ cells: [b.name, String(b.posts), String(b.headlines), b.dayPct === null ? "–" : signed(b.dayPct)], tones: [null, null, null, tone(b.dayPct)] })),
      },
      note: "Being discussed is not a signal. Counts from public forums and headlines.",
    },
  });
}
