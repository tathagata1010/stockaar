import { EPF, SAVINGS } from "./rates";
import { error, line, money, pct, rupees, span } from "./say";
import type { Answer, Calc, Field, Part } from "./types";

const FUNDS = { label: "Mutual funds", href: "/funds", why: "What bond and cash funds have returned" }, PRICES = { label: "Inflation", href: "/calculators/inflation", why: "Whether it keeps up with prices" };
const amount = (id: string, label: string, start: number, max: number, step = 1_000, min = 500): Field => ({ id, label, kind: "money", start, min, max, step });
const rate = (start: number, hint?: string, max = 12): Field => ({ id: "rate", label: "Interest (% a year)", kind: "percent", start, min: 1, max, step: 0.05, ...(hint && { hint }) });
const official = (what: string) => ({ q: "Where does the rate come from?", a: `It is the government's rate for ${what}, for ${SAVINGS.period}. The Finance Ministry looks at these every three months, so check it before you open an account. You can type in another.` });
const split = (put: number, earned: number, of = "Every ₹100 at the end"): Pick<Answer, "of" | "parts"> => ({ of, parts: [{ label: "You put in", value: put, ink: "d1" }, { label: "Interest", value: Math.max(0, earned), ink: "d2" }] as Part[] });
type Row = { at: string; a: number; b: number };
const bars = (rows: Row[], says?: string): Answer["years"] => ({ a: "You put in", b: "Interest", inks: ["d1", "d2"], rows, ...(says && { says }) });

