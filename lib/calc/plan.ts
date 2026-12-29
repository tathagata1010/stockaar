import { error, line, money, pct, rupees, span, times } from "./say";
import { monthWhen } from "./sums";
import type { Calc, Field } from "./types";

const cash = (id: string, label: string, start: number, max: number, step = 1_000, hint?: string): Field => ({ id, label, kind: "money", start, min: 0, max, step, ...(hint && { hint }) });
const rate = (id: string, label: string, start: number, min = 0, max = 18, hint?: string): Field => ({ id, label, kind: "percent", start, min, max, step: 0.5, ...(hint && { hint }) });
const age = (id: string, label: string, start: number, min = 18, max = 100): Field => ({ id, label, kind: "number", start, min, max, step: 1 });
const FUNDS = { label: "Mutual funds", href: "/funds", why: "What real funds have returned" }, RETIRE = { label: "Retirement", href: "/calculators/retirement", why: "How much is enough" }, SWP = { label: "SWP", href: "/calculators/swp", why: "How long savings last once you draw" };

export const PLAN: Calc[] = [
  {
    id: "retirement", group: "plan", name: "Retirement calculator", also: "corpus pension how much enough", asks: "How much do I need to stop working?", about: "Work out the savings you need at retirement, with rising prices allowed for, and the monthly amount that gets you there.",
    fields: [cash("spend", "You spend a month today (₹)", 50_000, 2_000_000), age("now", "Your age", 32, 18, 70), age("stop", "You stop working at", 60, 35, 75), age("until", "Plan until age", 88, 60, 105), rate("inflation", "Prices rise by (% a year)", 6, 2, 12), rate("before", "Savings earn until then (% a year)", 11, 3), rate("after", "And after that (% a year)", 7.5, 2, 14), cash("have", "Saved already (₹)", 1_000_000, 100_000_000, 10_000)],
    work(g) {
      const wait = g.n("stop") - g.n("now"), live = g.n("until") - g.n("stop");
      if (wait < 1) return error("The age you stop at has to be above your age now.");
      if (live < 1) return error("Plan until an age after you stop working.");
      const then = g.n("spend") * (1 + g.n("inflation") / 100) ** wait, i = g.n("after") / 1200, inc = (y: number) => (1 + g.n("inflation") / 100) ** y;
      let need = 0;
      for (let m = 0; m < live * 12; m++) need += (then * inc(Math.floor(m / 12))) / (1 + i) ** m;
      const j = g.n("before") / 1200, n = wait * 12, have = g.n("have") * (1 + j) ** n, one = j ? (((1 + j) ** n - 1) / j) * (1 + j) : n, month = Math.max(0, (need - have) / one);
      const rows: { at: string; a: number; b: number }[] = [];
      let v = g.n("have");
      for (let y = 1; y <= wait; y++) { for (let m = 0; m < 12; m++) v = (v + month) * (1 + j); rows.push({ at: `Age ${g.n("now") + y}`, a: v, b: 0 }); }
      for (let y = 0; y < live; y++) { for (let m = 0; m < 12; m++) v = Math.max(0, v - then * inc(y)) * (1 + i); rows.push({ at: `Age ${g.n("stop") + y + 1}`, a: Math.max(0, v), b: 0 }); }
      return { says: `You need about ${money(need)} at ${g.n("stop")}. ${month ? `${rupees(month)} a month gets you there.` : "What you have could already grow to it."}`, main: { label: "A month from now", value: month, unit: "money", less: true }, of: "Every ₹100 you need", parts: [{ label: "From what you have", value: Math.min(have, need), ink: "d1" }, { label: "From saving monthly", value: Math.max(0, need - have), ink: "d2" }], lines: [line(`${rupees(g.n("spend"))} a month will be`, rupees(then)), line(`Needed at ${g.n("stop")}`, rupees(need)), line("What you have could become", rupees(have)), line("A month from now", rupees(month), true)], years: { a: "Your savings", b: "", inks: ["d1", "d2"], rows, says: `They grow until ${g.n("stop")} and last until ${g.n("until")}.` }, also: `The amount is ${times(need / (then * 12))} a year's spending on the day you stop.` };
    },
    how: [{ q: "How is it worked out?", a: "Your monthly spending is raised by inflation until the day you stop, and every year after. The savings you need are what it takes to pay all of it, while the rest goes on earning. The monthly amount grows to that by the day you stop." }, { q: "What makes the largest difference?", a: "The gap between what savings earn and how fast prices rise. Try one point less on the first and one more on the second to see how it holds up." }, { q: "What does it leave out?", a: "Tax, a pension you will get, and large bills for health. A steady return is assumed, and markets are never steady." }],
    next: [SWP, { label: "EPF", href: "/calculators/epf", why: "How much of it your PF covers" }, FUNDS],
  },
  {
    id: "financial-independence", group: "plan", name: "Financial independence (FIRE)", also: "fire early retirement freedom 25x", asks: "When could I live off my savings?", about: "Find the year your savings could pay for your life, from what you spend, save and own today.",
    fields: [cash("spend", "You spend a month (₹)", 50_000, 2_000_000), cash("save", "You save a month (₹)", 40_000, 2_000_000), cash("have", "Saved already (₹)", 1_500_000, 200_000_000, 10_000), rate("earn", "Savings earn (% a year)", 11, 3), rate("inflation", "Prices rise by (% a year)", 6, 0, 12), { id: "draw", label: "You draw a year (%)", kind: "percent", start: 3.5, min: 2, max: 6, step: 0.25, hint: "3.5% means 29 years of spending saved up" }],
    work(g) {
      const real = (1 + g.n("earn") / 100) / (1 + g.n("inflation") / 100) - 1, i = (1 + real) ** (1 / 12) - 1, goal = (g.n("spend") * 12) / (g.n("draw") / 100), run = (save: number) => { let v = g.n("have"); return monthWhen((m) => { if (m) v = v * (1 + i) + save; return v >= goal; }); }, m = run(g.n("save"));
      if (m === null) return error("At this pace it does not happen within a hundred years. Save more, or spend less.");
      const cut = g.n("spend") * 0.1, less = (() => { let v = g.n("have"); const to = goal * 0.9; return monthWhen((x) => { if (x) v = v * (1 + i) + g.n("save") + cut; return v >= to; }); })();
      const rows: { at: string; a: number; b: number }[] = [];
      let v = g.n("have");
      for (let x = 1; x <= Math.min(m, 600); x++) { v = v * (1 + i) + g.n("save"); if (x % 12 === 0) rows.push({ at: `Year ${x / 12}`, a: Math.min(v, goal), b: Math.max(0, goal - v) }); }
      return { says: m ? `You could be there in ${span(m)}.` : "You are there already.", main: { label: "Time to go", value: m, unit: "months", less: true }, of: "Every ₹100 you need", parts: [{ label: "You have", value: Math.min(g.n("have"), goal), ink: "d1" }, { label: "Still to go", value: Math.max(0, goal - g.n("have")), ink: "soft" }], lines: [line("Needed, in today's money", rupees(goal)), line("You have", pct((g.n("have") / goal) * 100, 0)), line("You save of your income", pct((g.n("save") / (g.n("save") + g.n("spend"))) * 100, 0)), line("Time to go", span(m), true)], ...(rows.length > 1 && { years: { a: "Saved", b: "To go", inks: ["d1", "soft"], rows, says: "In today's money." } }), ...(less !== null && less < m && { also: `Spending a tenth less and saving it would bring that forward by ${span(m - less)}, because you also need less.` }) };
    },
    how: [{ q: "How is it worked out?", a: "The goal is a year's spending divided by the share you would draw each year. Everything is in today's money: savings grow by what they earn above rising prices." }, { q: "Why 3.5%?", a: "Studies of the United States found that 4% a year lasted 30 years in nearly every period. Prices rise faster in India and an early retirement is longer, so many people here plan with 3% to 3.5%. It is a rule of thumb and not a promise." }],
    next: [RETIRE, SWP, { label: "Budget", href: "/calculators/budget", why: "Where the saving could come from" }],
  },
  {
    id: "emergency-fund", group: "plan", name: "Emergency fund", also: "rainy day job loss savings months", asks: "How much to keep for a bad month?", about: "Work out how many months of bills to keep aside, and how long it takes to get there.",
    fields: [cash("bills", "Bills you cannot skip a month (₹)", 35_000, 1_000_000, 500, "Rent, food, school, EMIs, insurance"), { id: "months", label: "Months to cover", kind: "months", start: 6, min: 1, max: 24, step: 1 }, cash("have", "Kept aside already (₹)", 60_000, 10_000_000, 1_000), cash("save", "You can add a month (₹)", 10_000, 500_000, 500)],
    work(g) {
      const goal = g.n("bills") * g.n("months"), left = Math.max(0, goal - g.n("have")), m = g.n("save") ? Math.ceil(left / g.n("save")) : null;
      if (!goal) return error("Enter the bills you cannot skip.");
      return { says: left ? `Keep ${money(goal)} aside. You are ${money(left)} short.` : `You have enough for ${span(g.n("have") / g.n("bills"))}.`, main: { label: "Still to save", value: left, unit: "money", less: true }, of: "Every ₹100 you need", parts: [{ label: "You have", value: Math.min(goal, g.n("have")), ink: "d2" }, { label: "Still to save", value: left, ink: "soft" }], lines: [line("Your goal", rupees(goal)), line("Lasts now", span(g.n("have") / g.n("bills"))), ...(m && left ? [line("You get there in", span(m))] : []), line("Still to save", rupees(left), true)], also: "Keep it where you can reach it in a day: a savings account, a deposit you can break, or a liquid fund." };
    },
    how: [{ q: "How many months?", a: "Three to six is a common guide when pay is steady. Nine to twelve suits people with irregular income, one earner in the family, or a job that would take long to replace." }],
    next: [{ label: "Liquid funds", href: "/funds/category/liquid", why: "What they returned, and how rarely they fell" }, { label: "Life cover", href: "/calculators/life-cover", why: "The other thing to settle first" }, { label: "Fixed deposit", href: "/calculators/fixed-deposit", why: "What it earns while it waits" }],
  },
  {
    id: "life-cover", group: "plan", name: "Life cover", also: "term insurance human life value how much cover", asks: "How much term insurance does my family need?", about: "Work out the life cover that would pay your family's bills, your loans and your children's studies.",
    fields: [cash("bills", "Your family spends a month (₹)", 45_000, 2_000_000), { id: "years", label: "Years they need it", kind: "years", start: 25, min: 1, max: 50, step: 1 }, cash("loans", "Loans you owe (₹)", 3_000_000, 100_000_000, 10_000), cash("goals", "Studies and other goals (₹)", 2_500_000, 100_000_000, 50_000, "At today's prices"), cash("have", "Savings and cover they would have (₹)", 1_500_000, 200_000_000, 10_000), rate("earn", "The money earns above inflation (% a year)", 1.5, 0, 6)],
    work(g) {
      const i = g.n("earn") / 1200, n = g.n("years") * 12, bills = i ? (g.n("bills") * (1 - (1 + i) ** -n)) / i : g.n("bills") * n, need = bills + g.n("loans") + g.n("goals"), cover = Math.max(0, need - g.n("have"));
      return { says: cover ? `Cover of about ${money(cover)} would see them through.` : "What they would have already covers it.", main: { label: "Cover", value: cover, unit: "money" }, of: "Every ₹100 they need", parts: [{ label: "Bills", value: bills, ink: "d1" }, { label: "Loans", value: g.n("loans"), ink: "d3" }, { label: "Goals", value: g.n("goals"), ink: "d4" }], lines: [line(`Bills for ${span(n)}`, rupees(bills)), line("Loans and goals", rupees(g.n("loans") + g.n("goals"))), line("They would have", rupees(g.n("have"))), line("Cover", rupees(cover), true)], also: `That is ${times(cover / Math.max(1, g.n("bills") * 12))} what your family spends in a year.` };
    },
    how: [{ q: "How is it worked out?", a: "It adds up what your family would need: the bills for as many years as you say, the loans, and the goals. Savings and cover they would have come off that. The bills keep up with prices, because only what the money earns above inflation is counted." }, { q: "Whose spending?", a: "The family's without you. Leave out what only you spend, and the EMI if you enter the loan itself." }],
    next: [{ label: "Emergency fund", href: "/calculators/emergency-fund", why: "For a bad month, not the worst one" }, { label: "Goal", href: "/calculators/goal", why: "What those studies will cost by then" }, { label: "Net worth", href: "/calculators/net-worth", why: "What they would have today" }],
  },
  {
    id: "budget", group: "plan", name: "Budget calculator", also: "50 30 20 rule salary split spending saving", asks: "How to divide my pay?", about: "Split your monthly pay into needs, wants and savings, and see what the savings part could become.",
    fields: [cash("pay", "Take-home pay a month (₹)", 80_000, 5_000_000), { id: "need", label: "Needs (%)", kind: "percent", start: 50, min: 10, max: 90, step: 5, hint: "Rent, food, bills, EMIs" }, { id: "want", label: "Wants (%)", kind: "percent", start: 30, min: 0, max: 80, step: 5, hint: "Eating out, trips, phones" }],
    work(g) {
      const save = 100 - g.n("need") - g.n("want");
      if (save < 0) return error("Needs and wants add up to more than all of it.");
      if (!g.n("pay")) return error("Enter your take-home pay.");
      const p = (x: number) => (g.n("pay") * x) / 100, i = 0.1 / 12, ten = p(save) * (((1 + i) ** 120 - 1) / i) * (1 + i);
      return { says: `${rupees(p(save))} a month is left to save.`, main: { label: "To save", value: p(save), unit: "money" }, of: "Every ₹100 of your pay", parts: [{ label: "Needs", value: g.n("need"), ink: "d1" }, { label: "Wants", value: g.n("want"), ink: "d4" }, { label: "Savings", value: save, ink: "d2" }], lines: [line("Needs", rupees(p(g.n("need")))), line("Wants", rupees(p(g.n("want")))), line("To save", rupees(p(save)), true)], ...(save > 0 && { also: `Saved for ten years at an assumed 10%, that could be ${money(ten)}.` }) };
    },
    how: [{ q: "Where does 50, 30, 20 come from?", a: "A rule of thumb from the United States: half for needs, 30% for wants and 20% for savings. In a costly city rent alone can break it, so move the sliders to what is true for you and watch the last part." }],
    next: [{ label: "Emergency fund", href: "/calculators/emergency-fund", why: "Where the first savings go" }, { label: "SIP calculator", href: "/tools/sip-calculator", why: "What the rest could become" }, { label: "Financial independence", href: "/calculators/financial-independence", why: "What a higher share does" }],
  },
  {
    id: "net-worth", group: "plan", name: "Net worth", also: "assets liabilities what do i own", asks: "What am I worth, all in all?", about: "Add up what you own and take off what you owe. Nothing you type leaves your device.",
    fields: [cash("bank", "Bank and deposits (₹)", 400_000, 500_000_000, 10_000), cash("market", "Shares and funds (₹)", 800_000, 500_000_000, 10_000), cash("retire", "PF, PPF, NPS (₹)", 900_000, 500_000_000, 10_000), cash("gold", "Gold (₹)", 300_000, 500_000_000, 10_000), cash("home", "Property (₹)", 6_000_000, 1_000_000_000, 100_000), cash("loan", "Home loan owed (₹)", 3_500_000, 500_000_000, 10_000), cash("other", "Other loans and cards (₹)", 200_000, 100_000_000, 5_000)],
    work(g) {
      const own = g.n("bank") + g.n("market") + g.n("retire") + g.n("gold") + g.n("home"), owe = g.n("loan") + g.n("other"), net = own - owe, quick = g.n("bank") + g.n("market");
      if (!own && !owe) return error("Enter what you own.");
      return { says: `You are worth ${money(net)}.`, main: { label: "Net worth", value: net, unit: "money" }, of: "Every ₹100 you own", parts: [{ label: "Bank, shares, funds", value: quick, ink: "d1" }, { label: "PF, PPF, NPS", value: g.n("retire"), ink: "d2" }, { label: "Gold", value: g.n("gold"), ink: "mark" }, { label: "Property", value: g.n("home"), ink: "d4" }], lines: [line("You own", rupees(own)), line("You owe", rupees(owe)), line("Net worth", rupees(net), true)], also: own ? `You could reach ${pct((quick / own) * 100, 0)} of what you own within a few days. The rest is in property, gold or locked away.` : "" };
    },
    how: [{ q: "What to enter?", a: "What each would fetch today, not what you paid. Leave out the car and the furniture: they lose value and you need them." }, { q: "Is this saved?", a: "Only on this device, so that you can come back to it. Nothing you type is sent to us." }],
    next: [RETIRE, { label: "Your portfolio", href: "/tools/portfolio", why: "What your shares are worth now" }, { label: "Life cover", href: "/calculators/life-cover", why: "What your family would have" }],
  },
];
