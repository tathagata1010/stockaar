// What the site offers, one feature a day: a post that explains it and a short film of it.
// The film is a script (what is said, and what is on screen while it is said) played on
// pictures of the live site, taken by takes.ts just before. Figures that are spoken are read
// off the page at that moment, so what is said is what is shown.
import { CALCS } from "@/lib/calc";
import { SCANS } from "@/lib/scans";
import { BRAND } from "./brand";
import { campaignFor } from "./links";
import type { Step } from "./takes";
import { shortDay } from "./text";
import type { Shot } from "./timeline";
import type { Story } from "./types";

/** Figures read off the page. */
type Facts = Record<string, string>;

export type Offering = {
  id: string;
  name: string;
  path: string;
  headline: string;
  /** Video title, under 90 characters: what a viewer gets, said plainly. */
  hook: string;
  points: string[];
  cta: string;
  tags: string[];
  /** What people type to find it, the most usual first. */
  words: string[];
  /** Where the pictures for the film are taken. */
  tour: Step[];
  /** The film: about twenty seconds, sixty spoken words or so. */
  film: (f: Facts) => Shot[];
  /** Points for the picture when `points` has Hindi letters, which the picture tool cannot join correctly. */
  cardPoints?: string[];
};

const ASK = "Describe the stocks you are looking for";
/** Types a sentence into the search box and pictures the list that comes back. */
const search = (text: string, chips: RegExp): Step[] => [
  { do: "goto", path: "/screener" },
  { do: "take", as: "ask", marks: { field: { label: ASK }, find: { button: "Find" } } },
  { do: "type", as: "words", label: ASK, text },
  { do: "click", role: "button", name: "Find" },
  { do: "waitUrl", contains: "/screener?" },
  { do: "take", as: "list", marks: { rules: { text: /^Showing:/ }, chips: { text: chips }, count: { text: /of [\d,]+ stocks match/ }, table: { css: "main table", card: true } }, facts: { n: /([\d,]+) of [\d,]+ stocks match/, all: /[\d,]+ of ([\d,]+) stocks match/, rules: /Showing: (.+?)\. Change any/ } },
];
/** The search typed on the phone, then the list. */
const typed = (say: string): Shot => ({ say, show: "phone", take: "ask", from: { mark: "field", zoom: 1.02 }, moves: [{ at: 0.1, to: { mark: "field", zoom: 1.42 } }, { at: 0.56, to: { mark: "find", zoom: 1.34 } }], type: ["words"], tap: { mark: "find", at: 0.8 }, then: { take: "list", view: { mark: "rules", zoom: 1.12 } } });
const number = (s: string | undefined) => Number((s ?? "").replace(/,/g, ""));
/** The filters the site picked, as large tags; the page's own line if they cannot be read. */
const rules = (say: string, f: Facts): Shot => (f.rules ? { say, show: "tags", items: f.rules.split(/,\s+(?=[A-Z₹\d])/).slice(0, 5) } : { say, show: "cards", take: "list", marks: ["rules"] });
/** "16 companies match, out of 750", when the page said so. */
const matched = (f: Facts): Shot[] => (number(f.n) > 0 ? [{ say: `*${f.n}* ${number(f.n) === 1 ? "company matches" : "companies match"}, out of ${f.all ?? "all of them"}.`, show: "count", value: number(f.n), under: `of ${f.all} companies match right now`, ...(number(f.all) <= 1000 ? { of: number(f.all) } : {}), reveal: true }] : []);
/** ₹43,41,925 as people say it: ₹43.4 lakh. */
export const lakh = (n: number) => (n >= 1e7 ? `₹${(n / 1e7).toFixed(1).replace(/\.0$/, "")} crore` : n >= 1e5 ? `₹${(n / 1e5).toFixed(1).replace(/\.0$/, "")} lakh` : `₹${n.toLocaleString("en-IN")}`);