export const SAVE: Calc[] = [
  {
    id: "fixed-deposit", group: "save", name: "Fixed deposit (FD)", also: "fd bank post office time deposit maturity interest", asks: "What will my FD be worth?", about: "Work out what a fixed deposit pays at the end, with quarterly compounding as banks do, and what is left after tax.",
    fields: [amount("once", "Deposit (₹)", 100_000, 20_000_000), rate(6.5, "Look up your bank's rate"), { id: "months", label: "Months", kind: "months", start: 36, min: 1, max: 120, step: 1 }, { id: "often", label: "Interest is added", kind: "choice", start: "4", options: [["4", "Quarterly"], ["12", "Monthly"], ["1", "Yearly"]] }, { id: "tax", label: "Your tax slab (%)", kind: "choice", start: "0", options: [["0", "0"], ["5", "5"], ["10", "10"], ["15", "15"], ["20", "20"], ["25", "25"], ["30", "30"]] }],
    work(g) {
      const p = g.n("once"), k = Number(g.c("often")), y = g.n("months") / 12, net = (r: number, t: number) => p * (1 + r / 100 / k) ** (k * t), end = net(g.n("rate"), y), earned = end - p, tax = (earned * Number(g.c("tax")) * 1.04) / 100;
      return { says: `${money(p)} becomes ${money(end)} in ${span(g.n("months"))}.`, main: { label: "At the end", value: end - tax, unit: "money" }, of: "Every ₹100 at the end", parts: [{ label: "You put in", value: p, ink: "d1" }, { label: tax ? "Interest you keep" : "Interest", value: earned - tax, ink: "d2" }, ...(tax ? [{ label: "Tax", value: tax, ink: "d3" as const }] : [])], lines: [line("Interest", rupees(earned)), ...(tax ? [line("Tax on it, about", rupees(tax))] : []), line(tax ? "Left after tax" : "At the end", rupees(end - tax), true)], ...(y >= 2 && { years: bars(Array.from({ length: Math.floor(y) }, (_, i) => ({ at: `Year ${i + 1}`, a: p, b: net(g.n("rate"), i + 1) - p }))) }), also: tax ? `After tax this earns about ${pct((((end - tax) / p) ** (1 / y) - 1) * 100, 2)} a year.` : "FD interest is taxed at your slab every year, even when it is paid at the end. Choose your slab to see what is left." };
    },
    how: [{ q: "How is it worked out?", a: "Banks in India add the interest to a deposit every three months, so the next quarter earns a little more: deposit × (1 + rate ÷ 4) to the power of the quarters." }, { q: "How safe is it?", a: "Deposits of up to ₹5 lakh per person and bank are insured by DICGC, a part of the Reserve Bank, interest included." }, { q: "And tax?", a: "Interest is added to your income and taxed at your slab, with 4% cess. This takes the slab you choose, for the whole of the interest." }],
    next: [{ label: "Recurring deposit", href: "/calculators/recurring-deposit", why: "Put in a little every month instead" }, PRICES, FUNDS],
  },
  {
    id: "recurring-deposit", group: "save", name: "Recurring deposit (RD)", also: "rd monthly deposit bank post office", asks: "What does saving monthly in a bank give?", about: "Work out what a recurring deposit pays at the end, the way banks calculate it.",
    fields: [amount("monthly", "Each month (₹)", 5_000, 500_000, 500), rate(6.5, "Look up your bank's rate"), { id: "months", label: "Months", kind: "months", start: 36, min: 6, max: 120, step: 3 }],
    work(g) {
      const f = (n: number) => { let v = 0; for (let m = 1; m <= n; m++) v += g.n("monthly") * (1 + g.n("rate") / 400) ** (m / 3); return v; }, n = g.n("months"), end = f(n), put = g.n("monthly") * n;
      return { says: `${rupees(g.n("monthly"))} a month for ${span(n)} becomes ${money(end)}.`, main: { label: "At the end", value: end, unit: "money" }, ...split(put, end - put), lines: [line("You put in", rupees(put)), line("Interest", rupees(end - put)), line("At the end", rupees(end), true)], ...(n >= 24 && { years: bars(Array.from({ length: Math.floor(n / 12) }, (_, i) => ({ at: `Year ${i + 1}`, a: g.n("monthly") * 12 * (i + 1), b: f(12 * (i + 1)) - g.n("monthly") * 12 * (i + 1) }))) }), also: `The interest is ${pct(((end - put) / put) * 100)} of what you put in, because the later instalments are there only a short while.` };
    },
    how: [{ q: "How is it worked out?", a: "Each instalment earns interest for the months it is there, added every quarter. The first earns for the whole time, the last for one month." }],
    next: [{ label: "SIP calculator", href: "/tools/sip-calculator", why: "The same habit, in the market" }, PRICES, FUNDS],
  },
  {
    id: "ppf", group: "save", name: "PPF calculator", also: "public provident fund 15 years tax free", asks: "What will my PPF be worth?", about: "See what a yearly PPF deposit grows to in 15 years or longer, tax free, at the current government rate.",
    fields: [amount("yearly", "Each year (₹)", 150_000, 150_000, 500), rate(SAVINGS.ppf, SAVINGS.period, 10), { id: "years", label: "Years", kind: "years", start: 15, min: 15, max: 50, step: 5, hint: "15, then five more at a time" }, amount("have", "In the account already (₹)", 0, 10_000_000, 10_000, 0), { id: "when", label: "You pay in", kind: "choice", start: "april", options: [["april", "By 5 April"], ["monthly", "Monthly"]] }],
    work(g) {
      const share = g.c("when") === "april" ? 1 : 6.5 / 12, rows: Row[] = [];
      let v = g.n("have"), put = g.n("have");
      for (let y = 1; y <= g.n("years"); y++) { const p = g.n("yearly"); v += (v + p * share) * (g.n("rate") / 100) + p; put += p; rows.push({ at: `Year ${y}`, a: put, b: v - put }); }
      const other = (() => { let w = g.n("have"); for (let y = 1; y <= g.n("years"); y++) w += (w + g.n("yearly") * (share === 1 ? 6.5 / 12 : 1)) * (g.n("rate") / 100) + g.n("yearly"); return w; })();
      return { says: `Your PPF could be worth ${money(v)}, all of it tax free.`, main: { label: "At the end", value: v, unit: "money" }, ...split(put, v - put), lines: [line("You put in", rupees(put)), line("Interest, tax free", rupees(v - put)), line("At the end", rupees(v), true)], years: bars(rows), also: `Paying the whole year in by 5 April instead of monthly ${share === 1 ? "earns you" : "would add"} ${money(Math.abs(v - other))} over the years.` };
    },
    how: [official("PPF"), { q: "How is it worked out?", a: "Interest is counted on the lowest balance between the 5th and the end of each month, and added once a year. So money paid in by the 5th earns for that month, and a payment by 5 April earns for the whole year." }, { q: "What are the limits?", a: "₹500 to ₹1.5 lakh a year. The account runs for 15 years and can be extended by five years at a time. Part of it can be taken out from the seventh year." }],
    next: [{ label: "Sukanya Samriddhi", href: "/calculators/sukanya-samriddhi", why: "A higher rate, for a daughter" }, { label: "NPS", href: "/calculators/nps", why: "Partly in shares, until 60" }, PRICES],
  },
  {
    id: "epf", group: "save", name: "EPF calculator", also: "employee provident fund pf pension eps retirement salary", asks: "What will my PF be at retirement?", about: "Work out your EPF balance at retirement from your basic pay, with the employer's share, the pension part and yearly raises.",
    fields: [amount("basic", "Basic pay and DA a month (₹)", 40_000, 500_000, 1_000, 5_000), { id: "age", label: "Your age", kind: "number", start: 28, min: 18, max: 57, step: 1 }, amount("have", "PF balance now (₹)", 200_000, 20_000_000, 10_000, 0), { id: "raise", label: "Yearly raise (%)", kind: "percent", start: 6, min: 0, max: 15, step: 0.5 }, { id: "on", label: "PF is paid on", kind: "choice", start: "full", options: [["full", "Full basic pay"], ["ceiling", `Up to ${rupees(EPF.ceiling)}`]] }, rate(EPF.rate, `Declared for ${EPF.period}`, 12)],
    work(g) {
      const years = 58 - g.n("age"), i = g.n("rate") / 1200, rows: Row[] = [];
      let v = g.n("have"), mine = 0, theirs = 0, pension = 0, basic = g.n("basic");
      for (let y = 1; y <= years; y++) {
        const on = g.c("on") === "full" ? basic : Math.min(basic, EPF.ceiling), own = (on * EPF.share) / 100, eps = (Math.min(on, EPF.ceiling) * EPF.pension) / 100, firm = own - eps;
        let earned = 0;
        for (let m = 0; m < 12; m++) { earned += v * i; v += own + firm; }
        v += earned; mine += own * 12; theirs += firm * 12; pension += eps * 12;
        rows.push({ at: `Age ${g.n("age") + y}`, a: g.n("have") + mine + theirs, b: v - g.n("have") - mine - theirs });
        basic *= 1 + g.n("raise") / 100;
      }
      const grown = v - g.n("have") - mine - theirs;
      return { says: `At 58 your PF could be ${money(v)}.`, main: { label: "PF at 58", value: v, unit: "money" }, of: "Every ₹100 at 58", parts: [{ label: g.n("have") ? "You, and what is there" : "You put in", value: mine + g.n("have"), ink: "d1" }, { label: "Your employer", value: theirs, ink: "d4" }, { label: "Interest", value: grown, ink: "d2" }], lines: [line("You put in", rupees(mine)), line("Your employer puts in", rupees(theirs)), line("Interest", rupees(grown)), line("Goes to your pension (EPS)", rupees(pension)), line("PF at 58", rupees(v), true)], years: { a: "Paid in", b: "Interest", inks: ["d1", "d2"], rows }, also: `The pension part is not in this total. It buys a monthly pension from 58, by a formula of its own.` };
    },
    how: [{ q: "How is it worked out?", a: `You and your employer each put in 12% of basic pay and dearness allowance. Of the employer's 12%, 8.33% of pay up to ${rupees(EPF.ceiling)} goes to the pension scheme (EPS) and the rest to your PF. Interest is counted every month and added once a year.` }, { q: "What changed in 2026?", a: `The pay limit for compulsory PF went up from ₹15,000 to ${rupees(EPF.ceiling)} on 17 September 2026. Above it, paying PF on the full amount is a choice between you and your employer.` }, { q: "Is it taxed?", a: "After five years of service it is tax free. Interest on your own contributions above ₹2.5 lakh in a year is taxed." }],
    next: [{ label: "Retirement", href: "/calculators/retirement", why: "Whether this will be enough" }, { label: "Take-home pay", href: "/calculators/take-home-salary", why: "What PF takes from your salary" }, { label: "NPS", href: "/calculators/nps", why: "The other retirement account" }],
  },
  {
    id: "nps", group: "save", name: "NPS calculator", also: "national pension system annuity lump sum retirement", asks: "What pension will NPS give me?", about: "See your NPS savings at 60, how much you can take out and what monthly pension the rest could buy.",
    fields: [amount("monthly", "Each month (₹)", 5_000, 200_000, 500), { id: "age", label: "Your age", kind: "number", start: 30, min: 18, max: 58, step: 1 }, { id: "rate", label: "Assumed return (% a year)", kind: "percent", start: 9, min: 4, max: 14, step: 0.5, hint: "A guess. It depends on how much is in shares" }, { id: "annuity", label: "Share that buys a pension (%)", kind: "percent", start: 40, min: 20, max: 100, step: 5, hint: "At least 20% outside government jobs, 40% in them" }, { id: "pays", label: "The pension pays (% a year)", kind: "percent", start: 6, min: 4, max: 9, step: 0.1 }, amount("have", "In NPS already (₹)", 0, 20_000_000, 10_000, 0)],
    work(g) {
      const n = (60 - g.n("age")) * 12, i = g.n("rate") / 1200, rows: Row[] = [];
      let v = g.n("have"), put = g.n("have");
      for (let m = 1; m <= n; m++) { v = (v + g.n("monthly")) * (1 + i); put += g.n("monthly"); if (m % 12 === 0) rows.push({ at: `Age ${g.n("age") + m / 12}`, a: put, b: v - put }); }
      const kept = (v * g.n("annuity")) / 100, pension = (kept * g.n("pays")) / 1200;
      return { says: `At 60 you could take out ${money(v - kept)} and get ${rupees(pension)} a month.`, main: { label: "Pension a month", value: pension, unit: "money" }, of: "Every ₹100 at 60", parts: [{ label: "You put in", value: put, ink: "d1" }, { label: "Growth", value: v - put, ink: "d2" }], lines: [line("Savings at 60", rupees(v)), line("Taken out at once", rupees(v - kept)), line("Buys the pension", rupees(kept)), line("Pension a month", rupees(pension), true)], years: { a: "You put in", b: "Growth", inks: ["d1", "d2"], rows }, also: `At 6% inflation, ${rupees(pension)} a month at 60 will buy what ${rupees(pension / 1.06 ** (n / 12))} buys today.` };
    },
    how: [{ q: "How much can I take out at 60?", a: "Since December 2025 people outside government jobs may take up to 80% at once and must use at least 20% for a pension. For government employees it is 60% and 40%. Smaller savings can be taken out whole." }, { q: "Is what I take out taxed?", a: "The tax law clearly frees 60% of the savings. Whether the part between 60% and 80% is taxed was not settled in the sources we read, so ask before you rely on it. The pension itself is taxed as income." }, { q: "How is it worked out?", a: "Each month's amount grows at the return you assume until you are 60. The pension is the share you keep in, times the yearly rate an insurer pays, over twelve." }],
    next: [{ label: "Retirement", href: "/calculators/retirement", why: "What you will need a month" }, { label: "EPF", href: "/calculators/epf", why: "Your PF beside it" }, { label: "Income tax", href: "/calculators/income-tax", why: "What NPS saves in each regime" }],
  },
  {
    id: "sukanya-samriddhi", group: "save", name: "Sukanya Samriddhi", also: "ssy girl child daughter scheme", asks: "What will my daughter's account be worth?", about: "Work out a Sukanya Samriddhi account: 15 years of deposits, 21 years of interest, tax free.",
    fields: [amount("yearly", "Each year (₹)", 60_000, 150_000, 500, 250), { id: "age", label: "Her age now", kind: "number", start: 3, min: 0, max: 10, step: 1 }, rate(SAVINGS.sukanya, SAVINGS.period, 12)],
    work(g) {
      const rows: Row[] = [];
      let v = 0, put = 0;
      for (let y = 1; y <= 21; y++) { if (y <= 15) { v += g.n("yearly"); put += g.n("yearly"); } v *= 1 + g.n("rate") / 100; rows.push({ at: `Year ${y}`, a: put, b: v - put }); }
      const at15 = rows[14].a + rows[14].b;
      return { says: `When she is ${g.n("age") + 21} it could be worth ${money(v)}, tax free.`, main: { label: "At the end", value: v, unit: "money" }, ...split(put, v - put), lines: [line("You put in, over 15 years", rupees(put)), line("Interest, tax free", rupees(v - put)), line("After 21 years", rupees(v), true)], years: bars(rows), also: `You stop paying after 15 years, and the last six still add ${money(v - at15)}.` };
    },
    how: [official("Sukanya Samriddhi"), { q: "Who can open one?", a: "A parent or guardian, for a girl under ten. One account for each girl, two in a family, with ₹250 to ₹1.5 lakh a year." }, { q: "When can money come out?", a: "Up to half, for her studies, once she is 18 or has passed class 10. The whole amount after 21 years, or when she marries after 18." }],
    next: [{ label: "Goal", href: "/calculators/goal", why: "What her degree may cost by then" }, { label: "PPF", href: "/calculators/ppf", why: "The same idea, for anyone" }, PRICES],
  },
  {
    id: "senior-citizen-savings", group: "save", name: "Senior citizen savings", also: "scss quarterly income retirement post office", asks: "What income will SCSS pay me?", about: "Work out the quarterly income from the Senior Citizen Savings Scheme at the current government rate.",
    fields: [amount("once", "Deposit (₹)", 1_500_000, 3_000_000, 1_000, 1_000), rate(SAVINGS.senior, SAVINGS.period, 12)],
    work(g) {
      const q = (g.n("once") * g.n("rate")) / 400;
      return { says: `It pays ${rupees(q)} every quarter for five years.`, main: { label: "Every quarter", value: q, unit: "money" }, of: "Every ₹100 you get back", parts: [{ label: "Your deposit", value: g.n("once"), ink: "d1" }, { label: "Interest paid out", value: q * 20, ink: "d2" }], lines: [line("A year", rupees(q * 4)), line("Over five years", rupees(q * 20)), line("Deposit back at the end", rupees(g.n("once"))), line("Every quarter", rupees(q), true)], also: `That is about ${rupees(q / 3)} a month. The rate stays the same for all five years, whatever happens to new accounts.` };
    },
    how: [official("the Senior Citizen Savings Scheme"), { q: "Who can open one?", a: "Anyone aged 60 or more, and some people who retire earlier. Up to ₹30 lakh each. It runs for five years and can be extended by three." }, { q: "Is it taxed?", a: "Yes, the interest is added to your income. In the old regime, people over 60 can take off up to ₹50,000 of interest a year." }],
    next: [{ label: "Monthly income scheme", href: "/calculators/post-office-monthly-income", why: "Paid every month, at a lower rate" }, { label: "SWP", href: "/calculators/swp", why: "Draw from a fund instead" }, PRICES],
  },
  {
    id: "nsc", group: "save", name: "NSC calculator", also: "national savings certificate post office five years", asks: "What will my NSC be worth?", about: "Work out what a National Savings Certificate is worth after five years at the current government rate.",
    fields: [amount("once", "Amount (₹)", 100_000, 10_000_000, 1_000, 1_000), rate(SAVINGS.nsc, SAVINGS.period, 12)],
    work(g) {
      const at = (y: number) => g.n("once") * (1 + g.n("rate") / 100) ** y, end = at(5);
      return { says: `${money(g.n("once"))} becomes ${money(end)} in five years.`, main: { label: "After five years", value: end, unit: "money" }, ...split(g.n("once"), end - g.n("once")), lines: [line("You put in", rupees(g.n("once"))), line("Interest", rupees(end - g.n("once"))), line("After five years", rupees(end), true)], years: bars([1, 2, 3, 4, 5].map((y) => ({ at: `Year ${y}`, a: g.n("once"), b: at(y) - g.n("once") }))), also: `The rate is fixed on the day you buy, and holds for all five years.` };
    },
    how: [official("NSC"), { q: "Is it taxed?", a: "The interest is added to your income each year. In the old regime, what you put in and the interest of the first four years count towards the ₹1.5 lakh deduction." }],
    next: [{ label: "Fixed deposit", href: "/calculators/fixed-deposit", why: "A bank deposit beside it" }, { label: "Kisan Vikas Patra", href: "/calculators/kisan-vikas-patra", why: "The one that doubles" }, PRICES],
  },
  {
    id: "kisan-vikas-patra", group: "save", name: "Kisan Vikas Patra", also: "kvp double money post office", asks: "When does KVP double my money?", about: "See when a Kisan Vikas Patra doubles and what it is worth on the way, at the current government rate.",
    fields: [amount("once", "Amount (₹)", 100_000, 10_000_000, 1_000, 1_000), rate(SAVINGS.kvp, SAVINGS.period, 12)],
    work(g) {
      const m = g.n("rate") === SAVINGS.kvp ? SAVINGS.kvpMonths : Math.ceil((Math.log(2) / Math.log(1 + g.n("rate") / 100)) * 12), p = g.n("once"), end = p * 2;
      return { says: `${money(p)} becomes ${money(end)} in ${span(m)}.`, main: { label: "It doubles in", value: m, unit: "months", less: true }, ...split(p, p), lines: [line("You put in", rupees(p)), line("You get", rupees(end)), line("It doubles in", span(m), true)], years: bars(Array.from({ length: Math.floor(m / 12) }, (_, i) => ({ at: `Year ${i + 1}`, a: p, b: p * 2 ** (((i + 1) * 12) / m) - p }))), also: "It can be cashed after two and a half years, for less than double." };
    },
    how: [official("KVP"), { q: "Is it taxed?", a: "Yes. The interest is added to your income, and there is no deduction for putting money in." }],
    next: [{ label: "NSC", href: "/calculators/nsc", why: "A little more interest, for five years" }, { label: "Lumpsum", href: "/calculators/lumpsum", why: "How fast money doubles at other rates" }, PRICES],
  },
  {
    id: "post-office-monthly-income", group: "save", name: "Post office monthly income", also: "pomis mis monthly income scheme", asks: "What does the monthly income scheme pay?", about: "Work out the monthly income from the Post Office Monthly Income Scheme at the current government rate.",
    fields: [{ id: "who", label: "Account", kind: "choice", start: "single", options: [["single", "Single"], ["joint", "Joint"]] }, amount("once", "Deposit (₹)", 900_000, 1_500_000, 1_000, 1_000), rate(SAVINGS.mis, SAVINGS.period, 12)],
    work(g) {
      const most = g.c("who") === "single" ? 900_000 : 1_500_000;
      if (g.n("once") > most) return error(`A ${g.c("who")} account takes up to ${money(most)}.`);
      const m = (g.n("once") * g.n("rate")) / 1200;
      return { says: `It pays ${rupees(m)} every month for five years.`, main: { label: "Every month", value: m, unit: "money" }, of: "Every ₹100 you get back", parts: [{ label: "Your deposit", value: g.n("once"), ink: "d1" }, { label: "Interest paid out", value: m * 60, ink: "d2" }], lines: [line("A year", rupees(m * 12)), line("Over five years", rupees(m * 60)), line("Deposit back at the end", rupees(g.n("once"))), line("Every month", rupees(m), true)] };
    },
    how: [official("the Monthly Income Scheme"), { q: "What are the limits?", a: "₹9 lakh for one person and ₹15 lakh for a joint account. It runs for five years. The interest is taxed as income." }],
    next: [{ label: "Senior citizen savings", href: "/calculators/senior-citizen-savings", why: "A higher rate, from age 60" }, { label: "SWP", href: "/calculators/swp", why: "A monthly amount from a fund" }, PRICES],
  },
];
