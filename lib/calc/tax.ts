import { CESS, EPF, GRATUITY_MOST, HRA_HALF, STANDARD, TAX_YEAR } from "./rates";
import { error, line, money, pct, rupees } from "./say";
import { incomeTax, type Age } from "./sums";
import { equityGainsTax } from "@/lib/calculators";
import type { Calc, Field } from "./types";

const TAX = { label: "Income tax", href: "/calculators/income-tax", why: "The old and the new regime side by side" }, PAY = { label: "Take-home pay", href: "/calculators/take-home-salary", why: "What reaches your bank" };
const cash = (id: string, label: string, start: number, max: number, step = 5_000, hint?: string): Field => ({ id, label, kind: "money", start, min: 0, max, step, ...(hint && { hint }) });

export const TAXES: Calc[] = [
  {
    id: "income-tax", group: "tax", name: "Income tax calculator", also: "old vs new regime slab 2026-27 tax saving 80c", asks: "How much income tax, and which regime?", about: `Work out your income tax for ${TAX_YEAR} in the new and the old regime, and see which one leaves you more.`,
    fields: [cash("income", "Income in the year (₹)", 1_800_000, 100_000_000, 10_000, "Before any deduction, without capital gains"), { id: "job", label: "From", kind: "choice", start: "salary", options: [["salary", "Salary or pension"], ["other", "Business or other"]] }, { id: "age", label: "Age", kind: "choice", start: "under60", options: [["under60", "Under 60"], ["60to79", "60 to 79"], ["80plus", "80 or more"]] }, cash("save", "PF, ELSS, insurance, school fees (₹)", 150_000, 150_000, 5_000, "Counts only in the old regime, up to ₹1.5 lakh"), cash("health", "Health insurance (₹)", 25_000, 100_000, 1_000), cash("home", "Home loan interest (₹)", 0, 200_000, 5_000, "On a home you live in, up to ₹2 lakh"), cash("rent", "HRA you can claim (₹)", 0, 3_000_000, 5_000), cash("nps", "Extra NPS and other deductions (₹)", 0, 1_000_000, 5_000)],
    work(g) {
      const income = g.n("income"), salaried = g.c("job") === "salary", off = g.n("save") + g.n("health") + g.n("home") + g.n("rent") + g.n("nps"), a = incomeTax(income, "new", { salaried }), b = incomeTax(income, "old", { salaried, age: g.c("age") as Age, deductions: off });
      if (!income) return error("Enter your income for the year.");
      const best = a.total <= b.total ? a : b, name = best === a ? "new" : "old", gap = Math.abs(a.total - b.total);
      // How much would have to be claimed for the old regime to match.
      let lo = 0, hi = income;
      for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; if (incomeTax(income, "old", { salaried, age: g.c("age") as Age, deductions: mid }).total > a.total) lo = mid; else hi = mid; }
      const extra = best.surcharge + best.cess;
      return {
        says: gap < 1 ? (best.total < 1 ? "You pay no income tax in either regime." : `Both regimes cost ${rupees(best.total)}.`) : `The ${name} regime costs ${rupees(best.total)}, ${money(gap)} less than the ${name === "new" ? "old" : "new"} one.`,
        main: { label: "Tax", value: best.total, unit: "money", less: true }, of: "Every ₹100 you earn", parts: [{ label: "You keep", value: income - best.total, ink: "d1" }, { label: "Income tax", value: best.total, ink: "d3" }],
        lines: [line("New regime", rupees(a.total)), line("Old regime", rupees(b.total)), line("Taxed in the new regime", rupees(a.taxable)), line("Taxed in the old regime", rupees(b.taxable)), ...(extra > 0 ? [line(best.surcharge ? "Surcharge and cess in it" : "Cess in it", rupees(extra))] : []), line(`Tax, ${name} regime`, rupees(best.total), true)],
        also: a.total < 1 ? `Every ₹100 of income costs nothing in tax up to ${money(1_200_000 + (salaried ? STANDARD.new : 0))} in the new regime.` : name === "new" ? `The old regime would win only with deductions of more than ${money(lo)}. You have ${money(off)}.` : `Your deductions of ${money(off)} are what makes the old regime cheaper. Below ${money(lo)} the new one wins.`,
      };
    },
    how: [{ q: `What are the rates for ${TAX_YEAR}?`, a: "New regime: nothing up to ₹4 lakh, then 5%, 10%, 15%, 20% and 25% on each further ₹4 lakh, and 30% above ₹24 lakh. Taxable income up to ₹12 lakh pays nothing after the rebate. Old regime, under 60: nothing up to ₹2.5 lakh, 5% to ₹5 lakh, 20% to ₹10 lakh and 30% above. The Budget of February 2026 left both unchanged." }, { q: "What is taken off first?", a: `From a salary or pension, ${rupees(STANDARD.new)} in the new regime and ${rupees(STANDARD.old)} in the old. The old regime also takes off what you enter under deductions; the new one does not.` }, { q: "What is added?", a: `${CESS}% cess on the tax. Above ₹50 lakh there is a surcharge of 10%, above ₹1 crore 15% and above ₹2 crore 25%. The old regime goes to 37% above ₹5 crore.` }, { q: "What does it leave out?", a: "Capital gains, which have rates of their own, your employer's NPS contribution, and special cases. It is an estimate and not tax advice." }],
    next: [PAY, { label: "HRA", href: "/calculators/hra", why: "How much of your rent counts" }, { label: "Capital gains tax", href: "/tools/capital-gains-tax-calculator", why: "On shares and funds you sold" }],
  },
  {
    id: "take-home-salary", group: "tax", name: "Take-home pay", also: "ctc to in hand salary calculator", asks: "What will I get in hand?", about: "Turn a CTC into the amount that reaches your bank each month, after PF, gratuity and tax.",
    fields: [cash("ctc", "CTC a year (₹)", 1_500_000, 50_000_000, 10_000), { id: "basic", label: "Basic pay (% of CTC)", kind: "percent", start: 50, min: 30, max: 70, step: 5, hint: "The labour codes count at least half as wages" }, { id: "pf", label: "PF is paid on", kind: "choice", start: "ceiling", options: [["ceiling", `Up to ${rupees(EPF.ceiling)}`], ["full", "Full basic pay"]] }, { id: "gratuity", label: "Gratuity is part of CTC", kind: "choice", start: "yes", options: [["yes", "Yes"], ["no", "No"]] }, cash("other", "Variable pay in it (₹ a year)", 0, 20_000_000, 10_000, "Not paid monthly"), cash("pt", "Professional tax (₹ a year)", 2_400, 2_500, 100, "None in some states")],
    work(g) {
      const basic = (g.n("ctc") * g.n("basic")) / 100, pf = Math.min(basic / 12, g.c("pf") === "full" ? Infinity : EPF.ceiling) * 12 * (EPF.share / 100), grat = g.c("gratuity") === "yes" ? (basic * 15) / 26 / 12 : 0, gross = g.n("ctc") - pf - grat;
      if (g.n("other") >= gross) return error("Variable pay is larger than what is left of the CTC.");
      const tax = incomeTax(gross, "new").total, year = gross - pf - tax - g.n("pt") - g.n("other"), later = pf * 2 + grat;
      return { says: `About ${rupees(year / 12)} a month reaches your bank.`, main: { label: "In hand a month", value: year / 12, unit: "money" }, of: "Every ₹100 of CTC", parts: [{ label: "In hand", value: year, ink: "d1" }, { label: "PF and gratuity, for later", value: later, ink: "d2" }, { label: "Tax", value: tax + g.n("pt"), ink: "d3" }, ...(g.n("other") ? [{ label: "Variable pay", value: g.n("other"), ink: "d4" as const }] : [])], lines: [line("Gross pay a year", rupees(gross)), line("Your PF, and your employer's", `${rupees(pf)} each`), line("Income tax, new regime", rupees(tax)), line("In hand a month", rupees(year / 12), true)], also: `${money(later)} a year is still yours. It goes into PF and gratuity instead of your bank.` };
    },
    how: [{ q: "How is it worked out?", a: `Your employer's PF and gratuity come out of the CTC first. What is left is your gross pay. Your own PF, professional tax and income tax in the new regime are taken off that. Tax counts the variable pay too, as if it were paid in full.` }, { q: "Which PF applies to me?", a: `PF is compulsory on pay up to ${rupees(EPF.ceiling)} a month since 17 September 2026. Many employers pay it on the full basic pay instead. Your offer letter says which.` }],
    next: [TAX, { label: "EPF", href: "/calculators/epf", why: "What that PF becomes by 58" }, { label: "Budget", href: "/calculators/budget", why: "Divide what reaches your bank" }],
  },
  {
    id: "hra", group: "tax", name: "HRA calculator", also: "house rent allowance exemption rent old regime", asks: "How much of my HRA is tax free?", about: `Work out the tax-free part of your house rent allowance, with the list of cities that counts from April 2026.`,
    fields: [cash("basic", "Basic pay and DA a month (₹)", 60_000, 2_000_000, 1_000), cash("hra", "HRA you get a month (₹)", 30_000, 1_000_000, 500), cash("rent", "Rent you pay a month (₹)", 28_000, 1_000_000, 500), { id: "city", label: "You live in", kind: "choice", start: "half", options: [["half", "One of eight large cities"], ["rest", "Anywhere else"]], hint: HRA_HALF }],
    work(g) {
      const three = [["HRA you get", g.n("hra")], ["Rent, less 10% of basic pay", Math.max(0, g.n("rent") - g.n("basic") * 0.1)], [g.c("city") === "half" ? "Half of basic pay" : "40% of basic pay", g.n("basic") * (g.c("city") === "half" ? 0.5 : 0.4)]] as const, free = Math.min(...three.map((t) => t[1])), which = three.find((t) => t[1] === free)!;
      if (!g.n("hra")) return error("Enter the HRA you get.");
      return { says: free > 0 ? `${rupees(free)} a month of your HRA is tax free.` : "None of your HRA is tax free, because the rent is less than a tenth of your basic pay.", main: { label: "Tax free a year", value: free * 12, unit: "money" }, of: "Every ₹100 of HRA", parts: [{ label: "Tax free", value: free, ink: "d2" }, { label: "Taxed", value: g.n("hra") - free, ink: "d3" }], lines: [...three.map(([l, v]) => line(l, rupees(v))), line("Tax free a year", rupees(free * 12), true)], also: `The smallest of the three counts, and for you that is: ${which[0].toLowerCase().replace("hra", "HRA")}.` };
    },
    how: [{ q: "How is it worked out?", a: "The tax-free part is the smallest of three amounts: the HRA you get, the rent you pay less a tenth of basic pay, and half of basic pay in the large cities or 40% elsewhere." }, { q: "Which cities count as large?", a: `${HRA_HALF.replace(" or ", " and ")}. The last four were added by the Income-tax Rules, 2026, from 1 April 2026. For the year before that, only Mumbai, Delhi, Kolkata and Chennai count.` }, { q: "Does it work in the new regime?", a: "No. In the new regime all of the HRA is taxed." }],
    next: [TAX, PAY, { label: "Rent or buy", href: "/calculators/rent-or-buy", why: "Whether to go on paying it" }],
  },
  {
    id: "gratuity", group: "tax", name: "Gratuity calculator", also: "leaving job retirement 15/26 years of service", asks: "How much gratuity will I get?", about: "Work out the gratuity due when you leave a job, and how much of it is tax free.",
    fields: [cash("pay", "Last basic pay and DA a month (₹)", 60_000, 2_000_000, 1_000), { id: "years", label: "Years worked", kind: "years", start: 8, min: 0, max: 45, step: 1 }, { id: "months", label: "And months", kind: "months", start: 0, min: 0, max: 11, step: 1 }, { id: "kind", label: "Your job", kind: "choice", start: "permanent", options: [["permanent", "Permanent"], ["fixed", "Fixed term"]] }],
    work(g) {
      const total = g.n("years") + g.n("months") / 12, need = g.c("kind") === "fixed" ? 1 : 5;
      if (total < need) return error(`Gratuity starts after ${need === 1 ? "one year" : "five years"} in this kind of job.`);
      const counted = g.c("kind") === "fixed" ? total : g.n("years") + (g.n("months") > 6 ? 1 : 0), due = (g.n("pay") * 15 * counted) / 26, paid = Math.min(due, GRATUITY_MOST);
      return { says: `You would get about ${money(paid)}.`, main: { label: "Gratuity", value: paid, unit: "money" }, lines: [line("Years that count", counted.toLocaleString("en-IN", { maximumFractionDigits: 1 })), line("Tax free, up to", rupees(GRATUITY_MOST)), line("Gratuity", rupees(paid), true)], ...(due > GRATUITY_MOST && { also: `By the formula it is ${money(due)}. The law sets a limit of ${money(GRATUITY_MOST)}; an employer may pay more, and that part is taxed.` }), ...(due <= GRATUITY_MOST && { also: `Each further year adds ${rupees((g.n("pay") * 15) / 26)}, at today's pay.` }) };
    },
    how: [{ q: "How is it worked out?", a: "Last monthly wage × 15 ÷ 26 × years worked. More than six months counts as a whole year." }, { q: "What did the labour codes change?", a: "Since 21 November 2025, fixed-term employees get it after one year, in proportion. And wages have to be at least half of all pay, so for many people the amount it is counted on went up. Your employer can tell you the wage it uses." }],
    next: [{ label: "EPF", href: "/calculators/epf", why: "The other sum you leave with" }, TAX, { label: "Retirement", href: "/calculators/retirement", why: "Whether it all adds up" }],
  },
  {
    id: "capital-gains-tax", group: "tax", name: "Capital gains tax", href: "/tools/capital-gains-tax-calculator", also: "stcg ltcg shares equity funds sold tax", asks: "What tax on shares I sold?", about: "Estimate short-term and long-term capital gains tax on listed Indian shares and equity funds. Free, no login.",
    fields: [cash("buy", "Buy price (₹ per share)", 400, 200_000, 1), cash("sell", "Sell price (₹ per share)", 700, 200_000, 1), { id: "q", label: "Quantity", kind: "number", start: 500, min: 1, max: 100_000, step: 1 }, { id: "bought", label: "Buy date", kind: "date", start: "2025-01-15" }, { id: "sold", label: "Sell date", kind: "date", start: "2026-08-20" }, cash("fees", "Brokerage and charges, not STT (₹)", 0, 500_000, 10), cash("used", "Yearly exemption used already (₹)", 0, 125_000, 1_000)],
    work(g) {
      const r = equityGainsTax({ buyPrice: g.n("buy"), sellPrice: g.n("sell"), quantity: g.n("q"), buyDate: g.c("bought"), sellDate: g.c("sold"), charges: g.n("fees"), exemptionUsed: g.n("used") });
      if (!r.ok) return error(r.error);
      const short = r.term === "short", wait = short && r.gain > 0 ? r.total - Math.max(0, r.gain - Math.max(0, 125_000 - g.n("used"))) * 0.125 * 1.04 : 0;
      return { says: r.gain <= 0 ? `A loss of ${money(-r.gain)}, so there is no tax.` : r.total < 1 ? `A gain of ${money(r.gain)}, all of it inside the yearly exemption.` : `${money(r.total)} of tax on a gain of ${money(r.gain)}.`, main: { label: "Estimated tax", value: r.total, unit: "money", less: true }, ...(r.gain > 0 && { of: "Every ₹100 of gain", parts: [{ label: "You keep", value: r.gain - r.total, ink: "d2" as const }, { label: "Tax", value: r.total, ink: "d3" as const }] }), lines: [line("Held for", short ? "A year or less: short term" : "More than a year: long term"), line("Gain", rupees(r.gain)), ...(short ? [] : [line("Tax free", rupees(r.exempt))]), line("Taxed", `${rupees(r.taxable)} at ${short ? "20%" : "12.5%"}`), line("Cess", rupees(r.cess)), line("Estimated tax", rupees(r.total), true)], ...(wait > 1 && { also: `Held for more than a year, the same gain would cost ${money(wait)} less in tax.` }), ...(r.gain < 0 && { also: "A loss can be set against other capital gains, this year or in the next eight, if you file your return in time." }) };
    },
    how: [{ q: "What are the rates?", a: "Held for a year or less: 20%. Held for longer: 12.5%, after the first ₹1.25 lakh of long-term gains in a year, which are free. 4% cess is added. The same rates apply to equity mutual funds." }, { q: "What about other funds?", a: "Debt funds bought since April 2023 are taxed at your slab, however long you hold them. Gold and silver ETFs pay 12.5% after a year, and funds that hold gold or foreign shares after two years; before that, your slab." }, { q: "What does it leave out?", a: "Surcharge on high incomes, losses you set off, shares bought before 1 February 2018, which have a rule of their own, and the adjustment residents can make when other income is below the basic exemption. It assumes securities transaction tax was paid. Confirm your figures with a chartered accountant." }],
    read: { label: "The full guide to tax on shares", href: "/learn/tax-on-stock-gains-india" },
    next: [TAX, { label: "Your portfolio", href: "/tools/portfolio", why: "Which of your holdings are past one year" }, { label: "Trading charges", href: "/calculators/trading-charges", why: "What else a sale costs" }],
  },
  {
    id: "gst", group: "tax", name: "GST calculator", also: "add remove gst inclusive exclusive 5 18 40", asks: "What is the price with GST, or without?", about: "Add GST to a price or take it out of one, at 5%, 18%, 40% or any rate.",
    fields: [cash("price", "Price (₹)", 10_000, 100_000_000, 100), { id: "way", label: "The price is", kind: "choice", start: "add", options: [["add", "Without GST"], ["take", "With GST"]] }, { id: "rate", label: "GST rate", kind: "choice", start: "18", options: [["5", "5%"], ["18", "18%"], ["40", "40%"], ["3", "3% gold"]] }],
    work(g) {
      const r = Number(g.c("rate")) / 100, base = g.c("way") === "add" ? g.n("price") : g.n("price") / (1 + r), tax = base * r;
      if (!g.n("price")) return error("Enter a price.");
      return { says: g.c("way") === "add" ? `With GST it costs ${rupees(base + tax)}.` : `Without GST it is ${rupees(base)}.`, main: { label: "GST", value: tax, unit: "money", less: true }, of: "Every ₹100 you pay", parts: [{ label: "The price", value: base, ink: "d1" }, { label: "GST", value: tax, ink: "d3" }], lines: [line("Without GST", rupees(base)), line("CGST and SGST", `${rupees(tax / 2)} each`), line("GST", rupees(tax)), line("With GST", rupees(base + tax), true)], also: `Of the full price, ${pct((tax / (base + tax)) * 100)} is tax. That is less than ${g.c("rate")}% because the rate is counted on the price before tax.` };
    },
    how: [{ q: "Which rates are there?", a: "Since 22 September 2025 most things are at 5% or 18%, with 40% on luxury goods and tobacco, and nothing on many basic foods. Gold and silver stay at 3%. The CBIC website lists the rate of each item." }, { q: "CGST, SGST or IGST?", a: "Within one state the tax is split in half between the centre and the state. Between states it is one IGST of the same size." }],
    next: [TAX, { label: "Inflation", href: "/calculators/inflation", why: "What the price becomes later" }, PAY],
  },
];
