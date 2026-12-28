import { GST_ON_FEES, SEBI_FEE, TRADE } from "./rates";
import { error, line, money, pct, rupees, span } from "./say";
import type { Calc, Field } from "./types";

const price = (id: string, label: string, start: number, min = 0): Field => ({ id, label, kind: "money", start, min, max: 200_000, step: 0.05 });
const count = (id: string, label: string, start: number, min = 0): Field => ({ id, label, kind: "number", start, min, max: 1_000_000, step: 1 });
const CHARGES = { label: "Trading charges", href: "/calculators/trading-charges", why: "What the trade costs before you earn a rupee" }, SCANS = { label: "Scans", href: "/scans", why: "Ready-made lists, each with its rule" }, PORTFOLIO = { label: "Your portfolio", href: "/tools/portfolio", why: "All of your holdings at once" };
const exact = (n: number) => `${n < 0 ? "-" : ""}₹${Math.abs(n).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const SHARES: Calc[] = [
  {
    id: "trading-charges", group: "shares", name: "Trading charges", also: "brokerage calculator stt stamp duty gst dp delivery intraday futures options breakeven", asks: "What does a trade really cost?", about: "Add up brokerage, STT, stamp duty, exchange fees and GST on a trade, and find the price at which you break even.",
    fields: [{ id: "kind", label: "Trade", kind: "choice", start: "delivery", options: [["delivery", "Delivery"], ["intraday", "Same day"], ["futures", "Futures"], ["options", "Options"]] }, price("buy", "Bought at (₹)", 500, 0.05), price("sell", "Sold at (₹)", 520, 0), count("q", "Quantity", 100, 1), { id: "flat", label: "Brokerage an order, at most (₹)", kind: "money", start: 20, min: 0, max: 500, step: 1 }, { id: "share", label: "Or this share of the amount (%)", kind: "percent", start: 0.1, min: 0, max: 1, step: 0.01, hint: "The lower of the two is charged" }, { id: "dp", label: "Charge on a delivery sale (₹)", kind: "money", start: 16, min: 0, max: 50, step: 0.5, when: (g) => g.c("kind") === "delivery", hint: "The depository's fee, one a day for each share" }],
    work(g) {
      const kind = g.c("kind") as keyof typeof TRADE, t = TRADE[kind], buy = g.n("buy") * g.n("q");
      if (!g.n("q") || !g.n("buy")) return error("Enter a price and a quantity.");
      const cost = (sellPrice: number) => { const sell = sellPrice * g.n("q"), broke = Math.min(g.n("flat"), (buy * g.n("share")) / 100) + Math.min(g.n("flat"), (sell * g.n("share")) / 100), stt = (buy * t.stt[0] + sell * t.stt[1]) / 100, fee = ((buy + sell) * t.fee) / 100, sebi = ((buy + sell) * SEBI_FEE) / 100, stamp = (buy * t.stamp) / 100, gst = ((broke + fee + sebi) * GST_ON_FEES) / 100, dp = kind === "delivery" ? g.n("dp") : 0; return { broke, stt, fees: fee + sebi, stamp, gst, dp, all: broke + stt + fee + sebi + stamp + gst + dp }; };
      const c = cost(g.n("sell")), gross = (g.n("sell") - g.n("buy")) * g.n("q"), net = gross - c.all;
      let lo = g.n("buy"), hi = g.n("buy") * 1.5 + 50;
      for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; if ((mid - g.n("buy")) * g.n("q") >= cost(mid).all) hi = mid; else lo = mid; }
      return { says: `Charges take ${rupees(c.all)}. You ${net >= 0 ? "keep" : "lose"} ${rupees(Math.abs(net))}.`, main: { label: "Charges", value: c.all, unit: "money", less: true }, of: gross > c.all ? "Every ₹100 of gain" : "Every ₹100 of charges", parts: gross > c.all ? [{ label: "You keep", value: net, ink: "d2" }, { label: "Government", value: c.stt + c.stamp + c.gst, ink: "d3" }, { label: "Broker and exchange", value: c.broke + c.fees + c.dp, ink: "d4" }] : [{ label: "Government", value: c.stt + c.stamp + c.gst, ink: "d3" }, { label: "Broker and exchange", value: c.broke + c.fees + c.dp, ink: "d4" }], lines: [line("Brokerage", exact(c.broke)), line("Securities transaction tax", exact(c.stt)), line("Exchange and SEBI fees", exact(c.fees)), line("Stamp duty", exact(c.stamp)), line("GST", exact(c.gst)), ...(c.dp ? [line("Depository", exact(c.dp))] : []), line("Charges", exact(c.all), true)], also: `The price has to reach ${exact(hi)} before you break even, ${pct((hi / g.n("buy") - 1) * 100, 2)} above what you paid.` };
    },
    how: [{ q: "Which rates are used?", a: "Those in force since 1 April 2026. STT: 0.1% on both sides for delivery, 0.025% on the sale on the same day, 0.05% on the sale of futures and 0.15% of the premium on the sale of options. Stamp duty on the purchase: 0.015%, 0.003%, 0.002% and 0.003%. NSE's fees, SEBI's ₹10 a crore and 18% GST on fees and brokerage." }, { q: "And tax on the gain?", a: "That comes on top. Delivery trades pay capital gains tax. Same-day trades and derivatives count as business income." }, { q: "Do many people make money trading?", a: "SEBI looked at individual traders in futures and options and found that about nine in ten lost money over a year." }],
    next: [{ label: "Capital gains tax", href: "/tools/capital-gains-tax-calculator", why: "What comes off the gain" }, { label: "How many shares?", href: "/calculators/position-size", why: "So that one loss stays small" }, SCANS],
  },
  {
    id: "average-price", group: "shares", name: "Average price", also: "stock averaging down average cost shares bought", asks: "What is my average price after buying more?", about: "Work out the average cost of shares bought at different prices, and how far the price has to rise to reach it.",
    fields: [count("q1", "First: shares", 50, 1), price("p1", "First: price (₹)", 600, 0.05), count("q2", "Then: shares", 50), price("p2", "Then: price (₹)", 450), count("q3", "Then: shares again", 0), price("p3", "Then: price again (₹)", 0), price("now", "Price now (₹)", 480, 0.05)],
    work(g) {
      const buys = [1, 2, 3].map((i) => [g.n(`q${i}`), g.n(`p${i}`)]).filter(([q, p]) => q && p), q = buys.reduce((s, b) => s + b[0], 0), paid = buys.reduce((s, b) => s + b[0] * b[1], 0), avg = paid / q, worth = q * g.n("now"), gain = worth - paid;
      if (!q) return error("Enter what you bought.");
      const first = (g.n("now") / g.n("p1") - 1) * 100;
      return { says: `Your average is ${exact(avg)} for ${q.toLocaleString("en-IN")} shares.`, main: { label: "Average", value: avg, unit: "money", less: true }, of: "Every ₹100 you paid", parts: gain >= 0 ? [{ label: "Paid", value: paid, ink: "d1" }, { label: "Gain", value: gain, ink: "d2" }] : [{ label: "Still there", value: worth, ink: "d1" }, { label: "Lost so far", value: -gain, ink: "d3" }], lines: [line("Paid in all", rupees(paid)), line("Worth now", rupees(worth)), line(gain >= 0 ? "Gain" : "Loss", `${rupees(Math.abs(gain))}, ${pct(Math.abs(gain / paid) * 100)}`), line("Average", exact(avg), true)], also: gain < 0 ? `The price has to rise ${pct((avg / g.n("now") - 1) * 100)} to reach your average. Buying more lowers the average, and puts more money on one company.` : `The first lot alone would be ${first >= 0 ? "up" : "down"} ${pct(Math.abs(first))}.` };
    },
    how: [{ q: "How is it worked out?", a: "Everything you paid, divided by all the shares you have. Charges are left out." }, { q: "Does a lower average help?", a: "It lowers the price at which you are even. It does not change what the company is worth, so look at why the price fell before adding." }],
    next: [{ label: "Climb back", href: "/calculators/recover-a-loss", why: "What a fall takes to undo" }, PORTFOLIO, CHARGES],
  },
  {
    id: "position-size", group: "shares", name: "How many shares?", also: "position size risk reward stop loss trading", asks: "How many shares, so that one loss stays small?", about: "Work out how many shares keep a loss within a set share of your money, and what the target pays for the risk.",
    fields: [{ id: "money", label: "Money you trade with (₹)", kind: "money", start: 500_000, min: 1_000, max: 100_000_000, step: 1_000 }, { id: "risk", label: "Most you would lose on one (%)", kind: "percent", start: 1, min: 0.1, max: 10, step: 0.1 }, price("in", "Buy at (₹)", 500, 0.05), price("out", "Get out if it falls to (₹)", 475, 0), price("goal", "Aim for (₹)", 560, 0)],
    work(g) {
      const each = g.n("in") - g.n("out");
      if (each <= 0) return error("The price to get out at has to be below the price you buy at.");
      const lose = (g.n("money") * g.n("risk")) / 100, byRisk = Math.floor(lose / each), byMoney = Math.floor(g.n("money") / g.n("in")), q = Math.min(byRisk, byMoney), used = q * g.n("in"), win = Math.max(0, g.n("goal") - g.n("in")), ratio = win / each;
      if (!q) return error("That is less than one share. Allow a larger loss, or a closer exit.");
      return { says: `${q.toLocaleString("en-IN")} shares keep the loss to ${rupees(q * each)}.`, main: { label: "Shares", value: q, unit: "number" }, of: "Every ₹100 of your money", parts: [{ label: "At risk", value: q * each, ink: "d3" }, { label: "In the trade", value: used - q * each, ink: "d1" }, { label: "Left out of it", value: Math.max(0, g.n("money") - used), ink: "soft" }], lines: [line("Money in the trade", rupees(used)), line("If it falls to your exit", `-${rupees(q * each)}`), ...(win ? [line("If it reaches your aim", rupees(q * win))] : []), line("Shares", q.toLocaleString("en-IN"), true)], also: win ? `You risk ₹1 to make ₹${ratio.toLocaleString("en-IN", { maximumFractionDigits: 1 })}. To come out even over many trades, ${pct(100 / (1 + ratio), 0)} of them have to work.` : "A price can open far below your exit after bad news, and then the loss is larger." };
    },
    how: [{ q: "How is it worked out?", a: "The most you would lose, divided by what one share loses between the price you buy at and the price you get out at. It never uses more than the money you have." }, { q: "Why such a small share?", a: "Ten losses in a row happen to everyone. At 1% each they take about a tenth of the money. At 10% each they take two thirds." }],
    next: [CHARGES, { label: "Climb back", href: "/calculators/recover-a-loss", why: "Why keeping losses small matters" }, SCANS],
  },
  {
    id: "recover-a-loss", group: "shares", name: "Climb back", also: "recover loss percentage breakeven gain needed drawdown", asks: "How much must it rise to undo a fall?", about: "See the gain it takes to recover from a fall, and how long that needs at a steady rate.",
    fields: [{ id: "fall", label: "It fell by (%)", kind: "percent", start: 40, min: 1, max: 95, step: 1 }, { id: "rate", label: "It then grows by (% a year)", kind: "percent", start: 12, min: 1, max: 40, step: 0.5 }],
    work(g) {
      const up = (100 / (100 - g.n("fall")) - 1) * 100, m = (Math.log(1 + up / 100) / Math.log(1 + g.n("rate") / 100)) * 12;
      return { says: `After falling ${pct(g.n("fall"), 0)}, it has to rise ${pct(up, 0)} to be back.`, main: { label: "Rise needed", value: up, unit: "percent", less: true }, of: "Every ₹100 before the fall", parts: [{ label: "Still there", value: 100 - g.n("fall"), ink: "d1" }, { label: "Lost", value: g.n("fall"), ink: "d3" }], lines: [line("₹100 became", rupees(100 - g.n("fall"))), line(`Back to ₹100 at ${pct(g.n("rate"))} a year`, span(m)), line("Rise needed", pct(up), true)], also: "Falls and rises are not equal: the rise starts from the smaller amount. A fall of 50% takes a rise of 100% to undo." };
    },
    how: [{ q: "How is it worked out?", a: "What is left after the fall has to grow back to 100. The rise needed is 100 ÷ what is left, less one." }],
    next: [{ label: "How many shares?", href: "/calculators/position-size", why: "Keep the fall small to begin with" }, { label: "Average price", href: "/calculators/average-price", why: "Where buying more would leave you" }, PORTFOLIO],
  },
  {
    id: "dividend-income", group: "shares", name: "Dividend income", also: "dividend yield calculator monthly income stocks", asks: "How many shares for a yearly income?", about: "Work out what a share's dividend pays you, and how much it takes to reach an income you want.",
    fields: [price("price", "Share price (₹)", 400, 0.05), { id: "paid", label: "Dividend a share in a year (₹)", kind: "money", start: 14, min: 0, max: 5_000, step: 0.05, hint: "The past twelve months. Every stock page has it" }, { id: "want", label: "Income you want a month (₹)", kind: "money", start: 10_000, min: 100, max: 1_000_000, step: 500 }, { id: "slab", label: "Your tax slab (%)", kind: "choice", start: "20", options: [["0", "0"], ["5", "5"], ["10", "10"], ["15", "15"], ["20", "20"], ["25", "25"], ["30", "30"]] }],
    work(g) {
      if (!g.n("paid")) return error("Enter the dividend a share pays in a year.");
      const keep = 1 - (Number(g.c("slab")) * 1.04) / 100, y = (g.n("paid") / g.n("price")) * 100, q = Math.ceil((g.n("want") * 12) / (g.n("paid") * keep)), need = q * g.n("price");
      return { says: `It would take ${money(need)} of this share.`, main: { label: "Money needed", value: need, unit: "money", less: true }, of: "Every ₹100 of dividend", parts: [{ label: "You keep", value: keep * 100, ink: "d2" }, { label: "Tax", value: (1 - keep) * 100, ink: "d3" }], lines: [line("It pays a year", pct(y, 2)), line("After tax", pct(y * keep, 2)), line("Shares", q.toLocaleString("en-IN")), line("Money needed", rupees(need), true)], also: "A dividend is not promised. Companies cut it in bad years, and a very high yield often means the price has fallen for a reason." };
    },
    how: [{ q: "How is it taxed?", a: "Dividends are added to your income and taxed at your slab, with 4% cess. The company takes off 10% in advance when it pays you more than ₹10,000 in a year." }],
    next: [{ label: "Dividend scan", href: "/scans", why: "Companies that have paid for years" }, { label: "Dividend yield funds", href: "/funds/category/dividend-yield", why: "Funds that hold them" }, { label: "SWP", href: "/calculators/swp", why: "A steady monthly amount instead" }],
  },
];
