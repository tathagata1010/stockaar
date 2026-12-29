import { error, line, money, pct, rupees, span, times } from "./say";
import { byYear, emi, loanFor, repay } from "./sums";
import type { Answer, Calc, Field } from "./types";

const loan = (start = 5_000_000, label = "Loan (₹)"): Field => ({ id: "loan", label, kind: "money", start, min: 10_000, max: 50_000_000, step: 10_000 });
const rate = (start = 8.5, label = "Interest (% a year)"): Field => ({ id: "rate", label, kind: "percent", start, min: 1, max: 36, step: 0.05 });
const years = (start = 20, label = "Years"): Field => ({ id: "years", label, kind: "years", start, min: 1, max: 30, step: 1 });
const split = (principal: number, interest: number): Pick<Answer, "of" | "parts"> => ({ of: "Every ₹100 you pay back", parts: [{ label: "The loan", value: principal, ink: "d1" }, { label: "Interest", value: interest, ink: "d3" }] });
const table = (months: { interest: number; principal: number }[]): Answer["years"] => { const rows = byYear(months, (m) => [m.principal, m.interest]).map(([a, b], i) => ({ at: `Year ${i + 1}`, a, b })), i = rows.findIndex((r) => r.a > r.b); return { a: "Loan paid off", b: "Interest", inks: ["d1", "d3"], rows, says: i > 0 ? `Until year ${i + 1}, most of what you pay is interest.` : "From the first year, most of what you pay goes to the loan itself." }; };
const sum = (months: { interest: number }[]) => months.reduce((s, m) => s + m.interest, 0);
const EMI = { label: "EMI", href: "/calculators/emi", why: "What a loan costs a month" }, EARLY = { label: "Pay a loan off early", href: "/calculators/loan-prepayment", why: "What a little extra each month saves" };