export const OFFERINGS: Offering[] = [
  {
    id: "hindi-search", name: "Typed search in Hindi", path: "/screener",
    headline: "Describe the stocks you want in Hindi, and get the list with the exact filters it used.",
    hook: "Find NSE stocks by typing in Hindi, free",
    points: [
      "Type \"कम कर्ज़ वाली छोटी कंपनियाँ जिनका मुनाफ़ा बढ़ रहा है\" and the screener turns it into filters you can see and change.",
      "Works in English, Hindi and Hinglish, across about 750 NSE companies.",
      "Free, and no login needed.",
    ],
    cardPoints: ["Type a sentence in Hindi, and see the filters it becomes.", "Change any filter you like.", "Works in English, Hindi and Hinglish, for about 750 NSE companies."],
    cta: "Try your own sentence:",
    tags: ["StockScreener", "ShareMarket", "StockMarketIndia", "StockMarketHindi", "NSE"],
    words: ["Stock screener in Hindi", "stock screener India", "free stock screener", "share market in Hindi"],
    tour: search("कम कर्ज़ वाली छोटी कंपनियाँ जिनका मुनाफ़ा बढ़ रहा है", /^Debt, as % of equity/),
    film: (f) => [
      { say: "This stock screener understands *Hindi!*", show: "ask", text: "कम कर्ज़ वाली छोटी कंपनियाँ जिनका मुनाफ़ा बढ़ रहा है" },
      typed("Small companies, low debt, *growing profits*. Just type it!"),
      rules("It turns your words into *filters* you can check.", f),
      ...matched(f),
      { say: "Change any filter, and the list *changes with it*.", show: "phone", take: "list", from: { mark: "chips", zoom: 1.2 }, moves: [{ at: 0.45, to: { mark: "table", zoom: 1.1 } }] },
      { say: "Hindi, Hinglish or English. *Try it free!*", show: "end", path: "/screener" },
    ],
  },
  {
    id: "english-search", name: "Typed search in English", path: "/screener",
    headline: "\"Defence stocks where management expects strong growth\": type it, and see the list and the rule behind it.",
    hook: "Type the stocks you want, get the list and the rule behind it",
    points: [
      "Plain sentences become filters for sector, growth, debt, valuation and what management said on its last call.",
      "Every filter is shown, so you can see why each company is on the list.",
      "Free, and no login needed.",
    ],
    cta: "Try your own sentence:",
    tags: ["StockScreener", "DefenceStocks", "ShareMarket", "StockMarketIndia", "NSE"],
    words: ["Stock screener India", "free stock screener", "defence stocks", "AI stock screener"],
    tour: search("defence stocks where management expects strong growth", /^Defence$/),
    film: (f) => [
      { say: "Tired of setting stock filters? *Just say* what you want!", show: "wall", items: ["Market cap", "P/E below 25", "ROE above 15%", "Debt to equity", "Sales growth", "Sector", "Dividend yield", "Promoter holding", "52-week high", "Operating margin", "EPS growth", "Price to book", "Free cash flow", "Beta", "Interest cover", "Volume"], into: "Just say it." },
      typed("Defence stocks, where management expects *strong growth*."),
      rules("You always see the *exact rule* it used.", f),
      ...matched(f),
      { say: "Tap a company, and see *the whole story*.", show: "phone", take: "list", from: { mark: "count", zoom: 1.1 }, moves: [{ at: 0.4, to: { mark: "table", zoom: 1.15 } }] },
      { say: "Now type *your own*. It is free, with no login!", show: "end", path: "/screener" },
    ],
  },
  {
    id: "hinglish-search", name: "Typed search in Hinglish", path: "/screener",
    headline: "\"sasti bank stocks jinka profit badh raha hai\": the screener understands Hinglish too.",
    hook: "A stock screener that understands Hinglish",
    points: [
      "Write the way you talk. The screener shows the filters it picked, and you can change any of them.",
      "Covers about 750 NSE companies, with results updated through the day.",
      "Free, and no login needed.",
    ],
    cta: "Try your own sentence:",
    tags: ["StockScreener", "BankStocks", "ShareMarket", "StockMarketIndia", "NSE"],
    words: ["Stock screener India", "free stock screener", "bank stocks", "stock screener in Hindi"],
    tour: search("sasti bank stocks jinka profit badh raha hai", /^P\/E/),
    film: (f) => [
      { say: "Search for stocks the way you *actually talk!*", show: "ask", text: "sasti bank stocks jinka profit badh raha hai" },
      typed("Cheap bank stocks, with *rising profits*. In Hinglish!"),
      rules("It shows you the *filters* it picked.", f),
      ...matched(f),
      { say: "Not what you meant? *Change* any of it.", show: "phone", take: "list", from: { mark: "chips", zoom: 1.25 }, moves: [{ at: 0.5, to: { mark: "table", zoom: 1.1 } }] },
      { say: "Type it *your way*. It is free!", show: "end", path: "/screener" },
    ],
  },
  {
    id: "free-pictures", name: "Free market pictures to share", path: "/pictures",
    headline: "Run a market group or a channel? Today's market in ready-made pictures, free to post.",
    hook: "Free stock market pictures for your WhatsApp group",
    points: [
      "One-year highs, the week in numbers, market mood and results, drawn from the latest prices.",
      "Send one to a chat, or take the tall one made for your status.",
      "On your own website, the picture keeps itself up to date.",
    ],
    cta: "Take today's pictures:",
    tags: ["ShareMarket", "StockMarketIndia", "Nifty", "Sensex", "WhatsAppStatus"],
    words: ["Share market status", "stock market status", "share market photo", "nifty chart"],
    tour: [
      { do: "goto", path: "/pictures" },
      { do: "take", as: "page", marks: { one: { css: "main ul > li:nth-child(1)" }, two: { css: "main ul > li:nth-child(3)" }, three: { css: "main ul > li:nth-child(4)" }, share: { button: "Share" } } },
      { do: "click", role: "button", name: "Share", maybe: true }, { do: "wait", ms: 2500 },
      { do: "take", as: "sheet", screen: true, marks: { status: { button: "For your status" }, send: { button: "Send on WhatsApp" } } },
      { do: "click", role: "button", name: "For your status", maybe: true }, { do: "wait", ms: 2500 },
      { do: "take", as: "status", screen: true },
    ],
    film: () => [
      { say: "Your market group deserves better than *blurry screenshots!*", show: "wall", items: ["Forwarded many times", "Blurry chart", "Which date is this?", "Good morning, all", "Cropped table", "Is this today's?", "IMG_2026.jpg", "Screenshot again", "Who made this?", "Last week's numbers", "Pinch to zoom", "Read more..."], into: "One clean picture." },
      { say: "Here are *today's*, drawn from the *latest prices*.", show: "cards", take: "page", marks: ["one", "two"], reveal: true },
      { say: "Tap share, and send it on *WhatsApp*.", show: "phone", take: "page", from: { mark: "share", zoom: 1.25 }, tap: { mark: "share", at: 0.35 }, then: { take: "sheet", view: { y: 430, zoom: 1.02 } } },
      { say: "There is a *tall one* for your status, too.", show: "phone", take: "sheet", from: { mark: "status", zoom: 1.15 }, tap: { mark: "status", at: 0.4 }, then: { take: "status", view: { y: 430, zoom: 1.02 } } },
      { say: "Free, dated, and *ready to post*. Take one!", show: "end", path: "/pictures" },
    ],
  },
  {
    id: "scan-record", name: "Scans with a track record", path: "/scans/fresh-52-week-highs",
    headline: "Every price scan shows how its stocks did over the next month, against a stock picked at random.",
    hook: "Does this stock scan beat a random pick? See its record",
    points: [
      `${SCANS.length} ready-made scans, each with its exact rule written out.`,
      "Price scans are replayed on a year of prices, including the ones that did no better than chance.",
      "See which stocks are new on each list this week.",
    ],
    cta: "See the scans and their records:",
    tags: ["52WeekHigh", "StockScreener", "ShareMarket", "StockMarketIndia", "NSE"],
    words: ["52 week high stocks", "52 week high", "stock scanner", "stock screener India"],
    tour: [
      { do: "goto", path: "/scans/fresh-52-week-highs" },
      { do: "take", as: "scan", marks: { rule: { text: /^The rule/, card: true }, record: { text: /How often it beat the Nifty/, card: true } }, facts: { a: /How often it beat the Nifty over the next month This scan (\d+)%/, b: /How often it beat the Nifty over the next month This scan \d+% Any stock (\d+)%/ } },
    ],
    film: (f) => [
      { say: "Does this stock scan beat a *random pick?*", show: "title", sign: "?" },
      { say: "It finds stocks at a one-year high. Here is *the exact rule*.", show: "phone", take: "scan", moves: [{ at: 0.4, to: { mark: "rule", zoom: 1.18 } }] },
      ...(f.a && f.b
        ? [{ say: `Over the next month it beat the Nifty *${f.a}%* of the time. Any stock? *${f.b}%*.`, show: "versus", title: "How often it beat the Nifty over the next month", a: { name: "This scan", value: number(f.a) }, b: { name: "Any stock", value: number(f.b) }, unit: "%", reveal: true } as Shot,
          { say: number(f.a) - number(f.b) >= 4 ? "A small edge in the past. *Not a promise*." : "So, *no better* than chance. And we say so.", show: "cards", take: "scan", marks: ["record"] } as Shot]
        : [{ say: "We replay it on a *full year* of prices.", show: "cards", take: "scan", marks: ["record"] } as Shot]),
      { say: "Every price scan shows its record, *good or bad*. See for yourself!", show: "end", path: "/scans" },
    ],
  },
  {
    id: "todays-cards", name: "Today's cards", path: "/today",
    headline: "Eight quick guesses about Indian companies, funds and money. A hundred dots show you the answer.",
    hook: "How well do you know money? Guess, then see the dots",
    points: [
      "What does a home loan really cost? How many funds beat their index? Guess first, then see.",
      "The cards learn what you like as you go, and what they learn stays on your device.",
      "Eight a day. Free, and no login needed.",
    ],
    cta: "Play today's cards:",
    tags: ["FinanceQuiz", "PersonalFinance", "ShareMarket", "StockMarketIndia", "Investing"],
    words: ["Finance quiz", "money quiz", "stock market quiz"],
    tour: [
      { do: "goto", path: "/today" }, { do: "wait", ms: 1500 },
      { do: "take", as: "ask", marks: { card: { text: /\?$/, card: true }, answer: { css: "main button.btn-brand" } } },
      { do: "click", role: "button", name: /Show me$|^Yes$|^Higher$|^More$/, maybe: true }, { do: "wait", ms: 2500 },
      { do: "take", as: "told", marks: { card: { text: /^(?:You said|Very close|Right|Not quite|Spot on|Close)/, card: true }, learnt: { text: /^What it has learnt$/, card: true } } },
    ],
    film: () => [
      { say: "Think you *know money?* Try this one!", show: "phone", take: "ask", from: { mark: "card", zoom: 1.25 }, moves: [{ at: 0.45, to: { mark: "card", zoom: 1.08 } }] },
      { say: "Make a guess. Then *the dots* show you the answer.", show: "phone", take: "ask", from: { mark: "card", zoom: 1.08 }, tap: { mark: "answer", at: 0.45 }, then: { take: "told", view: { mark: "card", zoom: 1.08 } } },
      { say: "*Eight cards* a day, on companies, funds and money.", show: "count", value: 8, under: "quick guesses a day", of: 8, reveal: true },
      { say: "They learn what *you* like, and keep it on *your phone*.", show: "cards", take: "told", marks: ["learnt"] },
      { say: "How many will *you* get right? Free to play!", show: "end", path: "/today" },
    ],
  },
  {
    id: "concalls", name: "Earnings calls in three lines", path: "/concalls",
    headline: "Every company's latest earnings call in three lines, and each line opens to the exact words behind it.",
    hook: "Every earnings call in three lines, free",
    points: [
      "See who raised or cut their own outlook, and which questions management did not answer.",
      "Search across what was said on every call we have read.",
      "Summaries are written with AI and checked against the company's own transcript.",
    ],
    cta: "Read the latest calls:",
    tags: ["Concall", "EarningsCall", "QuarterlyResults", "ShareMarket", "StockMarketIndia"],
    words: ["Concall summary", "concall", "earnings call India", "quarterly results"],
    tour: [
      { do: "goto", path: "/concalls" },
      { do: "take", as: "calls", marks: { call: { text: /Results: (?:excellent|strong|average|weak|poor)/, card: true }, n: { text: /of [\d,]+ calls read/ } }, facts: { n: /([\d,]+) of [\d,]+ calls read/ } },
    ],
    film: (f) => [
      { say: "An earnings call can run for an hour. Here it is in *three lines!*", show: "wall", items: ["Good morning, everyone", "Safe harbour", "EBITDA margin", "Order book", "Next question, please", "Capex plans", "Year on year", "Working capital", "Guidance", "Thank you, sir", "Raw material costs", "Volume growth", "Line is on hold", "Basis points"], into: "Three lines." },
      { say: "What they said, and how *sure* they sounded.", show: "cards", take: "calls", marks: ["call"], reveal: true },
      { say: "Open a line to read the *exact words* behind it.", show: "phone", take: "calls", from: { mark: "call", zoom: 1.12 }, moves: [{ at: 0.45, to: { y: 1700, zoom: 1.05 } }] },
      ...(number(f.n) > 0 ? [{ say: `*${f.n} calls*, already read for you.`, show: "count", value: number(f.n), under: "company calls, read and summed up", ...(number(f.n) <= 1000 ? { of: number(f.n) } : {}) } as Shot] : []),
      { say: "Catch up on a company in *one minute*. Free!", show: "end", path: "/concalls" },
    ],
  },
  {
    id: "connect-dots", name: "Connect the dots", path: "/dots",
    headline: "Two companies that look like strangers. Can you find what ties them together?",
    hook: "Can you connect these two Indian companies?",
    points: [
      "Links come from shared owners, business groups, themes and lines of work.",
      "Owners are read from the shareholding companies file with the exchange.",
      "A new pair every day, or start from any company and look around.",
    ],
    cta: "Try today's pair:",
    tags: ["StockMarketQuiz", "ShareMarket", "StockMarketIndia", "Puzzle", "NSE"],
    words: ["Stock market quiz", "Indian companies quiz", "share market game"],
    tour: [
      { do: "goto", path: "/dots" }, { do: "wait", ms: 2000 },
      { do: "take", as: "pair", marks: { web: { text: /Tap a circle to see who is in it/, card: true }, around: { button: "Look around" } }, facts: { from: /around Connect (.+?) to .+? No\. \d/, to: /around Connect .+? to (.+?) No\. \d/, best: /The fewest is (\d+) links?/ } },
      { do: "click", role: "button", name: "Look around", maybe: true }, { do: "wait", ms: 2500 },
      { do: "take", as: "around", marks: { web: { text: /Tap a circle to see who is in it/, card: true } } },
    ],
    film: (f) => [
      { say: f.from && f.to ? `What ties *${f.from}* to *${f.to}?*` : "What ties two companies *together?*", show: "title", sign: "?" },
      { say: "The same owner? The same group? *Follow the dots!*", show: "phone", take: "pair", from: { y: 300, zoom: 1.02 }, moves: [{ at: 0.4, to: { mark: "web", zoom: 1.1 } }] },
      ...(number(f.best) > 1 ? [{ say: `It can be done in *${f.best} links*. Can you?`, show: "count", value: number(f.best), under: "links, if you find the shortest way", ...(number(f.best) <= 12 ? { of: number(f.best) } : {}), reveal: true } as Shot] : []),
      { say: "Or start from any company, and *look around*.", show: "phone", take: "pair", from: { mark: "around", zoom: 1.2 }, tap: { mark: "around", at: 0.4 }, then: { take: "around", view: { mark: "web", zoom: 1.05 } } },
      { say: "A new pair *every day*. Free to play!", show: "end", path: "/dots" },
    ],
  },
  {
    id: "market-map", name: "The market map", path: "/map",
    headline: "Every large NSE company as one box, sized by value and coloured by its move.",
    hook: "The NSE market on one screen",
    points: [
      "Spot at a glance which sectors moved and which companies led.",
      "Switch between today, the week, the month and longer.",
      "Tap any box to open the company.",
    ],
    cta: "Open the map:",
    tags: ["Nifty", "NiftyHeatmap", "ShareMarket", "StockMarketIndia", "Sensex"],
    words: ["Nifty heatmap", "nifty 50 heatmap", "stock market heatmap India", "nifty today"],
    tour: [
      { do: "goto", path: "/map" }, { do: "wait", ms: 1500 },
      { do: "take", as: "map", marks: { one: { text: /^RELIANCE/ }, banks: { text: /^Banks$/ }, year: { button: "1 year" } }, facts: { n: /The (\d+) largest companies/ } },
      { do: "click", role: "button", name: "1 year" }, { do: "wait", ms: 1800 },
      { do: "take", as: "year", marks: { one: { text: /^RELIANCE/ } } },
    ],
    film: (f) => [
      { say: `This one box is *Reliance*. And here are ${f.n ? `*${f.n} companies*` : "the *rest of them*"}, on one screen!`, show: "phone", take: "map", from: { mark: "one", zoom: 2.7 }, moves: [{ at: 0.42, to: { y: 640, zoom: 1 } }] },
      { say: "A big box is a *big company*. Green went up, red went down.", show: "phone", take: "map", look: "sun", from: { mark: "banks", zoom: 1.6 }, moves: [{ at: 0.45, to: { mark: "one", zoom: 1.35 } }] },
      { say: "One tap, and you see a *whole year*.", show: "phone", take: "map", look: "blue", from: { mark: "year", zoom: 1.3 }, tap: { mark: "year", at: 0.4 }, then: { take: "year", view: { y: 640, zoom: 1.05 } } },
      { say: "See the *whole market* at a glance. Free!", show: "end", path: "/map" },
    ],
  },
  {
    id: "mutual-funds", name: "Mutual funds against their index", path: "/funds",
    headline: "Is your mutual fund beating its own index? Look up every open fund in India, free.",
    hook: "Is your mutual fund beating its own index?",
    points: [
      "Returns, yearly charges and size for every open fund, from the fund industry's own figures.",
      "See how direct plans and regular plans of the same funds did against their index. Funds that closed on the way are not counted.",
      "Mutual fund investments are subject to market risks, read all scheme related documents carefully.",
    ],
    cta: "Look up your fund:",
    tags: ["MutualFunds", "SIP", "MutualFundSIP", "PersonalFinance", "Investing"],
    words: ["Mutual fund comparison", "mutual fund", "mutual fund returns", "mutual fund SIP"],
    tour: [
      { do: "goto", path: "/funds" }, { do: "wait", ms: 1500 },
      { do: "take", as: "all", marks: { chart: { text: /open funds\. In/, card: true }, beat: { button: "Against their index" } }, facts: { all: /India has ([\d,]+) open funds/ } },
      { do: "click", role: "button", name: "Against their index", maybe: true }, { do: "wait", ms: 2500 },
      { do: "take", as: "index", marks: { chart: { text: /beat their own index/, card: true } }, facts: { n: /Of ([\d,]+) share funds/, direct: /share funds, (\d+)% beat their own index over five years/, regular: /In the regular plan, (\d+)% did/ } },
      { do: "click", role: "button", name: "What they charge", maybe: true }, { do: "wait", ms: 2500 },
      { do: "take", as: "cost", marks: { chart: { text: /charges [\d.]+% a year/, card: true } } },
    ],
    film: (f) => [
      { say: "Did your mutual fund beat its *own index?*", show: "title", sign: "?" },
      ...(number(f.direct) > 0 && number(f.regular) > 0 ? [{ say: `Over five years, *${f.direct}%* of direct plans did. Regular plans? *${f.regular}%*.`, show: "versus", title: "Share funds that beat their index over five years", a: { name: "Direct plan", value: number(f.direct) }, b: { name: "Regular plan", value: number(f.regular) }, unit: "%", reveal: true } as Shot] : []),
      { say: "Red fell behind. Green went ahead. *A dot for every fund.*", show: "phone", take: "index", from: { mark: "chart", zoom: 1.02 }, moves: [{ at: 0.35, to: { y: 600, zoom: 1.12 } }] },
      { say: "And see what they *charge* you, every single year.", show: "phone", take: "cost", from: { mark: "chart", zoom: 1.02 }, moves: [{ at: 0.4, to: { mark: "chart", zoom: 1.14 } }] },
      ...(number(f.all) > 0 ? [{ say: `*${f.all} funds*, all in one place.`, show: "cards", take: "all", marks: ["chart"] } as Shot] : []),
      { say: "The past is no promise. But *look yours up*. Free!", show: "end", path: "/funds" },
    ],
  },
  {
    id: "stock-page", name: "One company on one page", path: "/stock/TCS",
    headline: "A company's price, results, health score, latest call and how it compares with its sector, on one page.",
    hook: "Everything about one company on one page",
    points: [
      "Results by quarter and year, a nine-question health score, and the growth its price assumes.",
      "What management expects, with the filings to read.",
      "No login needed to read any of it.",
    ],
    cta: "See it for any company:",
    tags: ["TCSShare", "StockAnalysis", "FundamentalAnalysis", "ShareMarket", "StockMarketIndia"],
    words: ["TCS share analysis", "TCS share", "fundamental analysis", "how to check a stock"],
    tour: [
      { do: "goto", path: "/stock/TCS" },
      { do: "take", as: "tcs", marks: { top: { text: /TCS on NSE/, card: true }, growing: { text: /Is the business growing\?/, card: true }, real: { text: /Is the profit real\?/, card: true }, high: { text: /Is the price high\?/, card: true }, said: { text: /What did management say last\?/, card: true }, owes: { text: /Does it owe too much\?/, card: true } } },
    ],
    film: () => [
      { say: "Twelve tabs open to check one stock? *Try one page!*", show: "wall", items: ["Price chart", "Results PDF", "P/E ratio", "Call transcript", "News", "Annual report", "Shareholding", "Peers", "Balance sheet", "Dividends", "Cash flow", "Broker app"], into: "One page." },
      { say: "Here is *TCS*. Price, size and value, right at the top.", show: "phone", take: "tcs", moves: [{ at: 0.45, to: { mark: "top", zoom: 1.12 } }] },
      { say: "Is it *growing?* Is the profit *real?* Is the price *high?*", show: "cards", take: "tcs", marks: ["growing", "real", "high"], reveal: true },
      { say: "What did *management* say? Does it owe *too much?*", show: "cards", take: "tcs", marks: ["said", "owes"] },
      { say: "Every answer shows the *numbers* behind it.", show: "phone", take: "tcs", from: { mark: "growing", zoom: 1.1 }, moves: [{ at: 0.4, to: { y: 1500, zoom: 1.02 } }] },
      { say: "Pick a company, and *see for yourself*. Free!", show: "end", path: "/" },
    ],
  },
  {
    id: "calculators", name: "Calculators that answer with a picture", path: "/calculators",
    headline: "Borrow ₹50 lakh for a home, and how much do you pay back? Every answer comes as a picture.",
    hook: "What a ₹50 lakh home loan really costs you",
    points: [
      `${CALCS.length} money questions: home loan, income tax, SIP, PPF, retirement and more.`,
      "Each answer is a picture and one plain sentence, not a table of figures.",
      "What you type stays on your device. Free, and no login needed.",
    ],
    cta: "Try your own numbers:",
    tags: ["HomeLoan", "EMI", "HomeLoanEMI", "PersonalFinance", "MoneyTips"],
    words: ["Home loan EMI calculator", "home loan EMI", "home loan interest", "50 lakh home loan EMI"],
    tour: [
      { do: "goto", path: "/calculators" }, { do: "wait", ms: 1500 },
      { do: "click", role: "button", name: "A ₹50 lakh home loan", maybe: true }, { do: "wait", ms: 2500 },
      { do: "take", as: "loan", marks: { picture: { text: /you pay back ₹/, card: true }, list: { text: /^SIP calculator/ } }, facts: { back: /at 8\.5% you pay back ₹([\d.]+) crore/, half: /(More than half of it is interest)/ } },
    ],
    film: (f) => [
      { say: "Borrow ₹50 lakh for a home. What do you *pay back?*", show: "count", value: 5000000, before: "₹", under: "home loan, 20 years at 8.5%", look: "ink" },
      ...(number(f.back) > 0 ? [{ say: `*₹${f.back} crore*.${f.half ? " More than half of it is *interest!*" : ""}`, show: "count", value: number(f.back), digits: 2, before: "₹", after: " crore", under: "paid back over 20 years, at 8.5%", reveal: true } as Shot] : []),
      { say: "Every answer comes as a *picture* you can read at a glance.", show: "phone", take: "loan", from: { mark: "picture", zoom: 1.02 }, moves: [{ at: 0.35, to: { y: 540, zoom: 1.14 } }] },
      { say: `Tax, SIP, retirement. *${CALCS.length} calculators*, one place.`, show: "tags", items: ["Home loan", "Income tax", "SIP", "PPF", "Retirement"] },
      { say: "And what you type *stays on your phone*.", show: "phone", take: "loan", from: { mark: "list", zoom: 1.12 }, moves: [{ at: 0.4, to: { y: 1500, zoom: 1.05 } }] },
      { say: "Now try *your own numbers*. Free!", show: "end", path: "/calculators" },
    ],
  },
  {
    id: "capital-gains", name: "Capital gains tax calculator", path: "/tools/capital-gains-tax-calculator",
    headline: "Sold shares this year? Work out your capital gains tax in a few seconds.",
    hook: "Sold shares this year? Work out your tax in seconds",
    points: [
      "Short- and long-term gains on listed shares, with the yearly exemption.",
      "Enter purchase and sale prices, dates and quantity. Nothing to sign up for.",
      "Shows the working, not just the total.",
    ],
    cta: "Work out yours:",
    tags: ["CapitalGainsTax", "IncomeTax", "ShareMarket", "StockMarketIndia", "PersonalFinance"],
    words: ["Capital gains tax on shares", "capital gains tax calculator", "capital gains tax", "tax on shares India"],
    tour: [
      { do: "goto", path: "/tools/capital-gains-tax-calculator" },
      { do: "take", as: "form", marks: { buy: { label: "Buy price" } } },
      { do: "type", as: "buy", label: "Buy price (₹ per share)", text: "400" },
      { do: "type", as: "sell", label: "Sell price (₹ per share)", text: "800" },
      { do: "type", as: "quantity", label: "Quantity", text: "500" },
      { do: "wait", ms: 600 },
      { do: "take", as: "answer", marks: { result: { text: /^Estimated tax/, card: true } }, facts: { gain: /Gain ₹([\d,]+)/, tax: /Estimated tax ₹([\d,]+)/ } },
    ],
    film: (f) => [
      { say: `You made ${number(f.gain) ? lakh(number(f.gain)) : "a profit"} on shares. How much goes in *tax?*`, show: number(f.gain) ? "count" : "title", value: number(f.gain), before: "₹", under: "profit on shares you sold", look: "ink" } as Shot,
      { say: "Type what you paid, what you got, and *how many*.", show: "phone", take: "form", from: { mark: "buy", zoom: 1.2 }, type: ["buy", "sell", "quantity"] },
      ...(number(f.tax) > 0 ? [{ say: `There it is. *₹${f.tax}* of tax.`, show: "count", value: number(f.tax), before: "₹", under: "estimated tax in this example", reveal: true } as Shot] : []),
      { say: "With *every step* shown, and the exemption taken off.", show: "cards", take: "answer", marks: ["result"] },
      { say: "Work out yours in *ten seconds*. Free!", show: "end", path: "/tools/capital-gains-tax-calculator" },
    ],
  },
  {
    id: "company-stories", name: "Company stories", path: "/watch",
    headline: "Twelve Indian companies, each told by a hundred moving dots in under a minute.",
    hook: "Twelve company stories, told by a hundred dots",
    points: [
      "What stands out about each one: its biggest day, its results, what it owes, what management said.",
      "Watch silently, or have it read aloud.",
      "Picked by fixed rules from the day's moves and lists, not by anyone's opinion.",
    ],
    cta: "Watch today's twelve:",
    tags: ["BusinessStory", "IndianCompanies", "ShareMarket", "StockMarketIndia", "Investing"],
    words: ["Indian company stories", "business case study India", "company analysis"],
    tour: [
      { do: "goto", path: "/watch" }, { do: "wait", ms: 1500 },
      { do: "take", as: "list", marks: { play: { button: "Play silently" }, voice: { button: "Play with voice" }, first: { css: "main ol li:nth-child(1)" } } },
      { do: "click", role: "button", name: "Play silently", maybe: true }, { do: "wait", ms: 3200 },
      { do: "take", as: "one", screen: true }, { do: "wait", ms: 5000 },
      { do: "take", as: "two", screen: true }, { do: "wait", ms: 5000 },
      { do: "take", as: "three", screen: true },
    ],
    film: () => [
      { say: "What if *a hundred dots* could tell you about a company?", show: "title", sign: "?" },
      { say: "Pick one, and *press play*.", show: "phone", take: "list", from: { y: 430, zoom: 1.02 }, moves: [{ at: 0.2, to: { mark: "play", zoom: 1.25 } }], tap: { mark: "play", at: 0.55 }, then: { take: "one", view: { y: 0, zoom: 1 } } },
      { say: "You see *what stands out*, drawn in *moving dots*.", show: "phone", take: "two", from: { y: 0, zoom: 1 }, moves: [{ at: 0.55, to: { y: 420, zoom: 1.04 } }] },
      { say: "*Twelve* a day, each in under a minute.", show: "count", value: 12, under: "companies, picked by fixed rules", of: 12, reveal: true },
      { say: "Watch it quietly, or let it *read to you*.", show: "phone", take: "list", from: { mark: "voice", zoom: 1.2 }, tap: { mark: "voice", at: 0.5 }, then: { take: "three", view: { y: 0, zoom: 1 } } },
      { say: "Meet a company *before your chai cools*. Free!", show: "end", path: "/watch" },
    ],
  },
  {
    id: "sip-calculator", name: "Step-up SIP calculator", path: "/tools/sip-calculator",
    headline: "What does a monthly SIP that rises every year add up to? Change the numbers and see.",
    hook: "What a step-up SIP adds up to, year by year",
    points: [
      "Monthly amount, a one-time amount, the return you assume, years and a yearly step-up.",
      "Shows what you put in against what it may grow to, year by year.",
      "The return is your assumption, not a promise.",
    ],
    cta: "Try your numbers:",
    tags: ["SIP", "StepUpSIP", "SIPCalculator", "MutualFunds", "PersonalFinance"],
    words: ["Step up SIP calculator", "SIP calculator", "step up SIP", "mutual fund SIP"],
    tour: [
      { do: "goto", path: "/tools/sip-calculator" },
      { do: "take", as: "form", marks: { monthly: { label: "Monthly SIP" } } },
      { do: "type", as: "monthly", label: "Monthly SIP (₹)", text: "5000" },
      { do: "type", as: "years", label: "Years", text: "15" },
      { do: "type", as: "raise", label: "Yearly SIP increase (%)", text: "10" },
      { do: "wait", ms: 800 },
      { do: "take", as: "answer", marks: { result: { text: /^Estimated value/, card: true }, chart: { text: /^You invest$/, card: true } }, facts: { value: /Estimated value ₹([\d,]+)/, put: /You invest ₹([\d,]+)/ } },
    ],
    film: (f) => [
      { say: "₹5,000 a month. What if you raise it *10%* every year?", show: "count", value: 5000, before: "₹", under: "a month, raised 10% every year", look: "ink" },
      { say: "Set the amount, the years, and *the raise*.", show: "phone", take: "form", from: { mark: "monthly", zoom: 1.2 }, type: ["monthly", "years", "raise"] },
      ...(number(f.value) > 0 && number(f.put) > 0 ? [
        { say: `You put in *${lakh(number(f.put))}*, bit by bit.`, show: "count", value: number(f.put), before: "₹", under: "your own money, over 15 years" },
        { say: `At an assumed 12%, it could reach *${lakh(number(f.value))}*.`, show: "count", value: number(f.value), before: "₹", under: "after 15 years, at an assumed 12% a year", reveal: true },
      ] as Shot[] : []),
      { say: "See it build up, *year by year*.", show: "cards", take: "answer", marks: ["result"] },
      { say: "That 12% is a guess, *not a promise*. So try your own.", show: "title", sign: "%" },
      { say: "Change the numbers. See *your* future. Free!", show: "end", path: "/tools/sip-calculator" },
    ],
  },
  {
    id: "past-returns", name: "Past returns calculator", path: "/tools/returns",
    headline: "\"If I had invested in this stock five years ago\": see what it would be worth today, one time or every month.",
    hook: "Invested five years ago? See what it would be worth today",
    points: [
      "Compare a lump sum with a monthly SIP in the same stock, against the Nifty.",
      "Shows the worst fall along the way, not just the ending value.",
      "Past returns do not predict future ones.",
    ],
    cta: "Check a stock:",
    tags: ["StockReturns", "LongTermInvesting", "ShareMarket", "StockMarketIndia", "Investing"],
    words: ["Stock return calculator", "stock returns", "SIP in stocks", "long term investment"],
    tour: [
      { do: "goto", path: "/tools/returns" }, { do: "wait", ms: 2500 },
      { do: "take", as: "three", marks: { five: { button: "5 years" } } },
      { do: "click", role: "button", name: "5 years" }, { do: "wait", ms: 2500 },
      { do: "take", as: "five", marks: { chart: { text: /₹10,000/, card: true }, table: { css: "main table", card: true } } },
    ],
    film: () => [
      { say: "What if you had put in ₹10,000, *five years ago?*", show: "title", sign: "₹" },
      { say: "Pick a stock. Pick *the years*.", show: "phone", take: "three", from: { mark: "five", zoom: 1.2 }, tap: { mark: "five", at: 0.5 }, then: { take: "five", view: { mark: "chart", zoom: 1.08 } } },
      { say: "See what it is *worth now*, next to the Nifty.", show: "cards", take: "five", marks: ["table"], reveal: true },
      { say: "And every *fall* on the way there.", show: "cards", take: "five", marks: ["chart"] },
      { say: "The past is *no promise*. But it is worth a look!", show: "end", path: "/tools/returns" },
    ],
  },
  {
    id: "ai-connector", name: "Connect Claude or ChatGPT", path: "/connect",
    headline: "Ask Claude or ChatGPT about NSE stocks, and let it read our scans and their track records.",
    hook: "Ask Claude or ChatGPT about NSE stocks, with the site's data",
    points: [
      "A read-only connector: your assistant gets our lists and ratings instead of guessing.",
      "It can tell you when a scan did no better than chance.",
      "Free, with no key to manage.",
    ],
    cta: "Set it up in a minute:",
    tags: ["AI", "ChatGPT", "Claude", "ShareMarket", "StockMarketIndia"],
    words: ["AI stock analysis", "ChatGPT for stock market", "Claude AI", "AI stock screener"],
    tour: [
      { do: "goto", path: "/connect" },
      { do: "take", as: "page", marks: { address: { text: /api\/mcp/, card: true }, example: { text: /^For example/, card: true }, lists: { text: /^List scans/, card: true } } },
    ],
    film: () => [
      { say: "Ask an AI about a stock, and it might be *guessing!*", show: "ask", text: "Is there any proof that this stock scan works?" },
      { say: "Give it this *one address*, and it can look things up.", show: "cards", take: "page", marks: ["address"] },
      { say: "Now ask which scans a stock passes, and *the rules* behind them.", show: "cards", take: "page", marks: ["example"] },
      { say: "It can *only read*, and it needs no account.", show: "phone", take: "page", from: { mark: "lists", zoom: 1.1 } },
      { say: "Works with Claude and ChatGPT. *Set it up* in a minute!", show: "end", path: "/connect" },
    ],
  },
];

