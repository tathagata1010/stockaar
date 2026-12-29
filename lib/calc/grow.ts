import { sipFutureValue } from "@/lib/calculators";
import { error, line, money, pct, rupees, span, times } from "./say";
import { monthWhen, rateOf } from "./sums";
import type { Answer, Calc, Field, Part } from "./types";

const monthly = (label: string, start = 10_000): Field => ({ id: "monthly", label, kind: "money", start, min: 0, max: 200_000, step: 500 });
const rate = (start = 12, label = "Assumed return (% a year)"): Field => ({ id: "rate", label, kind: "percent", start, min: 1, max: 25, step: 0.5, hint: "A guess. Nobody knows it in advance." });
const years = (start = 10, label = "Years", max = 40): Field => ({ id: "years", label, kind: "years", start, min: 1, max, step: 1 });
const split = (put: number, grew: number): Pick<Answer, "of" | "parts"> => ({ of: "Every ₹100 at the end", parts: [{ label: "You put in", value: put, ink: "d1" }, { label: "Growth", value: Math.max(0, grew), ink: "d2" }] as Part[] });
const overtakes = (rows: { a: number; b: number }[]) => { const i = rows.findIndex((r) => r.b > r.a); return i > 0 ? `From year ${i + 1}, growth is more than everything you put in.` : i === 0 ? "" : `Growth stays below what you put in for all ${rows.length} years.`; };
const perYear = (n: number, at: (y: number) => { value: number; invested: number }) => Array.from({ length: Math.max(1, Math.floor(n)) }, (_, i) => { const r = at(i + 1); return { at: `Year ${i + 1}`, a: r.invested, b: Math.max(0, r.value - r.invested) }; });
const FUNDS = { label: "Mutual funds", href: "/funds", why: "See what a SIP in a real fund would have made" }, TIME = { label: "Returns time machine", href: "/tools/returns", why: "The same sum with a real share" };
const LEFT_OUT = { q: "What does it leave out?", a: "Fund costs, exit loads, tax and rising prices. Real returns differ every year and can be negative, so read the answer as an example and not as a forecast." };