export const BORROW: Calc[] = [
  {
    id: "emi", group: "borrow", name: "EMI calculator", also: "home loan car loan personal loan education monthly instalment interest", asks: "What will a loan cost a month?", about: "Work out the EMI of a home, car or personal loan, the interest in all, and how each year divides.",
    starts: [{ name: "Home", set: { loan: 5_000_000, rate: 8.5, years: 20 } }, { name: "Car", set: { loan: 800_000, rate: 9.5, years: 5 } }, { name: "Personal", set: { loan: 300_000, rate: 14, years: 3 } }, { name: "Education", set: { loan: 1_500_000, rate: 10.5, years: 10 } }],
    fields: [loan(), rate(), years()],
    work(g) {
      const n = g.n("years") * 12, e = emi(g.n("loan"), g.n("rate"), n), months = repay(g.n("loan"), g.n("rate"), e)!, interest = e * n - g.n("loan"), longer = emi(g.n("loan"), g.n("rate"), n + 60) * (n + 60) - g.n("loan");
      return { says: `${rupees(e)} a month for ${span(n)}.`, main: { label: "EMI", value: e, unit: "money", less: true }, ...split(g.n("loan"), interest), lines: [line("Loan", rupees(g.n("loan"))), line("Interest in all", rupees(interest)), line("You pay back", rupees(e * n)), line("EMI", rupees(e), true)], years: table(months), also: g.n("years") <= 25 ? `Five more years would lower the EMI by ${rupees(e - emi(g.n("loan"), g.n("rate"), n + 60))} and add ${money(longer - interest)} of interest.` : `You pay back ${times((e * n) / g.n("loan"))} what you borrow.` };
    },
    how: [{ q: "How is it worked out?", a: "Loan × r × (1 + r)ⁿ ÷ ((1 + r)ⁿ − 1), where r is a twelfth of the yearly rate and n the number of months. It is the same amount every month, though what it is made of changes." }, { q: "Why is so much of it interest at first?", a: "Interest is charged on what is still owed, and at the start that is nearly everything. As the loan shrinks, more of each EMI goes to the loan itself." }, { q: "Does the rate stay the same?", a: "Most home loans in India follow the Reserve Bank's repo rate, so the EMI or the number of years can change on the way." }],
    next: [EARLY, { label: "How much can I borrow?", href: "/calculators/loan-eligibility", why: "What a bank may lend on your pay" }, { label: "Rent or buy", href: "/calculators/rent-or-buy", why: "Before a home loan" }],
  },
  {
    id: "loan-prepayment", group: "borrow", name: "Pay a loan off early", also: "prepayment part payment home loan extra emi tenure", asks: "What does paying extra save me?", about: "See how many years and how much interest a little extra each month, or once, takes off your loan.",
    fields: [loan(4_000_000, "Still owed (₹)"), rate(), years(18, "Years left"), { id: "month", label: "Extra every month (₹)", kind: "money", start: 5_000, min: 0, max: 500_000, step: 500 }, { id: "year", label: "Extra once a year (₹)", kind: "money", start: 0, min: 0, max: 2_000_000, step: 5_000 }, { id: "once", label: "Extra now, once (₹)", kind: "money", start: 0, min: 0, max: 20_000_000, step: 10_000 }],
    work(g) {
      const n = g.n("years") * 12, e = emi(g.n("loan"), g.n("rate"), n), plain = repay(g.n("loan"), g.n("rate"), e)!, fast = repay(g.n("loan"), g.n("rate"), e, { month: g.n("month"), year: g.n("year"), once: g.n("once") })!, saved = sum(plain) - sum(fast), sooner = plain.length - fast.length;
      if (saved < 1) return error("Enter something extra: monthly, yearly or once.");
      const a = byYear(plain, (m) => [m.left, 0]), left = (months: typeof plain, y: number) => months[Math.min(months.length, (y + 1) * 12) - 1]?.left ?? 0;
      return { says: `You would be free of the loan ${span(sooner)} sooner and save ${money(saved)}.`, main: { label: "Interest saved", value: saved, unit: "money" }, of: "Every ₹100 of interest", parts: [{ label: "You still pay", value: sum(fast), ink: "d3" }, { label: "You save", value: saved, ink: "d2" }], lines: [line("EMI", rupees(e)), line("Without extra", `${span(plain.length)}, ${money(sum(plain))} interest`), line("With extra", `${span(fast.length)}, ${money(sum(fast))} interest`), line("Interest saved", rupees(saved), true)], years: { a: "Owed with extra", b: "Owed without", inks: ["d1", "d3"], rows: a.map((_, y) => ({ at: `Year ${y + 1}`, a: Math.min(left(plain, y), left(fast, y) > 1 && (y + 1) * 12 <= fast.length ? left(fast, y) : 0), b: Math.max(0, left(plain, y) - ((y + 1) * 12 <= fast.length ? left(fast, y) : 0)) })) }, also: `Each ₹100 of extra saves about ₹${Math.round((saved / Math.max(1, fast.length * g.n("month") + Math.floor(fast.length / 12) * g.n("year") + g.n("once"))) * 100)} of interest.` };
    },
    how: [{ q: "How is it worked out?", a: "The EMI stays the same and everything extra goes straight to the loan, month by month. The calculator counts the months until nothing is owed, with and without it." }, { q: "Is there a charge for paying early?", a: "Not on floating-rate loans to individuals, by the Reserve Bank's rules. On a fixed-rate loan, look at your agreement." }, { q: "Pay early or invest?", a: "Paying early earns you the loan's rate for certain. An investment has to earn more than that after tax, and nothing in the market is certain." }],
    next: [{ label: "Switch the loan", href: "/calculators/loan-switch", why: "Whether another bank's rate is worth the fee" }, EMI, { label: "SIP calculator", href: "/tools/sip-calculator", why: "The same extra, invested instead" }],
  },
  {
    id: "loan-eligibility", group: "borrow", name: "How much can I borrow?", also: "home loan eligibility salary affordability foir", asks: "How large a loan can my pay carry?", about: "Work out the loan your monthly pay can carry, after the EMIs you have already.",
    fields: [{ id: "pay", label: "Take-home pay a month (₹)", kind: "money", start: 100_000, min: 10_000, max: 2_000_000, step: 1_000 }, { id: "now", label: "EMIs you pay now (₹)", kind: "money", start: 10_000, min: 0, max: 1_000_000, step: 500 }, { id: "share", label: "Share of pay for EMIs (%)", kind: "percent", start: 45, min: 20, max: 60, step: 5, hint: "Banks often stop at 40% to 55%" }, rate(), years()],
    work(g) {
      const free = (g.n("pay") * g.n("share")) / 100 - g.n("now");
      if (free <= 0) return error("The EMIs you pay now already use up that share of your pay.");
      const n = g.n("years") * 12, l = loanFor(free, g.n("rate"), n), up = loanFor(free, g.n("rate") + 1, n);
      return { says: `Your pay could carry a loan of about ${money(l)}.`, main: { label: "Loan", value: l, unit: "money" }, of: "Every ₹100 of your pay", parts: [{ label: "Left to live on", value: g.n("pay") - g.n("now") - free, ink: "d2" }, { label: "EMIs now", value: g.n("now"), ink: "d4" }, { label: "The new EMI", value: free, ink: "d3" }], lines: [line("Room for a new EMI", rupees(free)), line("Interest over the years", rupees(free * n - l)), line("Loan", rupees(l), true)], also: `If the rate were one point higher, it would be ${money(up)}.` };
    },
    how: [{ q: "How do banks decide?", a: "They look at how much of your pay all EMIs take together, your credit score, your age and job, and for a home at most 75% to 90% of its price. So a bank may offer less than this." }, { q: "How is it worked out?", a: "The share of pay you allow for EMIs, less those you pay now, is the new EMI. The calculator finds the loan that EMI repays in time." }],
    next: [EMI, { label: "Rent or buy", href: "/calculators/rent-or-buy", why: "Which leaves you with more" }, { label: "Emergency fund", href: "/calculators/emergency-fund", why: "What to keep aside before a loan" }],
  },
  {
    id: "rent-or-buy", group: "borrow", name: "Rent or buy", also: "house home flat property rent vs buy", asks: "Rent a home, or buy it?", about: "Compare buying a home on a loan with renting it and investing the difference, over any number of years.",
    fields: [{ id: "price", label: "Price of the home (₹)", kind: "money", start: 8_000_000, min: 500_000, max: 100_000_000, step: 100_000 }, { id: "rent", label: "Rent for the same home (₹ a month)", kind: "money", start: 22_000, min: 1_000, max: 500_000, step: 500 }, years(15, "Years you would stay"), { id: "down", label: "Paid up front (%)", kind: "percent", start: 20, min: 10, max: 100, step: 5 }, rate(8.5, "Loan interest (% a year)"), { id: "rise", label: "Home price rises (% a year)", kind: "percent", start: 5, min: -2, max: 15, step: 0.5 }, { id: "up", label: "Rent rises (% a year)", kind: "percent", start: 6, min: 0, max: 15, step: 0.5 }, { id: "earn", label: "Your savings earn (% a year)", kind: "percent", start: 9, min: 0, max: 18, step: 0.5 }],
    work(g) {
      const p = g.n("price"), down = (p * g.n("down")) / 100, fees = p * 0.07, l = p - down, n = g.n("years") * 12, e = l ? emi(l, g.n("rate"), 240) : 0, i = g.n("earn") / 1200, r = g.n("rate") / 1200, rows: { at: string; a: number; b: number }[] = [];
      let owed = l, home = p, rent = g.n("rent"), renter = down + fees, buyer = 0, even: number | null = null;
      for (let m = 1; m <= n; m++) {
        const pay = m <= 240 ? e : 0, keep = (home * 0.01) / 12, own = pay + keep;
        renter = renter * (1 + i) + Math.max(0, own - rent); buyer = buyer * (1 + i) + Math.max(0, rent - own);
        owed = m <= 240 ? Math.max(0, owed * (1 + r) - pay) : 0; home *= (1 + g.n("rise") / 100) ** (1 / 12);
        const worth = home - owed + buyer;
        if (even === null && worth >= renter) even = m;
        if (m % 12 === 0) { rows.push({ at: `Year ${m / 12}`, a: Math.max(0, worth), b: Math.max(0, renter) }); rent *= 1 + g.n("up") / 100; }
      }
      const worth = home - owed + buyer, gap = worth - renter;
      return { says: `After ${span(n)}, ${gap > 0 ? "buying" : "renting"} leaves you ${money(Math.abs(gap))} ahead.`, main: { label: gap > 0 ? "Buying is ahead by" : "Renting is ahead by", value: Math.abs(gap), unit: "money" }, of: "What each leaves you, side by side", parts: [{ label: "If you buy", value: Math.max(0, worth), ink: "d1" }, { label: "If you rent", value: Math.max(0, renter), ink: "d4" }], lines: [line("EMI", rupees(e)), line("If you buy: home, less what is owed", rupees(worth)), line("If you rent: what you invested", rupees(renter)), line(gap > 0 ? "Buying is ahead by" : "Renting is ahead by", rupees(Math.abs(gap)), true)], years: { a: "If you buy", b: "If you rent", inks: ["d1", "d4"], rows, says: even === null ? "Buying does not catch up in this time." : `Buying catches up after ${span(even)}.` }, also: `A year's rent is ${pct((g.n("rent") * 12 / p) * 100)} of the price. The lower that is, the longer buying takes to pay off.` };
    },
    how: [{ q: "How is it worked out?", a: "Both start with the same money. The buyer pays the deposit, 7% for stamp duty and registration, the EMI of a 20-year loan and 1% of the price a year for upkeep. The renter pays rent and invests whatever that leaves, starting with the deposit." }, { q: "What does it leave out?", a: "Tax savings on a home loan, brokerage, and what no sum can show: that nobody can ask you to leave your own home, and that a tenant can move for a job next month." }],
    next: [EMI, { label: "How much can I borrow?", href: "/calculators/loan-eligibility", why: "What your pay can carry" }, { label: "Goal", href: "/calculators/goal", why: "Save the deposit first" }],
  },
  {
    id: "loan-switch", group: "borrow", name: "Switch the loan", also: "balance transfer refinance home loan lower rate", asks: "Is a lower rate worth moving for?", about: "See what moving a loan to a lower rate saves after the fees, and how soon it pays for itself.",
    fields: [loan(3_500_000, "Still owed (₹)"), years(15, "Years left"), rate(9.2, "Your rate (% a year)"), { id: "to", label: "New rate (% a year)", kind: "percent", start: 8.4, min: 1, max: 36, step: 0.05 }, { id: "fee", label: "Cost of moving (₹)", kind: "money", start: 15_000, min: 0, max: 500_000, step: 500 }],
    work(g) {
      const n = g.n("years") * 12, a = emi(g.n("loan"), g.n("rate"), n), b = emi(g.n("loan"), g.n("to"), n), saved = (a - b) * n - g.n("fee");
      if (b >= a) return error("The new rate has to be lower than yours.");
      const back = Math.ceil(g.n("fee") / (a - b)), keep = repay(g.n("loan"), g.n("to"), a);
      return { says: saved > 0 ? `Moving saves ${money(saved)}, fees taken off.` : `The fees cost ${money(-saved)} more than moving saves.`, main: { label: "Saved", value: saved, unit: "money" }, of: "Every ₹100 of interest you face now", parts: [{ label: "Interest at the new rate", value: b * n - g.n("loan"), ink: "d3" }, { label: "Cost of moving", value: g.n("fee"), ink: "d4" }, { label: "Saved", value: Math.max(0, saved), ink: "d2" }], lines: [line("EMI now", rupees(a)), line("EMI after moving", rupees(b)), line("Pays for itself in", span(back)), line(saved > 0 ? "Saved" : "Lost", rupees(Math.abs(saved)), true)], ...(keep && { also: `Keep paying today's EMI after moving and the loan ends ${span(n - keep.length)} sooner.` }) };
    },
    how: [{ q: "What does moving cost?", a: "Usually a processing fee, a legal and valuation charge and stamp duty on the new mortgage. Ask your present bank first: many lower the rate for a small fee." }, { q: "How is it worked out?", a: "The same loan and the same years at both rates. The difference in EMIs over the whole time, less the cost of moving." }],
    next: [EARLY, EMI, { label: "How much can I borrow?", href: "/calculators/loan-eligibility", why: "At the new rate" }],
  },
  {
    id: "flat-rate", group: "borrow", name: "Flat rate to real rate", also: "flat vs reducing balance interest car loan gold loan", asks: "What is a flat rate really?", about: "Turn a flat interest rate into the real yearly rate you pay, so you can compare it with a bank's.",
    fields: [loan(500_000), { id: "rate", label: "Flat rate (% a year)", kind: "percent", start: 8, min: 0.5, max: 30, step: 0.25 }, years(4)],
    work(g) {
      const n = g.n("years") * 12, interest = (g.n("loan") * g.n("rate") * g.n("years")) / 100, e = (g.n("loan") + interest) / n;
      let lo = 0, hi = 200;
      for (let k = 0; k < 100; k++) { const mid = (lo + hi) / 2; if (emi(g.n("loan"), mid, n) > e) hi = mid; else lo = mid; }
      const fair = emi(g.n("loan"), g.n("rate"), n);
      return { says: `A flat ${pct(g.n("rate"), 2)} is really ${pct(lo)} a year.`, main: { label: "Real rate", value: lo, unit: "percent", less: true }, ...split(g.n("loan"), interest), lines: [line("EMI", rupees(e)), line("Interest in all", rupees(interest)), line(`EMI if ${pct(g.n("rate"), 2)} were the real rate`, rupees(fair)), line("Real rate", pct(lo, 2), true)], also: `The flat way costs ${money((e - fair) * n)} more than the same rate counted on what you still owe.` };
    },
    how: [{ q: "What is a flat rate?", a: "Interest counted on the whole loan for the whole time, though you pay it back month by month. A normal loan charges interest only on what is still owed." }, { q: "Where is it used?", a: "By some car, two-wheeler and small personal lenders. The real rate has to be stated as the annual percentage rate (APR) in the key facts statement they give you." }],
    next: [EMI, { label: "Credit card dues", href: "/calculators/credit-card", why: "The dearest loan of all" }, EARLY],
  },
  {
    id: "credit-card", group: "borrow", name: "Credit card dues", also: "minimum due interest payoff debt", asks: "What if I pay only the minimum?", about: "See how long a credit card balance takes to clear when you pay only the minimum, and what it costs.",
    fields: [{ id: "owed", label: "You owe (₹)", kind: "money", start: 100_000, min: 1_000, max: 2_000_000, step: 1_000 }, { id: "rate", label: "Interest a month (%)", kind: "percent", start: 3.5, min: 1, max: 4, step: 0.05 }, { id: "min", label: "Minimum due (%)", kind: "percent", start: 5, min: 2, max: 20, step: 1 }, { id: "pay", label: "You could pay instead (₹ a month)", kind: "money", start: 10_000, min: 500, max: 500_000, step: 500 }],
    work(g) {
      const i = (g.n("rate") / 100) * 1.18, run = (pay: (left: number) => number) => { let left = g.n("owed"), paid = 0, m = 0; while (left > 1 && m < 1200) { left *= 1 + i; const p = Math.min(left, pay(left)); left -= p; paid += p; m++; } return left > 1 ? null : { paid, m }; };
      const slow = run((l) => Math.max(200, (l * g.n("min")) / 100)), fast = run(() => g.n("pay"));
      if (!slow) return error("At this rate the minimum does not even cover the interest, so the balance never ends.");
      const cost = slow.paid - g.n("owed");
      return { says: `Paying only the minimum takes ${span(slow.m)} and costs ${money(cost)} in interest.`, main: { label: "Interest", value: cost, unit: "money", less: true }, of: "Every ₹100 you pay", parts: [{ label: "What you owed", value: g.n("owed"), ink: "d1" }, { label: "Interest", value: cost, ink: "d3" }], lines: [line("A year, that is", pct(((1 + i) ** 12 - 1) * 100, 0)), line("With the minimum", `${span(slow.m)}, ${rupees(cost)}`), ...(fast ? [line(`With ${rupees(g.n("pay"))} a month`, `${span(fast.m)}, ${rupees(fast.paid - g.n("owed"))}`)] : []), line("Interest on the minimum", rupees(cost), true)], also: fast ? `Paying ${rupees(g.n("pay"))} a month instead saves ${money(cost - (fast.paid - g.n("owed")))}.` : `${rupees(g.n("pay"))} a month does not cover the interest, so the balance would keep growing.` };
    },
    how: [{ q: "How is it worked out?", a: "Interest is added every month with 18% GST on it, then the payment is taken off. The minimum is a share of what is owed, so it shrinks as the balance does, and that is why it takes so long." }, { q: "When is there no interest?", a: "When the whole bill is paid by its due date. Pay less than that and most cards charge interest on every purchase from the day it was made." }],
    next: [{ label: "Flat rate to real rate", href: "/calculators/flat-rate", why: "What a personal loan really costs" }, EMI, { label: "Emergency fund", href: "/calculators/emergency-fund", why: "So the card is not needed" }],
  },
];