const dayNumber = (date: string) => Math.floor(Date.parse(`${date}T00:00:00Z`) / 86_400_000);

/** The feature for a given day, cycling through the list so each comes round every couple of weeks. */
export const offeringFor = (date: string): Offering => OFFERINGS[((dayNumber(date) % OFFERINGS.length) + OFFERINGS.length) % OFFERINGS.length];

export function offeringStory(o: Offering, date: string): Story {
  const card = {
    kicker: `Free on ${BRAND} · ${shortDay(date)}`,
    title: o.name,
    note: o.headline.length > 150 ? `${o.headline.slice(0, 147)}…` : o.headline,
    table: { head: ["What you get"], align: ["left"] as ("left" | "right")[], rows: (o.cardPoints ?? o.points).map((p) => ({ cells: [p] })) },
  };
  return {
    id: "offering",
    slot: "midday",
    date,
    path: o.path,
    headline: o.headline,
    hook: o.hook,
    points: o.points,
    cta: o.cta,
    method: [`${BRAND} is a free research site for NSE stocks, built by one person in India. It shows the rule behind every list and how each scan did before, including when it did no better than chance.`],
    tags: o.tags, words: o.words,
    card,
    alt: `${card.kicker}. ${o.name}. ${o.headline}`,
    covers: { offering: o.id },
  };
}

export const offeringCampaign = (o: Offering, date: string) => campaignFor(`offering_${o.id}`, date);