export const GROW: Calc[] = [
  {
    id: "sip", group: "grow", name: "SIP calculator", href: "/tools/sip-calculator", also: "monthly investment step up top up",
    asks: "What could a monthly SIP grow to?", about: "Work out what a monthly SIP could grow to, with a yearly step-up and a one-time amount. Free, no login.",
    fields: [monthly("Monthly SIP (₹)"), rate(), years(), { id: "step", label: "Yearly SIP increase (%)", kind: "percent", start: 0, min: 0, max: 25, step: 1, hint: "Raising it as your salary grows" }, { id: "once", label: "One-time amount today (₹)", kind: "money", start: 0, min: 0, max: 5_000_000, step: 10_000 }],
    work(g) {
      const at = (y: number, step = g.n("step")) => sipFutureValue({ monthly: g.n("monthly"), lumpsum: g.n("once"), annualRatePct: g.n("rate"), years: y, stepUpPct: step }), r = at(g.n("years"));
      if (!r.invested) return error("Enter a monthly or a one-time amount.");
      const rows = perYear(g.n("years"), at), more = g.n("step") < 10 && g.n("monthly") > 0 ? at(g.n("years"), 10).value - r.value : 0;
      return {
        says: `${g.n("monthly") ? `${rupees(g.n("monthly"))} a month` : money(g.n("once"))} for ${span(g.n("years") * 12)} at ${pct(g.n("rate"))} could become ${money(r.value)}.`,
        main: { label: "Estimated value", value: r.value, unit: "money" }, ...split(r.invested, r.gain),
        lines: [line("You invest", rupees(r.invested)), line("Growth", rupees(r.gain)), line("Estimated value", rupees(r.value), true)],
        years: { a: "You put in", b: "Growth", inks: ["d1", "d2"], rows, says: overtakes(rows) },
        ...(more > 0 && { also: `Raising the SIP by 10% every year would add about ${money(more)}.` }),
      };
    },
    how: [
      { q: "How is it worked out?", a: "Each instalment goes in at the start of the month and grows at one-twelfth of the yearly rate. ₹10,000 a month for 10 years at an assumed 12% is ₹12 lakh put in and about ₹23.2 lakh at the end." },
      { q: "What does a yearly increase do?", a: "It raises the SIP once a year. Larger early instalments have longer to grow, so even a small raise changes the end a good deal." }, LEFT_OUT,
    ],
    read: { label: "SIP or lumpsum: the guide", href: "/learn/sip-vs-lumpsum" },
    next: [FUNDS, { label: "Cost of waiting", href: "/calculators/cost-of-waiting", why: "What starting a few years later does to this" }, TIME],
  },
  {
    id: "lumpsum", group: "grow", name: "Lumpsum calculator", also: "one time investment fd mutual fund", asks: "What could a one-time amount grow to?", about: "See what a one-time investment could grow to over the years, and how long it takes to double.",
    fields: [{ id: "once", label: "Amount today (₹)", kind: "money", start: 100_000, min: 1_000, max: 10_000_000, step: 1_000 }, rate(), years()],
    work(g) {
      const p = g.n("once"), at = (y: number) => ({ invested: p, value: p * (1 + g.n("rate") / 100) ** y }), end = at(g.n("years")).value, rows = perYear(g.n("years"), at), twice = Math.log(2) / Math.log(1 + g.n("rate") / 100);
      return { says: `${money(p)} for ${span(g.n("years") * 12)} at ${pct(g.n("rate"))} could become ${money(end)}.`, main: { label: "Estimated value", value: end, unit: "money" }, ...split(p, end - p), lines: [line("You put in", rupees(p)), line("Growth", rupees(end - p)), line("Estimated value", rupees(end), true)], years: { a: "You put in", b: "Growth", inks: ["d1", "d2"], rows, says: overtakes(rows) }, also: `At ${pct(g.n("rate"))} a year, money doubles about every ${span(twice * 12)}.` };
    },
    how: [{ q: "How is it worked out?", a: "The amount grows once a year by the rate you assume, and each year's growth earns the next year's: amount × (1 + rate) to the power of the years." }, LEFT_OUT],
    next: [FUNDS, { label: "SIP or lumpsum", href: "/calculators/sip-or-lumpsum", why: "The same money, all at once or bit by bit" }, TIME],
  },
  {
    id: "goal", group: "grow", name: "Goal calculator", also: "target sip needed house wedding education child car", asks: "How much a month to reach a goal?", about: "Set a goal and a year. See the monthly amount it takes, with rising prices allowed for.",
    starts: [{ name: "A child's degree", set: { goal: 2_500_000, years: 15, inflation: 8 } }, { name: "House deposit", set: { goal: 2_000_000, years: 7, inflation: 6 } }, { name: "A wedding", set: { goal: 1_500_000, years: 10, inflation: 7 } }, { name: "A car", set: { goal: 1_000_000, years: 5, inflation: 5 } }],
    fields: [{ id: "goal", label: "What it costs today (₹)", kind: "money", start: 2_500_000, min: 50_000, max: 50_000_000, step: 50_000 }, years(15, "Years from now", 35), { id: "inflation", label: "Its price rises by (% a year)", kind: "percent", start: 8, min: 0, max: 15, step: 0.5 }, rate(11), { id: "have", label: "Saved for it already (₹)", kind: "money", start: 0, min: 0, max: 20_000_000, step: 10_000 }],
    work(g) {
      const y = g.n("years"), need = g.n("goal") * (1 + g.n("inflation") / 100) ** y, one = sipFutureValue({ monthly: 1, annualRatePct: g.n("rate"), years: y }).value, saved = g.n("have") * (1 + g.n("rate") / 1200) ** (y * 12), month = Math.max(0, (need - saved) / one), put = month * y * 12 + g.n("have");
      const rows = perYear(y, (n) => sipFutureValue({ monthly: month, lumpsum: g.n("have"), annualRatePct: g.n("rate"), years: n }));
      if (!month) return { says: `What you have already could reach the ${money(need)} it will cost.`, main: { label: "A month", value: 0, unit: "money", less: true }, lines: [line("It will cost", rupees(need)), line("Your savings could be", rupees(saved)), line("Needed a month", rupees(0), true)] };
      const late = y > 3 ? Math.max(0, need - g.n("have") * (1 + g.n("rate") / 1200) ** ((y - 2) * 12)) / sipFutureValue({ monthly: 1, annualRatePct: g.n("rate"), years: y - 2 }).value : 0;
      return { says: `Put away ${rupees(month)} a month to reach ${money(need)} in ${span(y * 12)}.`, main: { label: "Needed a month", value: month, unit: "money", less: true }, ...split(put, need - put), lines: [line("It costs today", rupees(g.n("goal"))), line(`In ${span(y * 12)} it will cost`, rupees(need)), line("You put in", rupees(put)), line("Needed a month", rupees(month), true)], years: { a: "You put in", b: "Growth", inks: ["d1", "d2"], rows }, ...(late > month && { also: `Starting two years later would take ${rupees(late)} a month instead.` }) };
    },
    how: [{ q: "How is it worked out?", a: "First the price of the goal is raised by the yearly increase you set. Then the calculator finds the monthly amount that grows to it at the return you assume, after counting what you have saved." }, { q: "Which price rise fits?", a: "Everyday prices in India have risen by about 4% to 6% a year over the long run. College fees and medical care have often risen faster." }, LEFT_OUT],
    next: [FUNDS, { label: "Cost of waiting", href: "/calculators/cost-of-waiting", why: "What a late start adds to the monthly amount" }, { label: "Inflation", href: "/calculators/inflation", why: "What anything will cost later" }],
  },
  {
    id: "crorepati", group: "grow", name: "Crorepati calculator", also: "1 crore when million target time", asks: "When will my SIP reach ₹1 crore?", about: "Find the month your SIP could cross ₹1 crore, or any amount you choose, and what raising it does.",
    fields: [{ id: "goal", label: "Amount to reach (₹)", kind: "money", start: 10_000_000, min: 500_000, max: 100_000_000, step: 500_000 }, monthly("SIP a month (₹)", 15_000), { id: "step", label: "Raise it every year by (%)", kind: "percent", start: 5, min: 0, max: 25, step: 1 }, rate(), { id: "have", label: "Invested already (₹)", kind: "money", start: 0, min: 0, max: 20_000_000, step: 10_000 }],
    work(g) {
      const at = (y: number, step = g.n("step")) => sipFutureValue({ monthly: g.n("monthly"), lumpsum: g.n("have"), annualRatePct: g.n("rate"), years: y, stepUpPct: step }), when = (step?: number) => monthWhen((m) => at(m / 12, step).value >= g.n("goal")), m = when();
      if (m === null) return error("At this pace it takes more than a hundred years. Raise the monthly amount.");
      if (m === 0) return error("You are there already. Choose a larger amount.");
      const end = at(m / 12), rows = perYear(m / 12, at), faster = when(g.n("step") + 5)!, first = when() && monthWhen((x) => at(x / 12).value >= g.n("goal") / 2)!;
      return { says: `You could reach ${money(g.n("goal"))} in ${span(m)}.`, main: { label: "Time it takes", value: m, unit: "months", less: true }, ...split(end.invested, end.gain), lines: [line("You put in", rupees(end.invested)), line("Growth", rupees(end.gain)), line("First half takes", span(first!)), line("Second half takes", span(m - first!)), line("Time it takes", span(m), true)], years: { a: "You put in", b: "Growth", inks: ["d1", "d2"], rows, says: overtakes(rows) }, ...(faster < m && { also: `Raising the SIP by ${pct(g.n("step") + 5)} a year instead would get there ${span(m - faster)} sooner.` }) };
    },
    how: [{ q: "Why is the second half so much faster?", a: "By then most of the money is growth, and growth earns growth of its own. That is why the first years feel slow and the last ones do not." }, { q: "Will ₹1 crore still be a lot?", a: "At 6% inflation, ₹1 crore in 20 years buys about what ₹31 lakh buys today. The inflation calculator works it out for any year." }, LEFT_OUT],
    next: [FUNDS, { label: "Inflation", href: "/calculators/inflation", why: "What ₹1 crore will buy by then" }, { label: "Retirement", href: "/calculators/retirement", why: "How much is enough to stop working" }],
  },
  {
    id: "cost-of-waiting", group: "grow", name: "Cost of waiting", also: "delay cost sip late start early", asks: "What does starting later cost me?", about: "Compare starting a SIP today with starting it a few years later, for the same end date.",
    fields: [monthly("SIP a month (₹)"), { id: "wait", label: "Years you wait", kind: "years", start: 5, min: 1, max: 20, step: 1 }, years(25, "Years until you need it"), rate()],
    work(g) {
      const y = g.n("years"), w = g.n("wait");
      if (w >= y) return error("Wait for fewer years than you have.");
      const f = (n: number) => sipFutureValue({ monthly: g.n("monthly"), annualRatePct: g.n("rate"), years: n }), now = f(y), later = f(y - w), lost = now.value - later.value, needed = now.value / sipFutureValue({ monthly: 1, annualRatePct: g.n("rate"), years: y - w }).value;
      return { says: `Waiting ${span(w * 12)} could cost ${money(lost)}.`, main: { label: "Cost of waiting", value: lost, unit: "money", less: true }, of: "Every ₹100 you could have had", parts: [{ label: "You still get", value: later.value, ink: "d1" }, { label: "Lost to waiting", value: lost, ink: "d3" }], lines: [line("Starting today", rupees(now.value)), line(`Starting in ${span(w * 12)}`, rupees(later.value)), line("Instalments you skip", rupees(now.invested - later.invested)), line("Cost of waiting", rupees(lost), true)], years: { a: "Start today", b: "Start later", inks: ["d1", "d3"], rows: Array.from({ length: Math.floor(y) }, (_, i) => ({ at: `Year ${i + 1}`, a: f(i + 1).value, b: i + 1 > w ? f(i + 1 - w).value : 0 })) }, also: `To catch up, the later SIP would have to be ${rupees(needed)} a month, ${times(needed / g.n("monthly"))} as much.` };
    },
    how: [{ q: "Why is it so much more than what I skipped?", a: "The first instalments grow for the longest time. Skipping them loses their growth in every later year as well." }, LEFT_OUT],
    next: [{ label: "SIP calculator", href: "/tools/sip-calculator", why: "Try your own amount" }, FUNDS, TIME],
  },
  {
    id: "sip-or-lumpsum", group: "grow", name: "SIP or lumpsum", also: "compare one time versus monthly stagger", asks: "All at once, or month by month?", about: "Put the same money in at once or spread over months, and see the difference at one steady rate.",
    fields: [{ id: "total", label: "Money you have (₹)", kind: "money", start: 1_200_000, min: 10_000, max: 20_000_000, step: 10_000 }, { id: "spread", label: "Spread over (months)", kind: "months", start: 12, min: 2, max: 60, step: 1 }, years(10), rate(), { id: "idle", label: "Earned while it waits (% a year)", kind: "percent", start: 5, min: 0, max: 8, step: 0.5, hint: "In a bank or a liquid fund" }],
    work(g) {
      const n = g.n("years") * 12, s = g.n("spread"), i = g.n("rate") / 1200, j = g.n("idle") / 1200, each = g.n("total") / s;
      if (s > n) return error("Spread it over fewer months than you have.");
      const once = g.n("total") * (1 + i) ** n;
      let waiting = g.n("total"), slow = 0;
      for (let m = 0; m < n; m++) { if (m < s) { const move = m === s - 1 ? waiting : Math.min(waiting, each); waiting -= move; slow += move; } slow *= 1 + i; waiting *= 1 + j; }
      const gap = once - slow;
      return { says: `At a steady ${pct(g.n("rate"))}, ${gap > 0 ? `all at once ends ${money(gap)} ahead` : `spreading it ends ${money(-gap)} ahead`}.`, main: { label: "Difference", value: gap, unit: "money" }, of: "Every ₹100 of the larger end", parts: [{ label: "Either way", value: Math.min(once, slow), ink: "d1" }, { label: "The difference", value: Math.abs(gap), ink: "d2" }], lines: [line("All at once", rupees(once)), line(`Over ${span(s)}`, rupees(slow)), line("Difference", rupees(Math.abs(gap)), true)], also: "Markets are never steady. Spreading protects against a fall just after you put it all in, and this is what that protection costs when no fall comes." };
    },
    how: [{ q: "Which has done better in the past?", a: "Because markets have risen more often than they fell, putting it all in at once has ended ahead more often than not. In the years it did not, the difference could be large. The returns time machine shows both with a real share's prices." }, LEFT_OUT],
    read: { label: "SIP or lumpsum: the guide", href: "/learn/sip-vs-lumpsum" },
    next: [TIME, FUNDS, { label: "Lumpsum", href: "/calculators/lumpsum", why: "One amount over any number of years" }],
  },
  {
    id: "swp", group: "grow", name: "SWP calculator", also: "systematic withdrawal plan monthly income pension", asks: "How long will my money last if I draw from it?", about: "Take a monthly amount out of your savings and see when they run out, or whether they ever do.",
    fields: [{ id: "have", label: "Money you start with (₹)", kind: "money", start: 5_000_000, min: 100_000, max: 100_000_000, step: 100_000 }, { id: "draw", label: "Taken out a month (₹)", kind: "money", start: 30_000, min: 1_000, max: 1_000_000, step: 1_000 }, { id: "raise", label: "Raised every year by (%)", kind: "percent", start: 5, min: 0, max: 12, step: 0.5, hint: "To keep up with prices" }, rate(8)],
    work(g) {
      const i = g.n("rate") / 1200, most = 600, rows: { at: string; a: number; b: number }[] = [];
      let left = g.n("have"), draw = g.n("draw"), out = 0, m = 0;
      for (; m < most && left > 0; m++) { if (m && m % 12 === 0) draw *= 1 + g.n("raise") / 100; const take = Math.min(left, draw); out += take; left = (left - take) * (1 + i); if (m % 12 === 11) rows.push({ at: `Year ${rows.length + 1}`, a: left, b: 0 }); }
      const lasts = left > 0, months = m, today = g.n("draw") * 12 / g.n("have") * 100;
      let lo = 0, hi = g.n("have");
      for (let k = 0; k < 60; k++) { const mid = (lo + hi) / 2; let l = g.n("have"), d = mid, ok = true; for (let t = 0; t < 360; t++) { if (t && t % 12 === 0) d *= 1 + g.n("raise") / 100; if (l < d) { ok = false; break; } l = (l - d) * (1 + i); } if (ok) lo = mid; else hi = mid; }
      return { says: lasts ? `It lasts more than 50 years. After that, ${money(left)} is still there.` : `It lasts ${span(months)}.`, main: { label: "It lasts", value: months, unit: "months" }, of: "Every ₹100 you take out", parts: [{ label: "Your own money", value: Math.min(out, g.n("have")), ink: "d1" }, { label: "Growth on the way", value: Math.max(0, out - g.n("have")), ink: "d2" }], lines: [line("Taken out in all", rupees(out)), line("In the first year", `${pct(today)} of the money`), line("It lasts", lasts ? "More than 50 years" : span(months), true)], years: { a: "Money left", b: "", inks: ["d1", "d2"], rows: rows.slice(0, 50) }, also: `To last 30 years, it could start at about ${rupees(Math.floor(lo / 100) * 100)} a month.` };
    },
    how: [{ q: "How is it worked out?", a: "The amount comes out at the start of each month and the rest grows until the next. Once a year the amount goes up by the raise you set." }, { q: "What can go wrong?", a: "A steady return is the kindest case. A fall in the first few years, while you are taking money out, can shorten this by many years." }],
    next: [{ label: "Retirement", href: "/calculators/retirement", why: "How much to have before you start" }, FUNDS, { label: "Senior citizen savings", href: "/calculators/senior-citizen-savings", why: "A fixed income every quarter" }],
  },
  {
    id: "cagr", group: "grow", name: "CAGR calculator", also: "compound annual growth rate yearly return", asks: "What was my return a year?", about: "Turn a start and an end value into a yearly rate, the fair way to compare two investments.",
    fields: [{ id: "from", label: "It was worth (₹)", kind: "money", start: 100_000, min: 1, max: 100_000_000, step: 1_000 }, { id: "to", label: "It is worth now (₹)", kind: "money", start: 185_000, min: 1, max: 100_000_000, step: 1_000 }, { id: "years", label: "Years between", kind: "years", start: 5, min: 0.5, max: 40, step: 0.5 }],
    work(g) {
      const total = (g.n("to") / g.n("from") - 1) * 100, r = ((g.n("to") / g.n("from")) ** (1 / g.n("years")) - 1) * 100, up = g.n("to") >= g.n("from"), y = Math.floor(g.n("years"));
      return { says: `That is ${pct(r, 2)} a year.`, main: { label: "A year", value: r, unit: "percent" }, ...(up ? split(g.n("from"), g.n("to") - g.n("from")) : { of: "Every ₹100 you started with", parts: [{ label: "Still there", value: g.n("to"), ink: "d1" as const }, { label: "Lost", value: g.n("from") - g.n("to"), ink: "d3" as const }] }), lines: [line("In all", pct(total)), line("Money is", `${times(g.n("to") / g.n("from"))} what it was`), line("A year", pct(r, 2), true)], ...(up && y >= 1 && { years: { a: "You started with", b: "Growth", inks: ["d1", "d2"], rows: perYear(y, (n) => ({ invested: g.n("from"), value: g.n("from") * (1 + r / 100) ** n })) } }), ...(Math.abs(total / g.n("years") - r) > 0.5 && { also: `Dividing the ${pct(total)} by ${g.n("years")} years would say ${pct(total / g.n("years"))}, which ignores growth on growth.` }) };
    },
    how: [{ q: "How is it worked out?", a: "(end ÷ start) to the power of (1 ÷ years), less one. It is the steady yearly rate that leads from the first figure to the second." }, { q: "When should I not use it?", a: "When you put money in more than once, as with a SIP. The XIRR calculator handles any number of dates." }],
    next: [{ label: "XIRR", href: "/calculators/xirr", why: "When money went in on several dates" }, { label: "Your portfolio", href: "/tools/portfolio", why: "Your real yearly return, from your broker's file" }, TIME],
  },
  {
    id: "xirr", group: "grow", name: "XIRR calculator", also: "irregular cash flows sip return dates", asks: "What did I earn, with money in on many dates?", about: "Enter what went in and came out with its dates, and get the yearly return, as XIRR in a spreadsheet does.",
    fields: [{ id: "flows", label: "Money in and out", kind: "flows", start: "2023-01-10:-50000;2024-01-10:-50000;2025-01-10:-50000;2026-12-01:205000", hint: "The last row can be what it is worth today" }],
    work(g) {
      const rows = g.c("flows").split(";").flatMap((r) => { const [day, amount] = r.split(":"), t = Date.parse(day), a = Number(amount); return Number.isFinite(t) && Number.isFinite(a) && a ? [{ t, a }] : []; }).sort((x, y) => x.t - y.t);
      if (rows.length < 2) return error("Enter at least one amount that went in and one that came out.");
      const r = rateOf(rows.map((x) => ({ at: (x.t - rows[0].t) / (365 * 86_400_000), amount: x.a }))), put = -rows.reduce((s, x) => s + Math.min(0, x.a), 0), got = rows.reduce((s, x) => s + Math.max(0, x.a), 0);
      if (r === null) return error("Enter at least one amount that went in and one that came out, on different days.");
      return { says: `Your money ${r >= 0 ? "earned" : "lost"} ${pct(Math.abs(r), 2)} a year.`, main: { label: "A year", value: r, unit: "percent" }, ...(got >= put ? split(put, got - put) : { of: "Every ₹100 you put in", parts: [{ label: "Came back", value: got, ink: "d1" as const }, { label: "Lost", value: put - got, ink: "d3" as const }] }), lines: [line("Put in", rupees(put)), line("Got back, or worth now", rupees(got)), line(got >= put ? "Gain" : "Loss", rupees(Math.abs(got - put))), line("A year", pct(r, 2), true)] };
    },
    how: [{ q: "How is it worked out?", a: "It is the one yearly rate at which everything you put in, each from its own date, would have grown to what you got back. The calculator finds it by trying rates until both sides match, as XIRR does in Excel." }, { q: "Do I have to type in every trade?", a: "No. Your portfolio reads your broker's file and works this out for every holding, on your own device." }],
    next: [{ label: "Your portfolio", href: "/tools/portfolio", why: "The same, straight from your broker's file" }, { label: "CAGR", href: "/calculators/cagr", why: "For one amount in and one out" }, FUNDS],
  },
  {
    id: "fund-fees", group: "grow", name: "Fund cost calculator", also: "expense ratio direct regular plan commission ter", asks: "What do a fund's charges cost me?", about: "See in rupees what an expense ratio takes over the years, and what a cheaper or direct plan would leave you.",
    fields: [monthly("SIP a month (₹)"), { id: "once", label: "One-time amount today (₹)", kind: "money", start: 0, min: 0, max: 10_000_000, step: 10_000 }, years(20), rate(12, "Return before charges (% a year)"), { id: "a", label: "It charges (% a year)", kind: "percent", start: 1.7, min: 0, max: 3, step: 0.05 }, { id: "b", label: "A cheaper one charges (% a year)", kind: "percent", start: 0.7, min: 0, max: 3, step: 0.05 }],
    work(g) {
      const at = (fee: number, y = g.n("years")) => sipFutureValue({ monthly: g.n("monthly"), lumpsum: g.n("once"), annualRatePct: g.n("rate") - fee, years: y }), a = at(g.n("a")), b = at(g.n("b")), none = at(0), gap = b.value - a.value;
      if (!a.invested) return error("Enter a monthly or a one-time amount.");
      return { says: gap >= 0 ? `The cheaper one could leave you ${money(gap)} more.` : `The first one is the cheaper of the two, by ${money(-gap)}.`, main: { label: "Difference", value: gap, unit: "money" }, of: "Every ₹100 before charges", parts: [{ label: "You put in", value: a.invested, ink: "d1" }, { label: "Growth you keep", value: Math.max(0, a.value - a.invested), ink: "d2" }, { label: "Goes in charges", value: none.value - a.value, ink: "d3" }], lines: [line(`Charging ${pct(g.n("a"), 2)}`, rupees(a.value)), line(`Charging ${pct(g.n("b"), 2)}`, rupees(b.value)), line("Difference", rupees(Math.abs(gap)), true)], years: { a: `Charging ${pct(g.n("a"), 2)}`, b: "What the cheaper one adds", inks: ["d1", "d2"], rows: Array.from({ length: g.n("years") }, (_, i) => { const x = at(g.n("a"), i + 1).value; return { at: `Year ${i + 1}`, a: x, b: Math.max(0, at(g.n("b"), i + 1).value - x) }; }) }, also: `Charges are taken from the price every day, so no bill ever shows them.` };
    },
    how: [{ q: "What are direct and regular plans?", a: "The same fund with the same holdings. The regular plan pays a commission to whoever sold it, every year, out of your money. The direct plan does not, so it costs less and its price grows faster." }, { q: "How is it worked out?", a: "Both plans earn the same before charges. The charge is taken off the yearly return, and the rest compounds." }, { q: "Is the cheaper one always better?", a: "Between two plans of the same fund, the cheaper one ends higher. Between two different funds, what they hold matters more, and nobody knows in advance which will do better." }],
    next: [FUNDS, { label: "Compare funds", href: "/funds/compare", why: "Costs and returns side by side" }, { label: "SIP calculator", href: "/tools/sip-calculator", why: "Without charges" }],
  },
  {
    id: "inflation", group: "grow", name: "Inflation calculator", also: "price rise purchasing power future value", asks: "What will this cost in ten years?", about: "See what today's prices become, and what today's money will still buy, at any rate of inflation.",
    fields: [{ id: "amount", label: "It costs today (₹)", kind: "money", start: 50_000, min: 100, max: 50_000_000, step: 1_000 }, { id: "rate", label: "Prices rise by (% a year)", kind: "percent", start: 6, min: 1, max: 15, step: 0.5 }, years(10)],
    work(g) {
      const at = (y: number) => g.n("amount") * (1 + g.n("rate") / 100) ** y, then = at(g.n("years")), buys = g.n("amount") ** 2 / then;
      return { says: `What costs ${money(g.n("amount"))} today will cost ${money(then)}.`, main: { label: "It will cost", value: then, unit: "money", less: true }, of: "What ₹100 of today's money still buys", parts: [{ label: "Still buys", value: buys, ink: "d1" }, { label: "Lost to rising prices", value: g.n("amount") - buys, ink: "d3" }], lines: [line("Price today", rupees(g.n("amount"))), line(`${money(g.n("amount"))} will buy what`, `${rupees(buys)} buys now`), line("It will cost", rupees(then), true)], years: { a: "Today's price", b: "Rise", inks: ["d1", "d3"], rows: Array.from({ length: g.n("years") }, (_, i) => ({ at: `Year ${i + 1}`, a: g.n("amount"), b: at(i + 1) - g.n("amount") })) }, also: `Savings have to earn more than ${pct(g.n("rate"))} a year, after tax, just to stand still.` };
    },
    how: [{ q: "Which rate fits?", a: "The Reserve Bank aims to keep consumer price inflation at 4%, and lets it move between 2% and 6%. Fees for schools and hospitals have often risen faster." }, { q: "How is it worked out?", a: "The price rises by the same percentage every year, on top of the year before." }],
    next: [{ label: "Goal", href: "/calculators/goal", why: "Save for something at its future price" }, { label: "Retirement", href: "/calculators/retirement", why: "Your monthly spending, decades from now" }, { label: "Fixed deposit", href: "/calculators/fixed-deposit", why: "Whether a deposit keeps up" }],
  },
  {
    id: "compound-interest", group: "grow", name: "Compound interest", also: "simple interest power of compounding formula", asks: "How much does interest on interest add?", about: "Compare simple and compound interest on the same money, compounded yearly, quarterly, monthly or daily.",
    fields: [{ id: "once", label: "Amount (₹)", kind: "money", start: 100_000, min: 100, max: 50_000_000, step: 1_000 }, { id: "rate", label: "Interest (% a year)", kind: "percent", start: 8, min: 0.5, max: 25, step: 0.25 }, years(10), { id: "often", label: "Added", kind: "choice", start: "1", options: [["1", "Yearly"], ["4", "Quarterly"], ["12", "Monthly"], ["365", "Daily"]] }],
    work(g) {
      const p = g.n("once"), k = Number(g.c("often")), at = (y: number) => p * (1 + g.n("rate") / 100 / k) ** (k * y), end = at(g.n("years")), simple = (p * g.n("rate") * g.n("years")) / 100, on = end - p - simple;
      return { says: `${money(p)} grows to ${money(end)}, of which ${money(on)} is interest on interest.`, main: { label: "At the end", value: end, unit: "money" }, of: "Every ₹100 at the end", parts: [{ label: "Your money", value: p, ink: "d1" }, { label: "Simple interest", value: simple, ink: "d4" }, { label: "Interest on interest", value: Math.max(0, on), ink: "d2" }], lines: [line("With simple interest", rupees(p + simple)), line("Interest on interest", rupees(on)), line("At the end", rupees(end), true)], years: { a: "Your money", b: "Interest", inks: ["d1", "d2"], rows: perYear(g.n("years"), (y) => ({ invested: p, value: at(y) })) }, also: `Counted once a year, this is the same as ${pct(((1 + g.n("rate") / 100 / k) ** k - 1) * 100, 2)}.` };
    },
    how: [{ q: "How is it worked out?", a: "Amount × (1 + rate ÷ times a year) to the power of (times a year × years). With simple interest only the first amount ever earns." }],
    next: [{ label: "Fixed deposit", href: "/calculators/fixed-deposit", why: "The way banks do it" }, { label: "Lumpsum", href: "/calculators/lumpsum", why: "At a return you assume" }, { label: "Inflation", href: "/calculators/inflation", why: "What it will still buy" }],
  },
];
